<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\Warehouse;
use App\Services\RetailBranchScope as Scope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $products = Product::query();
        $warehouses = Warehouse::query();
        if ($request->user()->role === 'branch_manager') {
            $context = Scope::context($request);
            Scope::scope($products, $context);
            Scope::scope($warehouses, $context);
        }

        return response()->json(['data' => ['products' => $products->get(), 'warehouses' => $warehouses->get()]]);
    }

    public function movements(Request $request): JsonResponse
    {
        $limit = min(200, max(1, (int) $request->query('limit', 50)));
        $offset = max(0, (int) $request->query('offset', 0));
        $query = StockMovement::query()->with('product');
        if ($request->user()->role === 'branch_manager') Scope::scope($query, Scope::context($request));
        $total = (clone $query)->count();
        $movements = $query->latest()->skip($offset)->take($limit)->get()->map(function (StockMovement $movement) {
            $ref = null;
            if ($movement->reason && preg_match('/POS sale (\S+)/', $movement->reason, $matches)) $ref = $matches[1];
            return [
                'id' => 'MOV-' . $movement->id, 'productId' => $movement->product_id,
                'productName' => $movement->product?->name ?? $movement->product_id,
                'delta' => (int) $movement->delta, 'balanceAfter' => (int) $movement->balance_after,
                'reason' => $movement->reason ?? 'Manual adjustment', 'source' => $ref ? 'sale' : 'adjust',
                'ref' => $ref, 'at' => optional($movement->created_at)->toIso8601String(),
            ];
        });

        return response()->json(['data' => $movements, 'meta' => ['total' => $total, 'limit' => $limit, 'offset' => $offset]]);
    }

    public function adjust(Request $request): JsonResponse
    {
        $data = $request->validate([
            'id' => ['required', 'string'], 'delta' => ['required', 'integer'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);
        $context = $request->user()->role === 'branch_manager' ? Scope::context($request) : null;
        $product = DB::transaction(function () use ($data, $context) {
            $query = Product::whereKey($data['id'])->lockForUpdate();
            if ($context) Scope::scope($query, $context);
            $product = $query->first();
            abort_unless($product, 404, 'Product not found.');
            $next = $product->stock + (int) $data['delta'];
            if ($next < 0) throw ValidationException::withMessages(['delta' => ['Adjustment would make stock negative.']]);
            $product->stock = $next;
            $product->status = Product::deriveStatus($next, (int) $product->reorder);
            $product->save();
            StockMovement::create([
                'business' => $context['business'] ?? $product->business, 'branch' => $context['branch'] ?? $product->branch,
                'product_id' => $product->id, 'delta' => (int) $data['delta'],
                'reason' => $data['reason'] ?? null, 'balance_after' => $next,
            ]);

            return $product;
        });

        return response()->json(['data' => $product->fresh()]);
    }
}
