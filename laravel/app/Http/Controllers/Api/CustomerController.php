<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Services\RetailBranchScope as Scope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CustomerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Customer::query();
        if ($request->user()->role === 'branch_manager') Scope::scope($query, Scope::context($request));

        return response()->json(['data' => $query->orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'], 'phone' => ['nullable', 'string', 'max:50'],
            'group' => ['nullable', 'string', 'max:100'], 'points' => ['nullable', 'integer', 'min:0'],
            'debt' => ['nullable', 'numeric', 'min:0'], 'purchases' => ['nullable', 'integer', 'min:0'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);
        $context = in_array($request->user()->role, ['owner', 'director', 'branch_manager'], true) ? Scope::context($request) : null;
        do {
            $id = 'CUS-' . Str::upper(Str::random(6));
        } while (Customer::whereKey($id)->exists());
        $customer = Customer::create(array_merge([
            'id' => $id, 'business' => $context['business'] ?? null, 'branch' => $context['branch'] ?? null,
            'phone' => '', 'group' => 'Retail', 'points' => 0, 'debt' => 0, 'purchases' => 0, 'status' => 'active',
        ], $data));

        return response()->json(['data' => $customer], 201);
    }

    public function update(Request $request, Customer $customer): JsonResponse
    {
        $this->authorizeRecord($request, $customer);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'], 'phone' => ['nullable', 'string', 'max:50'],
            'group' => ['nullable', 'string', 'max:100'], 'points' => ['sometimes', 'integer', 'min:0'],
            'debt' => ['sometimes', 'numeric', 'min:0'], 'purchases' => ['sometimes', 'integer', 'min:0'],
            'status' => ['nullable', 'string', 'max:50'],
        ]);
        $customer->fill($data)->save();

        return response()->json(['data' => $customer]);
    }

    public function destroy(Request $request, Customer $customer): JsonResponse
    {
        $this->authorizeRecord($request, $customer);
        $id = $customer->id;
        $customer->delete();

        return response()->json(['data' => ['id' => $id, 'deleted' => true]]);
    }

    private function authorizeRecord(Request $request, Customer $customer): void
    {
        if ($request->user()->role === 'branch_manager') Scope::assertRecord($customer, Scope::context($request));
    }
}
