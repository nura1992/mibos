<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Services\RetailBranchScope as Scope;
use App\Services\RetailStock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PosController extends Controller
{
    /**
     * Confirm a POS sale server-side. Retail branch managers and head-office
     * users are branch-scoped; the legacy cashier contract remains compatible.
     * Prices and costs always come from the catalogue, never the browser.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.id' => ['required', 'string'],
            'items.*.qty' => ['required', 'integer', 'min:1'],
            'items.*.variant' => ['nullable', 'string', 'max:100'],
            'customer' => ['nullable', 'string', 'max:255'],
            'customer_id' => ['nullable', 'string', 'max:100'],
            'paymentMethod' => ['nullable', 'string', 'max:50'],
            'branch' => ['nullable', 'string', 'max:255'],
            'localId' => ['nullable', 'string', 'max:100'],
            'priceLevel' => ['nullable', 'string', 'max:100'],
            'discountPercent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'cashier' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();
        // POS is branch-scoped for every role allowed by the route, including
        // cashiers. Never fall back to a client-provided branch or a global
        // product query when the session has a branch assignment.
        $context = Scope::context($request);
        $retail = true;
        $branch = $context['branch'];
        $business = $context['business'];
        $discountPercent = (float) ($data['discountPercent'] ?? 0);
        $customerName = $data['customer'] ?? 'Walk-in customer';
        if (! empty($data['customer_id'])) {
            $customerName = Scope::customer($context, $data['customer_id'])->name;
        }

        $sale = DB::transaction(function () use ($data, $context, $retail, $branch, $business, $discountPercent, $user, $customerName) {
            $lines = [];
            $subtotal = 0.0;
            $discountTotal = 0.0;

            foreach ($data['items'] as $item) {
                $query = Product::whereKey($item['id'])->lockForUpdate();
                if ($context) Scope::scope($query, $context);
                $product = $query->first();
                if (! $product) {
                    throw ValidationException::withMessages(['items' => ["Unknown product in your authorized branch: {$item['id']}"]]);
                }
                $qty = (int) $item['qty'];
                if ($product->stock < $qty) {
                    throw ValidationException::withMessages(['items' => ["Insufficient stock for {$product->name} (available {$product->stock})."]]);
                }
                if ($item['variant'] ?? null) {
                    $variants = $product->variants ?? [];
                    if (! in_array($item['variant'], $variants, true)) {
                        throw ValidationException::withMessages(['items' => ["Unknown variant for {$product->name}."]]);
                    }
                }

                $unitPrice = (float) $product->price;
                $priceLevel = $data['priceLevel'] ?? null;
                if ($priceLevel) {
                    $level = collect($product->price_levels ?? [])->firstWhere('label', $priceLevel);
                    if (! $level) throw ValidationException::withMessages(['priceLevel' => ['This price level is not configured for the product.']]);
                    $unitPrice = (float) $level['price'];
                }
                if ($retail && $discountPercent > 0) {
                    $limit = $product->discount_limit;
                    if ($limit === null || $discountPercent > (float) $limit) {
                        throw ValidationException::withMessages(['discountPercent' => ["Discount exceeds the configured limit for {$product->name}."]]);
                    }
                }
                $netUnitPrice = round($unitPrice * (1 - $discountPercent / 100), 2);
                $lineSubtotal = round($netUnitPrice * $qty, 2);
                $subtotal += $lineSubtotal;
                $discountTotal += round(($unitPrice - $netUnitPrice) * $qty, 2);
                $lines[] = ['product' => $product, 'qty' => $qty, 'variant' => $item['variant'] ?? null, 'unit_price' => $netUnitPrice];
            }

            $n = 8839 + Sale::query()->count();
            do {
                $n++;
                $saleId = 'TXN-' . $n;
            } while (Sale::whereKey($saleId)->exists());

            foreach ($lines as $line) {
                $product = $line['product'];
                // The first pass validates each line independently. Recheck
                // after earlier lines have consumed stock so duplicate product
                // lines cannot overdraw the same catalogue record.
                if ($product->stock < $line['qty']) {
                    throw ValidationException::withMessages(['items' => ["Insufficient stock for {$product->name} after earlier cart lines."]]);
                }
                if ($context) RetailStock::consumeBatches($product, $line['qty'], 'POS sale ' . $saleId, $context);
                $product->stock -= $line['qty'];
                $product->status = Product::deriveStatus($product->stock, (int) $product->reorder);
                $product->save();
                StockMovement::create([
                    'business' => $business ?? $product->business,
                    'branch' => $branch,
                    'product_id' => $product->id,
                    'delta' => -$line['qty'],
                    'reason' => 'POS sale ' . $saleId,
                    'balance_after' => $product->stock,
                ]);
            }

            $tax = round($subtotal * (float) config('manab.vatRate', 0.075), 2);
            $total = round($subtotal + $tax, 2);
            $paymentMethod = $data['paymentMethod'] ?? 'Cash';
            $sale = Sale::create([
                'id' => $saleId, 'local_id' => $data['localId'] ?? null,
                'business' => $business, 'customer' => $customerName,
                'branch' => $branch, 'payment_method' => $paymentMethod,
                'subtotal' => round($subtotal, 2), 'tax' => $tax, 'total' => $total,
                'status' => 'confirmed', 'type' => 'Sale', 'cashier' => $user->name,
                'price_level' => $data['priceLevel'] ?? null, 'discount_amount' => round($discountTotal, 2),
            ]);

            foreach ($lines as $line) {
                $product = $line['product'];
                $sale->items()->create([
                    'product_id' => $product->id,
                    'name' => $product->name . ($line['variant'] ? ' (' . $line['variant'] . ')' : ''),
                    'qty' => $line['qty'], 'price' => $line['unit_price'], 'unit_cost' => (float) $product->cost,
                ]);
            }

            // Sale confirmation and money movement are deliberately separate.
            // Provider money stays pending until its verified webhook arrives.
            Payment::create([
                'id' => 'PAY-' . $n, 'business' => $business, 'branch' => $branch,
                'date' => now()->toDateString(),
                'provider' => ($paymentMethod === 'Card') ? 'Paystack' : $paymentMethod,
                'method' => $paymentMethod, 'ref' => $saleId,
                'amount' => $total, 'status' => 'pending',
            ]);

            return $sale;
        });

        $payload = [
            'id' => $sale->id, 'localId' => $sale->local_id, 'business' => $sale->business,
            'customer' => $sale->customer, 'branch' => $sale->branch,
            'paymentMethod' => $sale->payment_method, 'cashier' => $sale->cashier,
            'priceLevel' => $sale->price_level, 'discountAmount' => (float) $sale->discount_amount,
            'items' => $sale->items->map(fn ($item) => [
                'id' => $item->product_id, 'name' => $item->name, 'qty' => (int) $item->qty,
                'price' => (float) $item->price, 'unitCost' => $item->unit_cost === null ? null : (float) $item->unit_cost,
            ])->all(),
            'subtotal' => (float) $sale->subtotal, 'tax' => (float) $sale->tax,
            'total' => (float) $sale->total, 'status' => 'confirmed',
            'confirmedByServer' => true, 'createdAt' => optional($sale->created_at)->toIso8601String(),
        ];

        return response()->json(['data' => $payload], 201);
    }
}
