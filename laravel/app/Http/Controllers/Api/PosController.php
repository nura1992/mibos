<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Sale;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PosController extends Controller
{
    /**
     * Confirm a POS sale server-side: validate stock against locked rows,
     * price from the catalogue (never the client), decrement stock, and
     * only then report confirmedByServer: true.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.id' => ['required', 'string'],
            'items.*.qty' => ['required', 'integer', 'min:1'],
            'customer' => ['nullable', 'string', 'max:255'],
            'paymentMethod' => ['nullable', 'string', 'max:50'],
            'branch' => ['nullable', 'string', 'max:255'],
            'localId' => ['nullable', 'string', 'max:100'],
        ]);

        $sale = DB::transaction(function () use ($data) {
            $lines = [];
            $subtotal = 0.0;

            foreach ($data['items'] as $item) {
                $product = Product::whereKey($item['id'])->lockForUpdate()->first();
                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => ["Unknown product: {$item['id']}"],
                    ]);
                }
                $qty = (int) $item['qty'];
                if ($product->stock < $qty) {
                    throw ValidationException::withMessages([
                        'items' => ["Insufficient stock for {$product->name} (available {$product->stock})."],
                    ]);
                }
                $subtotal += (float) $product->price * $qty;
                $lines[] = ['product' => $product, 'qty' => $qty];
            }

            $n = 8839 + Sale::query()->count();
            do {
                $n++;
                $saleId = 'TXN-' . $n;
            } while (Sale::whereKey($saleId)->exists());

            foreach ($lines as $line) {
                $product = $line['product'];
                $product->stock -= $line['qty'];
                $product->status = Product::deriveStatus($product->stock, (int) $product->reorder);
                $product->save();

                StockMovement::create([
                    'product_id' => $product->id,
                    'delta' => -$line['qty'],
                    'reason' => 'POS sale ' . $saleId,
                    'balance_after' => $product->stock,
                ]);
            }

            $tax = round($subtotal * (float) config('manab.vatRate', 0.075), 2);
            $total = round($subtotal + $tax, 2);

            $sale = Sale::create([
                'id' => $saleId,
                'local_id' => $data['localId'] ?? null,
                'customer' => $data['customer'] ?? 'Walk-in customer',
                'branch' => $data['branch'] ?? 'Ikeja Central',
                'payment_method' => $data['paymentMethod'] ?? 'Cash',
                'subtotal' => round($subtotal, 2),
                'tax' => $tax,
                'total' => $total,
                'status' => 'confirmed',
            ]);

            foreach ($lines as $line) {
                $sale->items()->create([
                    'product_id' => $line['product']->id,
                    'name' => $line['product']->name,
                    'qty' => $line['qty'],
                    'price' => $line['product']->price,
                ]);
            }

            // The sale is confirmed here; the money movement stays
            // 'pending' until a payment provider webhook verifies it.
            Payment::create([
                'id' => 'PAY-' . $n,
                'date' => now()->toDateString(),
                'provider' => ($sale->payment_method === 'Card') ? 'Paystack' : $sale->payment_method,
                'method' => $sale->payment_method,
                'ref' => $saleId,
                'amount' => $total,
                'status' => 'pending',
            ]);

            return $sale;
        });

        $payload = [
            'id' => $sale->id,
            'localId' => $sale->local_id,
            'customer' => $sale->customer,
            'branch' => $sale->branch,
            'paymentMethod' => $sale->payment_method,
            'items' => $sale->items->map(fn ($item) => [
                'id' => $item->product_id,
                'name' => $item->name,
                'qty' => (int) $item->qty,
                'price' => (float) $item->price,
            ])->all(),
            'subtotal' => (float) $sale->subtotal,
            'tax' => (float) $sale->tax,
            'total' => (float) $sale->total,
            'status' => 'confirmed',
            'confirmedByServer' => true,
            'createdAt' => optional($sale->created_at)->toIso8601String(),
        ];

        return response()->json(['data' => $payload], 201);
    }
}
