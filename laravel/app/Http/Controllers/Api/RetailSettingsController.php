<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\RetailSetting;
use App\Models\User;
use App\Services\RetailBranchScope as Scope;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RetailSettingsController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $context = Scope::context($request);

        return response()->json(['data' => $this->settings($context)]);
    }

    public function update(Request $request): JsonResponse
    {
        $context = Scope::context($request);
        $data = $request->validate([
            'address' => ['nullable', 'string', 'max:255'],
            'sales_target' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'max:3'],
            'timezone' => ['nullable', 'string', 'max:100'],
            'expiry_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'variance_threshold' => ['nullable', 'numeric', 'min:0'],
            'receipt_footer' => ['nullable', 'string', 'max:1000'],
            'notification_email' => ['nullable', 'email', 'max:255'],
            'details' => ['nullable', 'array'],
        ]);
        $setting = RetailSetting::where('business', $context['business'])->where('branch', $context['branch'])->first();
        if (! $setting) {
            do {
                $id = 'SET-' . Str::upper(Str::random(10));
            } while (RetailSetting::whereKey($id)->exists());
            $setting = new RetailSetting(['id' => $id, 'business' => $context['business'], 'branch' => $context['branch']]);
        }
        if (! $setting->exists) {
            $setting->fill([
                'currency' => 'NGN', 'timezone' => 'Africa/Lagos', 'expiry_days' => 30,
                'variance_threshold' => 1000,
            ]);
        }
        // PATCH/PUT payloads may contain only one preference. Do not reset
        // omitted values on an existing branch setting.
        $setting->fill($data);
        $setting->save();

        return response()->json(['data' => $this->settings($context)]);
    }

    public function accessIndex(Request $request): JsonResponse
    {
        $context = Scope::context($request);
        $this->guardAccess($context);
        $rows = DB::table('retail_branch_access')->join('users', 'users.id', '=', 'retail_branch_access.user_id')
            ->where('retail_branch_access.business', $context['business'])->where('retail_branch_access.branch', $context['branch'])
            ->orderBy('users.name')->get(['retail_branch_access.id', 'retail_branch_access.user_id', 'retail_branch_access.branch', 'users.name', 'users.email']);

        return response()->json(['data' => $rows]);
    }

    public function accessStore(Request $request): JsonResponse
    {
        $context = Scope::context($request);
        $this->guardAccess($context);
        $data = $request->validate([
            'branch' => ['required', 'string', 'max:255'], 'email' => ['required', 'email', 'max:255'],
        ]);
        // Re-resolve with the explicitly selected branch for the grant itself.
        $context = Scope::context($request, $data['branch']);
        $target = User::where('business', $context['business'])->where('email', strtolower($data['email']))->first();
        if (! $target || in_array($target->role, ['owner', 'director', 'super_admin'], true)) {
            throw ValidationException::withMessages(['email' => ['Enter a non-head-office user in this business.']]);
        }
        $id = DB::table('retail_branch_access')->insertGetId([
            'business' => $context['business'], 'branch' => $context['branch'], 'user_id' => $target->id,
            'granted_by' => $context['user']->id, 'created_at' => now(), 'updated_at' => now(),
        ]);

        return response()->json(['data' => ['id' => $id, 'user_id' => $target->id, 'name' => $target->name, 'email' => $target->email, 'branch' => $context['branch']]], 201);
    }

    public function accessDestroy(Request $request, int $id): JsonResponse
    {
        $context = Scope::context($request);
        $this->guardAccess($context);
        $deleted = DB::table('retail_branch_access')->where('id', $id)->where('business', $context['business'])->delete();
        abort_unless($deleted, 404, 'Branch access grant not found.');

        return response()->json(['data' => ['ok' => true]]);
    }

    private function settings(array $context): array
    {
        $setting = RetailSetting::where('business', $context['business'])->where('branch', $context['branch'])->first();

        return [
            'business' => $context['business'], 'branch' => $context['branch'],
            'assigned_branch' => $context['assigned_branch'], 'authorized_branches' => $context['authorized_branches'],
            'can_manage_access' => $context['can_manage_access'],
            'address' => $setting->address ?? null, 'sales_target' => $setting?->sales_target,
            'currency' => $setting->currency ?? 'NGN', 'timezone' => $setting->timezone ?? 'Africa/Lagos',
            'expiry_days' => (int) ($setting->expiry_days ?? 30),
            'variance_threshold' => (float) ($setting->variance_threshold ?? 1000),
            'receipt_footer' => $setting->receipt_footer ?? null,
            'notification_email' => $setting->notification_email ?? null,
        ];
    }

    private function guardAccess(array $context): void
    {
        if (! $context['can_manage_access']) abort(403, 'Only an owner or director can authorize additional branch access.');
    }
}
