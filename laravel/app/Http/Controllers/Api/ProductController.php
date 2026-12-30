<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\RetailBranchScope as Scope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Product::query();
        if ($request->user()->role === 'branch_manager') {
            Scope::scope($query, Scope::context($request));
        }

        $search = $request->query('q');
        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")->orWhere('supplier', 'like', "%{$search}%");
            });
        }
        if ($category = $request->query('category')) $query->where('category', $category);
        if ($status = $request->query('status')) $query->where('status', $status);

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules());
        $context = in_array($request->user()->role, ['owner', 'director', 'branch_manager'], true)
            ? Scope::context($request) : null;
        $id = $this->nextId();
        $stock = (int) ($data['stock'] ?? 0);
        $reorder = (int) ($data['reorder'] ?? 0);
        $product = Product::create([
            'id' => $id, 'business' => $context['business'] ?? null, 'branch' => $context['branch'] ?? null,
            'name' => $data['name'], 'sku' => $data['sku'] ?? ('SKU-' . Str::upper(Str::random(6))),
            'category' => $data['category'] ?? 'Pantry', 'brand' => $data['brand'] ?? null,
            'unit' => $data['unit'] ?? 'Piece', 'supplier' => $data['supplier'] ?? null,
            'batch' => $data['batch'] ?? null, 'expiry' => $data['expiry'] ?? null,
            'cost' => $data['cost'] ?? 0, 'price' => $data['price'] ?? 0, 'stock' => $stock,
            'reorder' => $reorder, 'status' => Product::deriveStatus($stock, $reorder),
            'variants' => $data['variants'] ?? [], 'price_levels' => $data['price_levels'] ?? [],
            'discount_limit' => $data['discount_limit'] ?? null,
        ]);

        return response()->json(['data' => $product], 201);
    }

    public function show(Request $request, Product $product): JsonResponse
    {
        $this->authorizeRecord($request, $product);

        return response()->json(['data' => $product]);
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $this->authorizeRecord($request, $product);
        $data = $request->validate($this->rules(true));
        $product->fill($data);
        $product->status = Product::deriveStatus((int) $product->stock, (int) $product->reorder);
        $product->save();

        return response()->json(['data' => $product]);
    }

    public function destroy(Request $request, Product $product): JsonResponse
    {
        $this->authorizeRecord($request, $product);
        $id = $product->id;
        $product->delete();

        return response()->json(['data' => ['id' => $id, 'deleted' => true]]);
    }

    private function authorizeRecord(Request $request, Product $product): void
    {
        if ($request->user()->role === 'branch_manager') Scope::assertRecord($product, Scope::context($request));
    }

    private function rules(bool $update = false): array
    {
        $sometimes = $update ? 'sometimes' : 'nullable';
        return [
            'name' => [$update ? 'sometimes' : 'required', 'string', 'max:255'],
            'sku' => [$sometimes, 'string', 'max:100', 'unique:products,sku' . ($update ? ',' . request()->route('product')->id : '')],
            'category' => [$sometimes, 'string', 'max:100'], 'brand' => [$sometimes, 'string', 'max:100'],
            'unit' => [$sometimes, 'string', 'max:50'], 'supplier' => [$sometimes, 'string', 'max:255'],
            'batch' => [$sometimes, 'string', 'max:100'], 'expiry' => [$sometimes, 'date'],
            'cost' => [$sometimes, 'numeric', 'min:0'], 'price' => [$sometimes, 'numeric', 'min:0'],
            'stock' => [$sometimes, 'integer', 'min:0'], 'reorder' => [$sometimes, 'integer', 'min:0'],
            'variants' => [$sometimes, 'array'], 'variants.*' => ['string', 'max:100'],
            'price_levels' => [$sometimes, 'array'],
            'price_levels.*.label' => ['required_with:price_levels', 'string', 'max:100'],
            'price_levels.*.price' => ['required_with:price_levels', 'numeric', 'min:0'],
            'discount_limit' => [$sometimes, 'numeric', 'min:0'],
        ];
    }

    private function nextId(): string
    {
        do {
            $id = 'PRD-' . Str::upper(Str::random(6));
        } while (Product::whereKey($id)->exists());

        return $id;
    }
}
