<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\Warehouse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryController extends Controller
{
    public function overview(): JsonResponse
    {
        return response()->json([
            'data' => [
                'products' => Product::all(),
                'warehouses' => Warehouse::all(),
            ],
        ]);
    }

    public function movements(Request $request): JsonResponse
    {
        $limit = min(200, max(1, (int) $request->query('limit', 50)));
        $offset = max(0, (int) $request->query('offset', 0));
        $total = StockMovement::count();

        $movements = StockMovement::with('product')->latest()->skip($offset)->take($limit)->get()->map(function (StockMovement $movement) {
            $ref = null;
            if ($movement->reason && preg_match('/POS sale (\S+)/', $movement->reason, $matches)) {
                $ref = $matches[1];
            }

            return [
                'id' => 'MOV-' . $movement->id,
                'productId' => $movement->product_id,
                'productName' => $movement->product?->name ?? $movement->product_id,
                'delta' => (int) $movement->delta,
                'balanceAfter' => (int) $movement->balance_after,
                'reason' => $movement->reason ?? 'Manual adjustment',
                'source' => $ref ? 'sale' : 'adjust',
                'ref' => $ref,
                'at' => optional($movement->created_at)->toIso8601String(),
            ];
        });

        return response()->json(['data' => $movements, 'meta' => ['total' => $total, 'limit' => $limit, 'offset' => $offset]]);
    }

    public function adjust(Request $request): JsonResponse
    {
        $data = $request->validate([
            'id' => ['required', 'string'],
            'delta' => ['required', 'integer'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $product = DB::transaction(function () use ($data) {
            $product = Product::whereKey($data['id'])->lockForUpdate()->first();
            if (! $product) {
                abort(404, 'Product not found.');
            }

            $next = $product->stock + (int) $data['delta'];
            if ($next < 0) {
                throw ValidationException::withMessages([
                    'delta' => ['Adjustment would make stock negative.'],
                ]);
            }

            $product->stock = $next;
            $product->status = Product::deriveStatus($next, (int) $product->reorder);
            $product->save();

            StockMovement::create([
                'product_id' => $product->id,
                'delta' => (int) $data['delta'],
                'reason' => $data['reason'] ?? null,
                'balance_after' => $next,
            ]);

            return $product;
        });

        return response()->json(['data' => $product->fresh()]);
    }
}
