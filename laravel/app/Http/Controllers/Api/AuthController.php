<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    private function profile(User $user): array
    {
        return [
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'branch' => $user->branch,
            'industry' => $user->industry,
            'business' => $user->business,
        ];
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'industry' => ['nullable', 'string', 'max:100'],
            'business' => ['nullable', 'string', 'max:255'],
            'branch' => ['nullable', 'string', 'max:255'],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => $data['password'],
            'role' => 'owner',
            'branch' => $data['branch'] ?? 'Head Office',
            'industry' => $data['industry'] ?? 'supermarket',
            'business' => $data['business'] ?? 'Demo Enterprise Ltd',
        ]);

        return response()->json(['data' => $this->profile($user)], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! Auth::attempt(['email' => strtolower($data['email']), 'password' => $data['password']])) {
            return response()->json(['message' => 'These credentials do not match our records.'], 401);
        }

        $request->session()->regenerate();

        return response()->json([
            'data' => $this->profile(Auth::user()),
            'csrfToken' => csrf_token(),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['data' => ['ok' => true]]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->profile($request->user())]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'business' => ['sometimes', 'string', 'max:255'],
            'industry' => ['sometimes', 'string', 'max:100'],
            'branch' => ['sometimes', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $user->fill($data)->save();

        return response()->json(['data' => $this->profile($user)]);
    }

    public function completeOnboarding(Request $request): JsonResponse
    {
        $data = $request->validate([
            'business' => ['nullable', 'string', 'max:255'],
            'industry' => ['nullable', 'string', 'max:100'],
            'branches' => ['nullable'],
            'warehouses' => ['nullable'],
            'staff' => ['nullable'],
            'teamSize' => ['nullable', 'string', 'max:50'],
            'plan' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();

        if (! empty($data['business'])) {
            $user->business = $data['business'];
        }
        if (! empty($data['industry'])) {
            $user->industry = $data['industry'];
        }

        $branches = $this->namedList($data['branches'] ?? null);
        if ($branches !== null) {
            foreach ($branches as $branch) {
                $user->branches()->updateOrCreate(
                    ['name' => $branch['name']],
                    ['address' => $branch['address'] ?? null, 'status' => 'active']
                );
            }
            if ($branches) {
                $user->branch = $branches[0]['name'];
            }
        }

        $warehouses = $this->namedList($data['warehouses'] ?? null);
        if ($warehouses !== null) {
            foreach ($warehouses as $warehouse) {
                Warehouse::updateOrCreate(
                    ['user_id' => $user->id, 'name' => $warehouse['name']],
                    ['branch' => $user->branch ?? 'Head Office', 'type' => 'Warehouse', 'bins' => 0, 'status' => 'active']
                );
            }
        }

        if (is_array($data['staff'] ?? null)) {
            foreach ($this->namedList($data['staff']) ?? [] as $member) {
                $user->teamMembers()->updateOrCreate(
                    ['name' => $member['name']],
                    ['email' => $member['email'] ?? null, 'role' => $member['role'] ?? null, 'status' => 'active']
                );
            }
        }

        $teamSize = $data['teamSize'] ?? ((isset($data['staff']) && is_string($data['staff'])) ? $data['staff'] : null);
        if (! empty($teamSize)) {
            $user->team_size = $teamSize;
        }
        if (! empty($data['plan'])) {
            $user->plan = $data['plan'];
        }

        $user->save();

        return response()->json([
            'data' => $this->profile($user),
            'workspace' => $this->workspaceOf($user),
        ]);
    }

    public function workspace(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->workspaceOf($request->user())]);
    }

    public function addBranch(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $user->branches()->updateOrCreate(
            ['name' => $data['name']],
            ['address' => $data['address'] ?? null, 'status' => 'active']
        );

        return response()->json(['data' => $this->workspaceOf($user)], 201);
    }

    public function removeBranch(Request $request, string $name): JsonResponse
    {
        $user = $request->user();
        if (! $user->branches()->where('name', $name)->delete()) {
            return response()->json(['message' => 'Branch not found.'], 404);
        }

        return response()->json(['data' => $this->workspaceOf($user)]);
    }

    public function addWarehouse(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
        ]);

        $user = $request->user();
        Warehouse::updateOrCreate(
            ['user_id' => $user->id, 'name' => $data['name']],
            ['branch' => $user->branch ?? 'Head Office', 'type' => 'Warehouse', 'bins' => 0, 'status' => 'active']
        );

        return response()->json(['data' => $this->workspaceOf($user)], 201);
    }

    public function removeWarehouse(Request $request, string $name): JsonResponse
    {
        $user = $request->user();
        $deleted = Warehouse::where('user_id', $user->id)->where('name', $name)->delete();
        if (! $deleted) {
            return response()->json(['message' => 'Warehouse not found.'], 404);
        }

        return response()->json(['data' => $this->workspaceOf($user)]);
    }

    public function addStaff(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'role' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
        ]);

        $user = $request->user();
        $user->teamMembers()->updateOrCreate(
            ['name' => $data['name']],
            ['role' => $data['role'] ?? null, 'email' => isset($data['email']) ? strtolower($data['email']) : null, 'status' => 'active']
        );

        return response()->json(['data' => $this->workspaceOf($user)], 201);
    }

    public function removeStaff(Request $request, string $name): JsonResponse
    {
        $user = $request->user();
        if (! $user->teamMembers()->where('name', $name)->delete()) {
            return response()->json(['message' => 'Team member not found.'], 404);
        }

        return response()->json(['data' => $this->workspaceOf($user)]);
    }

    private function workspaceOf(User $user): array
    {
        return [
            'branches' => $user->branches()->orderBy('name')->get(['name', 'address', 'status']),
            'warehouses' => Warehouse::where(fn ($q) => $q->where('user_id', $user->id)->orWhereNull('user_id'))
                ->orderBy('name')->get(['name', 'branch', 'type', 'bins', 'status']),
            'staff' => $user->teamMembers()->orderBy('name')->get(['name', 'email', 'role', 'status']),
            'teamSize' => $user->team_size,
            'plan' => $user->plan,
        ];
    }

    /**
     * Normalize a wizard/API list input: comma-separated string, or array of
     * strings / {name, address?, role?, email?} objects. Null when absent.
     */
    private function namedList($input): ?array
    {
        if (is_string($input)) {
            return collect(explode(',', $input))
                ->map(fn ($name) => ['name' => trim($name)])
                ->filter(fn ($item) => $item['name'] !== '')
                ->values()->all();
        }
        if (is_array($input)) {
            return collect($input)->map(function ($item) {
                if (is_string($item)) {
                    return ['name' => trim($item)];
                }
                if (is_array($item) && ! empty($item['name'])) {
                    return array_filter([
                        'name' => trim((string) $item['name']),
                        'address' => $item['address'] ?? null,
                        'role' => $item['role'] ?? null,
                        'email' => $item['email'] ?? null,
                    ], fn ($v) => $v !== null);
                }

                return null;
            })->filter()->values()->all();
        }

        return null;
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email']]);

        try {
            Password::broker()->sendResetLink(['email' => strtolower($request->input('email'))]);
        } catch (\Throwable $e) {
            // Enumeration-safe: always return the same generic message.
        }

        return response()->json([
            'message' => 'If an account exists for that email, a password reset link has been sent.',
            'data' => ['ok' => true],
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        // Token-based broker flow: forgot-password issues a single-use,
        // expiring token delivered by email. Never reset on email alone.
        $broker = Password::broker();
        $status = $broker->reset(
            [
                'email' => strtolower($data['email']),
                'token' => $data['token'],
                'password' => $data['password'],
                'password_confirmation' => $data['password'],
            ],
            function (User $user, string $password) {
                $user->password = $password;
                $user->remember_token = Str::random(60);
                $user->save();
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'The given data was invalid.',
                'errors' => ['token' => ['This password reset token is invalid or has expired.']],
            ], 422);
        }

        return response()->json([
            'message' => 'Password has been reset. Please sign in.',
            'data' => ['ok' => true],
        ]);
    }
}
