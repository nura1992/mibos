<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use App\Services\RetailBranchScope as Scope;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function show(Request $request, string $role): JsonResponse
    {
        $variants = config('manab.dashboardVariants', []);
        $variant = $variants[$role] ?? 'owner';
        $context = $request->user()->role === 'branch_manager' ? Scope::context($request) : null;
        $salesQuery = Sale::query();
        if ($context) Scope::scope($salesQuery, $context);
        $transactions = (clone $salesQuery)->latest()->limit(20)->get()->map(function (Sale $sale) {
            return [
                'ref' => $sale->id, 'date' => optional($sale->created_at)->format('Y-m-d'),
                'customer' => $sale->customer, 'branch' => $sale->branch,
                'amount' => (float) $sale->total, 'payment' => $sale->payment_method,
                'status' => $sale->status,
            ];
        });

        $trend = config('manab.salesTrend');
        $branches = config('manab.branchPerformance');
        if ($context) {
            $trend = $this->actualTrend($context);
            $scoped = (clone $salesQuery)->get();
            $branches = [[
                'name' => $context['branch'], 'sales' => (float) $scoped->sum('total'),
                'transactions' => $scoped->count(), 'target' => 0,
            ]];
        }

        return response()->json(['data' => [
            'role' => $role, 'variant' => $variant, 'trend' => $trend,
            'branches' => $branches, 'transactions' => $transactions,
        ]]);
    }

    private function actualTrend(array $context): array
    {
        $labels = [];
        $values = [];
        for ($i = 6; $i >= 0; $i--) {
            $day = Carbon::today()->subDays($i);
            $labels[] = $day->format('Y-m-d');
            $values[] = (float) Scope::scope(Sale::query(), $context)->whereDate('created_at', $day->toDateString())->sum('total');
        }

        return ['labels' => $labels, 'values' => $values];
    }
}
