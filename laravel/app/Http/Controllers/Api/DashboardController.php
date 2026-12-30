<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function show(string $role): JsonResponse
    {
        $variants = config('manab.dashboardVariants', []);
        $variant = $variants[$role] ?? 'owner';

        $transactions = Sale::query()->latest()->limit(20)->get()->map(function (Sale $sale) {
            return [
                'ref' => $sale->id,
                'date' => optional($sale->created_at)->format('Y-m-d'),
                'customer' => $sale->customer,
                'branch' => $sale->branch,
                'amount' => (float) $sale->total,
                'payment' => $sale->payment_method,
                'status' => $sale->status,
            ];
        });

        return response()->json([
            'data' => [
                'role' => $role,
                'variant' => $variant,
                'trend' => config('manab.salesTrend'),
                'branches' => config('manab.branchPerformance'),
                'transactions' => $transactions,
            ],
        ]);
    }
}
