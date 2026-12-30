<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\ProductionBatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Business-module endpoints (Phase 6): employees (seed staff + the
 * current user's team members), marketers, production batches and
 * deliveries. Write endpoints are role-gated in routes/api.php.
 */
class ModuleController extends Controller
{
    public function employees(Request $request): JsonResponse
    {
        $user = $request->user();

        $members = $user->teamMembers()->orderBy('name')->get()->map(fn ($member) => [
            'name' => $member->name,
            'role' => $member->role ?? 'Staff',
            'branch' => $user->branch ?? 'Head Office',
            'status' => $member->status,
        ]);

        $configured = collect(config('manab.employees', []));
        if ($user->role === 'branch_manager') {
            $configured = $configured->where('branch', $user->branch);
        }
        $merged = $configured->concat($members)
            ->unique(fn ($employee) => strtolower($employee['name']))
            ->values();

        return response()->json(['data' => $merged]);
    }

    public function storeEmployee(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'role' => ['nullable', 'string', 'max:100'],
            'branch' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
        ]);

        $user = $request->user();
        $branch = $user->branch;
        if ($user->role === 'branch_manager') {
            $branch = \App\Services\RetailBranchScope::context($request)['branch'];
        }
        $member = $user->teamMembers()->updateOrCreate(
            ['name' => $data['name']],
            ['role' => $data['role'] ?? 'Staff', 'email' => $data['email'] ?? null, 'status' => 'active']
        );

        return response()->json(['data' => [
            'name' => $member->name,
            'role' => $member->role,
            'branch' => $branch,
            'status' => $member->status,
        ]], 201);
    }

    public function marketers(): JsonResponse
    {
        return response()->json(['data' => config('manab.marketers', [])]);
    }

    public function batches(): JsonResponse
    {
        return response()->json(['data' => ProductionBatch::latest()->get()]);
    }

    public function storeBatch(Request $request): JsonResponse
    {
        $data = $request->validate([
            'product' => ['required', 'string', 'max:255'],
            'planned' => ['required', 'integer', 'min:1'],
        ]);

        do {
            $id = 'BK-' . Str::upper(Str::random(6));
        } while (ProductionBatch::whereKey($id)->exists());

        $batch = ProductionBatch::create([
            'id' => $id,
            'product' => $data['product'],
            'planned' => $data['planned'],
            'produced' => 0,
            'status' => 'processing',
        ]);

        return response()->json(['data' => $batch], 201);
    }

    public function deliveries(): JsonResponse
    {
        return response()->json(['data' => Delivery::latest()->get()]);
    }

    public function storeDelivery(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer' => ['required', 'string', 'max:255'],
            'route' => ['required', 'string', 'max:255'],
            'operator' => ['nullable', 'string', 'max:255'],
        ]);

        do {
            $id = 'WB-' . Str::upper(Str::random(6));
        } while (Delivery::whereKey($id)->exists());

        $delivery = Delivery::create([
            'id' => $id,
            'customer' => $data['customer'],
            'route' => $data['route'],
            'operator' => $data['operator'] ?? 'Unassigned',
            'status' => 'pending',
        ]);

        return response()->json(['data' => $delivery], 201);
    }
}
