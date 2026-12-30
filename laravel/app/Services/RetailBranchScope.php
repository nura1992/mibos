<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\Product;
use App\Models\RetailOperation;
use App\Models\RetailSetting;
use App\Models\Sale;
use App\Models\Supplier;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The only branch selector allowed by the retail API. Branch managers get
 * their assigned branch plus explicit grants; owners/directors may select a
 * branch in their own business. A client-supplied branch is never trusted.
 */
class RetailBranchScope
{
    public static function context(Request $request, ?string $requestedBranch = null): array
    {
        $user = $request->user();
        $assigned = (string) ($user->branch ?? '');
        $requested = $requestedBranch ?: $request->query('branch') ?: $request->input('branch');
        $privileged = in_array($user->role, ['owner', 'director', 'super_admin'], true);
        $allowed = self::authorizedBranches($user);

        // A requested branch is accepted only when it appears in the
        // server-resolved allowlist. This lets an explicitly granted branch
        // manager select that branch without trusting the client's value.
        $branch = (string) ($requested ?: $assigned);
        if ($branch === '') {
            throw ValidationException::withMessages(['branch' => ['Assign a branch to this user before using retail operations.']]);
        }
        if (! in_array($branch, $allowed, true)) {
            abort(403, 'You do not have access to this branch.');
        }

        return [
            'user' => $user,
            'business' => (string) $user->business,
            'branch' => $branch,
            'assigned_branch' => $assigned,
            'authorized_branches' => $allowed,
            'can_manage_access' => $privileged,
        ];
    }

    public static function authorizedBranches(User $user): array
    {
        $branches = array_filter([(string) ($user->branch ?? '')]);
        $business = (string) $user->business;

        if (in_array($user->role, ['owner', 'director', 'super_admin'], true)) {
            // Head-office roles are explicitly authorized within their own
            // business, but still cannot select another tenant's branch.
            foreach ([
                Sale::query(), Product::query(), Customer::query(), Supplier::query(), Warehouse::query(),
                RetailOperation::query(), RetailSetting::query(),
            ] as $query) {
                $branches = array_merge($branches, $query->where('business', $business)
                    ->whereNotNull('branch')->distinct()->pluck('branch')->all());
            }
            $branches = array_merge($branches, $user->branches()->pluck('name')->all());
        } else {
            $branches = array_merge($branches, DB::table('retail_branch_access')
                ->where('user_id', $user->id)->where('business', $business)
                ->pluck('branch')->all());
        }

        return array_values(array_unique(array_filter(array_map('strval', $branches))));
    }

    public static function scope(Builder $query, array $context, string $column = 'branch'): Builder
    {
        return $query->where('business', $context['business'])->where($column, $context['branch']);
    }

    public static function assertRecord($record, array $context): void
    {
        if (! $record || (string) $record->business !== (string) $context['business']
            || (string) $record->branch !== (string) $context['branch']) {
            abort(404, 'Record not found in your authorized branch.');
        }
    }

    public static function product(array $context, string $id): Product
    {
        $product = self::scope(Product::query(), $context)->whereKey($id)->first();
        if (! $product) {
            throw ValidationException::withMessages(['product_id' => ['Select a product from your assigned branch.']]);
        }

        return $product;
    }

    public static function customer(array $context, string $id)
    {
        $customer = self::scope(Customer::query(), $context)->whereKey($id)->first();
        if (! $customer) {
            throw ValidationException::withMessages(['customer_id' => ['Select a customer from your assigned branch.']]);
        }

        return $customer;
    }

    public static function supplier(array $context, string $id)
    {
        $supplier = self::scope(Supplier::query(), $context)->whereKey($id)->first();
        if (! $supplier) {
            throw ValidationException::withMessages(['supplier_id' => ['Select a supplier from your assigned branch.']]);
        }

        return $supplier;
    }

    public static function sale(array $context, string $id): Sale
    {
        $sale = self::scope(Sale::query(), $context)->whereKey($id)->first();
        if (! $sale) {
            throw ValidationException::withMessages(['sale_id' => ['Select a sale from your assigned branch.']]);
        }

        return $sale;
    }
}
