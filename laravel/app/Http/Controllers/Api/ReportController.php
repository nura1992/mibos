<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Product;
use App\Models\ReportRecord;
use App\Models\Sale;
use App\Models\Supplier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ReportController extends Controller
{
    private const STAFF = [
        ['Funke Ade', 'Cashier', 'Ikeja Central', 'active'],
        ['Emeka Obi', 'Cashier', 'Ikeja Central', 'active'],
        ['Halima Sule', 'Stock Clerk', 'Ikeja Central', 'active'],
        ['Tunde Balogun', 'Branch Manager', 'Lekki Phase 1', 'active'],
        ['Ngozi Eze', 'Accountant', 'Head Office', 'active'],
    ];

    private const MARKETERS = [
        ['Adaeze Okafor', 500000, 412000, 20600],
        ['Bisi Adeyemi', 400000, 398000, 19900],
        ['Chidi Nwosu', 300000, 154000, 7700],
    ];

    private const BATCHES = [
        ['BK-1230', 'Artisan Sourdough Loaf', 120, 96, 'processing'],
        ['BK-1229', 'Margarine Baking Block 500g', 400, 400, 'completed'],
        ['BK-1228', 'All-Purpose Flour 10kg (pack)', 200, 150, 'processing'],
    ];

    public function generate(Request $request): JsonResponse
    {
        $types = config('manab.reportTypes', []);
        $data = $request->validate([
            'type' => ['required', 'string', 'in:' . implode(',', $types)],
            'format' => ['nullable', 'string', 'in:csv,json'],
        ]);

        $n = 10100 + ReportRecord::query()->count();
        do {
            $n++;
            $id = 'RPT-' . $n;
        } while (ReportRecord::whereKey($id)->exists());

        $report = ReportRecord::create([
            'id' => $id,
            'type' => $data['type'],
            'format' => $data['format'] ?? 'csv',
            'status' => 'ready',
        ]);

        return response()->json(['data' => $report], 201);
    }

    public function download(ReportRecord $report): JsonResponse|Response
    {
        if ($report->format === 'json') {
            return response()->json([
                'data' => [
                    'type' => $report->type,
                    'generatedAt' => optional($report->created_at)->toIso8601String(),
                    'transactions' => Sale::query()->latest()->limit(100)->get(),
                ],
            ]);
        }

        $rows = $this->rowsFor($report->type);

        $stream = fopen('php://temp', 'r+');
        foreach ($rows as $row) {
            fputcsv($stream, $row);
        }
        rewind($stream);
        $csv = stream_get_contents($stream);
        fclose($stream);

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="' . $report->type . '-report.csv"',
            'Cache-Control' => 'no-store',
        ]);
    }

    private function rowsFor(string $type): array
    {
        switch ($type) {
            case 'sales':
                $rows = [['Reference', 'Date', 'Customer', 'Branch', 'Amount (NGN)', 'Status']];
                foreach (Sale::query()->latest()->get() as $s) {
                    $rows[] = [$s->id, optional($s->created_at)->format('Y-m-d'), $s->customer, $s->branch, $s->total, $s->status];
                }

                return $rows;
            case 'inventory':
                $rows = [['ID', 'Name', 'SKU', 'Category', 'Brand', 'Cost', 'Price', 'Stock', 'Unit', 'Batch', 'Expiry', 'Status']];
                foreach (Product::all() as $p) {
                    $rows[] = [$p->id, $p->name, $p->sku, $p->category, $p->brand, $p->cost, $p->price, $p->stock, $p->unit, $p->batch, optional($p->expiry)->format('Y-m-d'), $p->status];
                }

                return $rows;
            case 'customers':
                $rows = [['ID', 'Name', 'Phone', 'Group', 'Loyalty points', 'Debt (NGN)', 'Purchases', 'Status']];
                foreach (Customer::all() as $c) {
                    $rows[] = [$c->id, $c->name, $c->phone, $c->group, $c->points, $c->debt, $c->purchases, $c->status];
                }

                return $rows;
            case 'suppliers':
                $rows = [['ID', 'Name', 'Contact', 'Phone', 'Category', 'Orders', 'Balance owed (NGN)', 'Status']];
                foreach (Supplier::all() as $s) {
                    $rows[] = [$s->id, $s->name, $s->contact, $s->phone, $s->category, $s->orders, $s->balance, $s->status];
                }

                return $rows;
            case 'branches':
                $rows = [['Branch', 'Sales (NGN)', 'Transactions', 'Target %']];
                foreach (config('manab.branchPerformance', []) as $b) {
                    $rows[] = [$b['name'], $b['sales'], $b['transactions'], $b['target']];
                }

                return $rows;
            case 'employees':
                return array_merge([['Employee', 'Role', 'Branch', 'Status']], self::STAFF);
            case 'commissions':
                return array_merge([['Marketer', 'Target (NGN)', 'Achieved (NGN)', 'Commission (NGN)']], self::MARKETERS);
            case 'production':
                return array_merge([['Batch', 'Product', 'Planned', 'Produced', 'Status']], self::BATCHES);
            default:
                $income = round((float) Sale::query()->sum('total'), 2);

                return [
                    ['Metric', 'Amount (NGN)', 'Note'],
                    ['Recorded sales total', $income, 'From sales register'],
                    ['Transaction count', Sale::query()->count(), ''],
                    ['VAT rate applied at POS', '7.5%', 'Illustrative'],
                    ['Generated at', now()->toIso8601String(), 'MANAB-IBO Laravel backend'],
                ];
        }
    }
}
