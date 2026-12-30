<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Product::query();

        $search = $request->query('q');
        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('supplier', 'like', "%{$search}%");
            });
        }
        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:100', 'unique:products,sku'],
            'category' => ['nullable', 'string', 'max:100'],
            'brand' => ['nullable', 'string', 'max:100'],
            'unit' => ['nullable', 'string', 'max:50'],
            'supplier' => ['nullable', 'string', 'max:255'],
            'batch' => ['nullable', 'string', 'max:100'],
            'expiry' => ['nullable', 'date'],
            'cost' => ['nullable', 'numeric', 'min:0'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'stock' => ['nullable', 'integer', 'min:0'],
            'reorder' => ['nullable', 'integer', 'min:0'],
        ]);

        $id = $this->nextId();
        $stock = (int) ($data['stock'] ?? 0);
        $reorder = (int) ($data['reorder'] ?? 0);

        $product = Product::create([
            'id' => $id,
            'name' => $data['name'],
            'sku' => $data['sku'] ?? ('SKU-' . Str::upper(Str::random(6))),
            'category' => $data['category'] ?? 'Pantry',
            'brand' => $data['brand'] ?? null,
            'unit' => $data['unit'] ?? 'Piece',
            'supplier' => $data['supplier'] ?? null,
            'batch' => $data['batch'] ?? null,
            'expiry' => $data['expiry'] ?? null,
            'cost' => $data['cost'] ?? 0,
            'price' => $data['price'] ?? 0,
            'stock' => $stock,
            'reorder' => $reorder,
            'status' => Product::deriveStatus($stock, $reorder),
        ]);

        return response()->json(['data' => $product], 201);
    }

    public function show(Product $product): JsonResponse
    {
        return response()->json(['data' => $product]);
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:100', 'unique:products,sku,' . $product->id],
            'category' => ['nullable', 'string', 'max:100'],
            'brand' => ['nullable', 'string', 'max:100'],
            'unit' => ['nullable', 'string', 'max:50'],
            'supplier' => ['nullable', 'string', 'max:255'],
            'batch' => ['nullable', 'string', 'max:100'],
            'expiry' => ['nullable', 'date'],
            'cost' => ['sometimes', 'numeric', 'min:0'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'reorder' => ['sometimes', 'integer', 'min:0'],
        ]);

        $product->fill($data);
        $product->status = Product::deriveStatus((int) $product->stock, (int) $product->reorder);
        $product->save();

        return response()->json(['data' => $product]);
    }

    public function destroy(Product $product): JsonResponse
    {
        $id = $product->id;
        $product->delete();

        return response()->json(['data' => ['id' => $id, 'deleted' => true]]);
    }

    private function nextId(): string
    {
        do {
            $id = 'PRD-' . Str::upper(Str::random(6));
        } while (Product::whereKey($id)->exists());

        return $id;
    }
}
