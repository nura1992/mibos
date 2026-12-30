<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Product;
use App\Models\RetailBatch;
use App\Models\RetailOperation;
use App\Models\RetailSetting;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Services\RetailBranchScope as Scope;
use App\Services\RetailNotifications;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RetailDashboardController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $context = Scope::context($request);
        $request->validate([
            'from' => ['nullable', 'date'], 'to' => ['nullable', 'date'],
        ]);
        $today = now()->toDateString();
        $from = $request->query('from', $today);
        $to = $request->query('to', $today);
        if ($from > $to) [$from, $to] = [$to, $from];
        $setting = RetailSetting::where('business', $context['business'])->where('branch', $context['branch'])->first();
        $expiryDays = (int) ($setting->expiry_days ?? 30);
        RetailNotifications::sync($context);

        $salesQuery = Scope::scope(Sale::query(), $context)
            ->where('status', 'confirmed')->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to)
            ->where(function ($query) { $query->where('type', 'Sale')->orWhereNull('type'); });
        $sales = $salesQuery->get();
        $salesTotal = (float) $sales->sum('total');
        $transactionCount = $sales->count();

        $costItems = SaleItem::whereHas('sale', function ($query) use ($context, $from, $to) {
            Scope::scope($query, $context);
            $query->where('status', 'confirmed')->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to)
                ->where(function ($q) { $q->where('type', 'Sale')->orWhereNull('type'); });
        })->get();
        $grossProfit = $costItems->count() && $costItems->every(fn ($item) => $item->unit_cost !== null)
            ? (float) $costItems->sum(fn ($item) => ((float) $item->price - (float) $item->unit_cost) * (int) $item->qty)
            : null;

        $payments = Scope::scope(Payment::query(), $context)->whereDate('date', '>=', $from)->whereDate('date', '<=', $to)->get();
        $confirmed = $payments->where('status', 'confirmed');
        $pending = $payments->where('status', 'pending');
        $methodTotal = function (string $method) use ($confirmed) {
            return (float) $confirmed->filter(fn ($p) => $this->methodKey($p->method) === $method)->sum('amount');
        };
        $collections = [
            'cash' => $methodTotal('cash'),
            'card' => $methodTotal('card'),
            'bank_transfer' => $methodTotal('bank_transfer'),
        ];
        $gateways = $this->gateways($confirmed, $pending, $context['branch']);

        $products = Scope::scope(Product::query(), $context)->get();
        $lowStock = $products->filter(fn ($p) => (int) $p->stock > 0 && (int) $p->stock <= (int) $p->reorder);
        $outOfStock = $products->filter(fn ($p) => (int) $p->stock <= 0);
        $expiring = Scope::scope(RetailBatch::query(), $context)->with('product')->where('status', 'active')
            ->whereNotNull('expiry_date')->whereDate('expiry_date', '<=', now()->addDays($expiryDays)->toDateString())->get();
        $inventoryValue = (float) $products->sum(fn ($p) => ((int) $p->stock) * (float) $p->cost);

        $staff = Scope::scope(RetailOperation::query(), $context)->where('module', 'staff')->where('status', 'active')->get();
        $activeCashiers = $staff->filter(fn ($s) => str_contains(strtolower((string) ($s->details['role'] ?? '')), 'cashier'))->count();
        $pendingApprovals = Scope::scope(RetailOperation::query(), $context)->where('requires_approval', true)->where('status', 'pending')->count();
        $expenses = (float) Scope::scope(RetailOperation::query(), $context)->where('module', 'expenses')->where('status', 'approved')
            ->whereDate('occurred_on', '>=', $from)->whereDate('occurred_on', '<=', $to)->sum('amount');

        $target = $setting && $setting->sales_target !== null ? (float) $setting->sales_target : null;
        $targetPercentage = $target !== null && $target > 0 ? round(($salesTotal / $target) * 100, 1) : null;

        $quantities = $this->productQuantities($context, $from, $to);
        $productRows = $products->map(fn ($p) => [
            'id' => $p->id, 'name' => $p->name, 'sku' => $p->sku,
            'quantity' => (int) ($quantities[$p->id] ?? 0), 'stock' => (int) $p->stock,
        ]);
        $topProducts = $productRows->filter(fn ($p) => $p['quantity'] > 0)->sortByDesc('quantity')->take(5)->values()->all();
        $slowProducts = $productRows->sortBy([['quantity', 'asc'], ['name', 'asc']])->take(5)->values()->all();

        $trend = $this->trend($context, $to);
        $recent = $this->recentActivities($context);

        return response()->json(['data' => [
            'business' => $context['business'], 'branch' => $context['branch'],
            'period' => ['from' => $from, 'to' => $to],
            'kpis' => [
                'sales' => round($salesTotal, 2), 'transactions' => $transactionCount,
                'average' => $transactionCount ? round($salesTotal / $transactionCount, 2) : 0,
                'gross_profit' => $grossProfit === null ? null : round($grossProfit, 2),
                'gross_profit_available' => $grossProfit !== null,
                'target' => $target, 'target_percentage' => $targetPercentage,
                'collections' => $collections,
                'pending_payments' => ['count' => $pending->count(), 'amount' => round((float) $pending->sum('amount'), 2)],
                'active_cashiers' => $activeCashiers,
                'low_stock' => $lowStock->count(), 'out_of_stock' => $outOfStock->count(),
                'expiring' => $expiring->count(), 'inventory_value' => round($inventoryValue, 2),
                'pending_approvals' => $pendingApprovals, 'expenses' => round($expenses, 2),
            ],
            'gateways' => $gateways,
            'trend' => $trend,
            'top_products' => $topProducts, 'slow_products' => $slowProducts,
            'low_stock_products' => $lowStock->map(fn ($p) => ['id' => $p->id, 'name' => $p->name, 'sku' => $p->sku, 'stock' => (int) $p->stock, 'reorder' => (int) $p->reorder, 'status' => $p->status])->values()->all(),
            'expiring_batches' => $expiring->map(fn ($b) => ['id' => $b->id, 'batch_number' => $b->batch_number, 'product_name' => $b->product?->name ?? $b->product_id, 'quantity' => (int) $b->quantity, 'expiry_date' => optional($b->expiry_date)->toDateString()])->values()->all(),
            'recent_activities' => $recent,
        ]]);
    }

    private function methodKey(?string $method): string
    {
        return str_replace(['-', ' '], '_', strtolower((string) $method));
    }

    private function gateways($confirmed, $pending, string $branch): array
    {
        $groups = [];
        foreach ($confirmed->concat($pending) as $payment) {
            if ($this->methodKey($payment->method) === 'cash') continue;
            $provider = trim((string) ($payment->provider ?: $payment->method));
            $key = strtolower($provider);
            if (in_array($key, ['cash', 'bank transfer', 'bank_transfer', 'pos terminal', 'pos'], true) && $this->methodKey($payment->method) === 'bank_transfer') continue;
            if (! isset($groups[$key])) $groups[$key] = ['id' => $key, 'name' => $provider, 'branch' => $branch, 'confirmed' => 0, 'pending' => 0, 'transactions' => 0];
            $groups[$key]['transactions']++;
            if ($payment->status === 'confirmed') $groups[$key]['confirmed'] += (float) $payment->amount;
            else $groups[$key]['pending'] += (float) $payment->amount;
        }

        return array_values($groups);
    }

    private function productQuantities(array $context, string $from, string $to): array
    {
        $quantities = [];
        $items = SaleItem::whereHas('sale', function ($query) use ($context, $from, $to) {
            Scope::scope($query, $context);
            $query->where('status', 'confirmed')->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to)
                ->where(function ($q) { $q->where('type', 'Sale')->orWhereNull('type'); });
        })->get();
        foreach ($items as $item) $quantities[$item->product_id] = ($quantities[$item->product_id] ?? 0) + (int) $item->qty;

        return $quantities;
    }

    private function trend(array $context, string $to): array
    {
        $end = Carbon::parse($to)->startOfDay();
        $labels = [];
        $values = [];
        for ($i = 6; $i >= 0; $i--) {
            $day = $end->copy()->subDays($i);
            $labels[] = $day->format('Y-m-d');
            $values[] = (float) Scope::scope(Sale::query(), $context)->where('status', 'confirmed')
                ->whereDate('created_at', $day->toDateString())->where(function ($query) { $query->where('type', 'Sale')->orWhereNull('type'); })->sum('total');
        }

        return ['labels' => $labels, 'values' => $values];
    }

    private function recentActivities(array $context): array
    {
        $activities = [];
        foreach (Scope::scope(Sale::query(), $context)->latest()->limit(6)->get() as $sale) {
            $activities[] = ['at' => optional($sale->created_at)->toIso8601String(), 'type' => 'sale', 'reference' => $sale->id, 'title' => $sale->customer, 'amount' => (float) $sale->total, 'status' => $sale->status, 'href' => '#/app/retail/sales_transactions'];
        }
        foreach (Scope::scope(Payment::query(), $context)->latest()->limit(6)->get() as $payment) {
            $activities[] = ['at' => optional($payment->created_at ?? $payment->date)->toIso8601String(), 'type' => 'payment', 'reference' => $payment->ref ?: $payment->id, 'title' => $payment->provider . ' · ' . $payment->method, 'amount' => (float) $payment->amount, 'status' => $payment->status, 'href' => '#/app/retail/payments'];
        }
        foreach (Scope::scope(RetailOperation::query(), $context)->latest()->limit(6)->get() as $operation) {
            $activities[] = ['at' => optional($operation->created_at)->toIso8601String(), 'type' => $operation->module, 'reference' => $operation->reference, 'title' => $operation->title, 'amount' => $operation->amount === null ? null : (float) $operation->amount, 'status' => $operation->status, 'href' => '#/app/retail/' . $operation->module];
        }
        usort($activities, fn ($a, $b) => strcmp((string) ($b['at'] ?? ''), (string) ($a['at'] ?? '')));

        return array_slice($activities, 0, 10);
    }
}
