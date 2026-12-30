<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Supplier;
use App\Services\RetailBranchScope as Scope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SupplierController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Supplier::query();
        if ($request->user()->role === 'branch_manager') Scope::scope($query, Scope::context($request));

        return response()->json(['data' => $query->orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'], 'contact' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'], 'category' => ['nullable', 'string', 'max:255'],
            'orders' => ['nullable', 'integer', 'min:0'], 'balance' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);
        $context = in_array($request->user()->role, ['owner', 'director', 'branch_manager'], true) ? Scope::context($request) : null;
        do {
            $id = 'SUP-' . Str::upper(Str::random(6));
        } while (Supplier::whereKey($id)->exists());
        $supplier = Supplier::create(array_merge([
            'id' => $id, 'business' => $context['business'] ?? null, 'branch' => $context['branch'] ?? null,
            'contact' => '', 'phone' => '', 'category' => '', 'orders' => 0, 'balance' => 0, 'status' => 'active',
        ], $data));

        return response()->json(['data' => $supplier], 201);
    }

    public function update(Request $request, Supplier $supplier): JsonResponse
    {
        $this->authorizeRecord($request, $supplier);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'], 'contact' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'], 'category' => ['nullable', 'string', 'max:255'],
            'orders' => ['sometimes', 'integer', 'min:0'], 'balance' => ['sometimes', 'numeric', 'min:0'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);
        $supplier->fill($data)->save();

        return response()->json(['data' => $supplier]);
    }

    public function destroy(Request $request, Supplier $supplier): JsonResponse
    {
        $this->authorizeRecord($request, $supplier);
        $id = $supplier->id;
        $supplier->delete();

        return response()->json(['data' => ['id' => $id, 'deleted' => true]]);
    }

    private function authorizeRecord(Request $request, Supplier $supplier): void
    {
        if ($request->user()->role === 'branch_manager') Scope::assertRecord($supplier, Scope::context($request));
    }
}
