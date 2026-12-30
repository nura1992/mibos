<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Product;
use App\Models\RetailOperation;
use App\Models\Sale;
use App\Models\Supplier;
use App\Services\RetailBranchScope as Scope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RetailReportController extends Controller
{
    public function show(Request $request, string $type): JsonResponse
    {
        $context = Scope::context($request);
        $request->validate(['from' => ['nullable', 'date'], 'to' => ['nullable', 'date']]);
        $today = now()->toDateString();
        $from = $request->query('from', $today);
        $to = $request->query('to', $today);
        if ($from > $to) [$from, $to] = [$to, $from];
        $type = $type === 'profitability' ? 'sales' : $type;
        if (! in_array($type, ['sales', 'inventory', 'cashiers', 'customers', 'suppliers'], true)) {
            abort(404, 'Unknown retail report.');
        }

        [$rows, $summary] = $this->report($type, $context, $from, $to);

        return response()->json([
            'data' => $rows,
            'meta' => ['type' => $type, 'from' => $from, 'to' => $to, 'total' => count($rows)],
            'summary' => $summary,
            'branch' => $context['branch'], 'business' => $context['business'],
        ]);
    }

    private function report(string $type, array $context, string $from, string $to): array
    {
        if ($type === 'sales') return $this->sales($context, $from, $to);
        if ($type === 'inventory') return $this->inventory($context);
        if ($type === 'cashiers') return $this->cashiers($context, $from, $to);
        if ($type === 'customers') return $this->customers($context, $from, $to);

        return $this->suppliers($context);
    }

    private function sales(array $context, string $from, string $to): array
    {
        $sales = Scope::scope(Sale::query(), $context)->with('items')->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to)->latest()->get();
        $rows = $sales->map(function ($sale) {
            $cost = 0.0;
            $known = $sale->items->count() > 0;
            foreach ($sale->items as $item) {
                if ($item->unit_cost === null) $known = false;
                else $cost += (float) $item->unit_cost * (int) $item->qty;
            }
            $profit = $known ? round(((float) $sale->subtotal - $cost), 2) : null;

            return [
                'id' => $sale->id, 'reference' => $sale->id,
                'date' => optional($sale->created_at)->toIso8601String(), 'customer' => $sale->customer,
                'cashier' => $sale->cashier ?: 'Unassigned', 'payment_method' => $sale->payment_method,
                'subtotal' => (float) $sale->subtotal, 'tax' => (float) $sale->tax,
                'total' => (float) $sale->total, 'cost' => $known ? round($cost, 2) : null,
                'gross_profit' => $profit, 'status' => $sale->status, 'type' => $sale->type,
            ];
        })->all();
        $confirmed = $sales->where('status', 'confirmed')->where(function ($sale) { return $sale->type !== 'Return'; });
        $confirmedIds = $confirmed->pluck('id')->map(fn ($id) => (string) $id)->all();
        $confirmedRows = collect($rows)->filter(fn ($row) => in_array((string) $row['id'], $confirmedIds, true));
        // A partial cost set must not produce a plausible-looking total. Match
        // the dashboard rule: every confirmed sale item needs a sale-time cost.
        $grossProfit = $confirmedRows->count() && $confirmedRows->every(fn ($row) => $row['gross_profit'] !== null)
            ? round((float) $confirmedRows->sum('gross_profit'), 2)
            : null;

        return [$rows, [
            'transactions' => $confirmed->count(), 'sales' => round((float) $confirmed->sum('total'), 2),
            'gross_profit' => $grossProfit,
        ]];
    }

    private function inventory(array $context): array
    {
        $products = Scope::scope(Product::query(), $context)->orderBy('name')->get();
        $rows = $products->map(fn ($p) => [
            'id' => $p->id, 'reference' => $p->sku, 'sku' => $p->sku, 'name' => $p->name,
            'category' => $p->category, 'brand' => $p->brand, 'stock' => (int) $p->stock,
            'reorder' => (int) $p->reorder, 'cost' => (float) $p->cost, 'price' => (float) $p->price,
            'value' => round(((int) $p->stock) * (float) $p->cost, 2), 'batch' => $p->batch,
            'expiry' => optional($p->expiry)->toDateString(), 'status' => $p->status,
        ])->all();

        return [$rows, [
            'products' => $products->count(), 'units' => (int) $products->sum('stock'),
            'value' => round((float) $products->sum(fn ($p) => ((int) $p->stock) * (float) $p->cost), 2),
            'low_stock' => $products->filter(fn ($p) => (int) $p->stock <= (int) $p->reorder)->count(),
        ]];
    }

    private function cashiers(array $context, string $from, string $to): array
    {
        $staff = Scope::scope(RetailOperation::query(), $context)->where('module', 'staff')->get();
        $sales = Scope::scope(Sale::query(), $context)->where('status', 'confirmed')->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to)->get();
        $shifts = Scope::scope(RetailOperation::query(), $context)->where('module', 'shifts')->get();
        $names = $staff->map(fn ($s) => $s->title)->merge($sales->map(fn ($s) => $s->cashier ?: 'Unassigned'))->unique()->values();
        $rows = $names->map(function ($name) use ($staff, $sales, $shifts) {
            $member = $staff->firstWhere('title', $name);
            $personSales = $sales->filter(fn ($s) => ($s->cashier ?: 'Unassigned') === $name);
            $personShifts = $shifts->filter(fn ($s) => ($s->details['staff_name'] ?? $s->details['cashier_name'] ?? $s->title) === $name);
            $total = (float) $personSales->sum('total');

            return [
                'id' => $member?->id ?? 'UNASSIGNED', 'reference' => $name, 'name' => $name,
                'role' => $member?->details['role'] ?? 'Unassigned / legacy',
                'status' => $member?->status ?? 'unassigned', 'shifts' => $personShifts->count(),
                'transactions' => $personSales->count(), 'sales' => round($total, 2),
                'average' => $personSales->count() ? round($total / $personSales->count(), 2) : 0,
            ];
        })->sortByDesc('sales')->values()->all();

        return [$rows, ['cashiers' => count($rows), 'sales' => round((float) $sales->sum('total'), 2), 'transactions' => $sales->count()]];
    }

    private function customers(array $context, string $from, string $to): array
    {
        $customers = Scope::scope(Customer::query(), $context)->orderBy('name')->get();
        $sales = Scope::scope(Sale::query(), $context)->where('status', 'confirmed')->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to)->get();
        $rows = $customers->map(function ($customer) use ($sales) {
            $personSales = $sales->filter(fn ($s) => $s->customer === $customer->name);

            return [
                'id' => $customer->id, 'reference' => $customer->id, 'name' => $customer->name,
                'phone' => $customer->phone, 'group' => $customer->group, 'points' => (int) $customer->points,
                'purchases' => (int) $customer->purchases, 'debt' => (float) $customer->debt,
                'period_spent' => round((float) $personSales->sum('total'), 2),
                'period_transactions' => $personSales->count(),
                'last_purchase' => optional($personSales->max('created_at'))->toIso8601String(),
                'status' => $customer->status,
            ];
        })->all();

        return [$rows, ['customers' => $customers->count(), 'period_spent' => round((float) $sales->sum('total'), 2), 'debt' => round((float) $customers->sum('debt'), 2)]];
    }

    private function suppliers(array $context): array
    {
        $suppliers = Scope::scope(Supplier::query(), $context)->orderBy('name')->get();
        $received = Scope::scope(RetailOperation::query(), $context)->where('module', 'goods_received')->where('status', 'completed')->get();
        $rows = $suppliers->map(function ($supplier) use ($received) {
            $deliveries = $received->filter(fn ($o) => $o->supplier_id === $supplier->id);

            return [
                'id' => $supplier->id, 'reference' => $supplier->id, 'name' => $supplier->name,
                'contact' => $supplier->contact, 'phone' => $supplier->phone, 'category' => $supplier->category,
                'orders' => (int) $supplier->orders, 'balance' => (float) $supplier->balance,
                'received_count' => $deliveries->count(), 'status' => $supplier->status,
            ];
        })->all();

        return [$rows, ['suppliers' => $suppliers->count(), 'balance' => round((float) $suppliers->sum('balance'), 2), 'received' => $received->count()]];
    }
}
