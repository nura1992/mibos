<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Payment;
use App\Models\Product;
use App\Models\RetailBatch;
use App\Models\RetailNotification;
use App\Models\RetailOperation;
use App\Models\Sale;
use App\Models\Supplier;
use App\Services\RetailBranchScope as Scope;
use App\Services\RetailNotifications;
use App\Services\RetailStock;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RetailOperationController extends Controller
{
    private const GENERIC = [
        'categories_brands', 'pricing_promotions', 'stock_receiving', 'stock_adjustment',
        'stock_transfer', 'stocktake', 'warehouse_shelves', 'staff', 'shifts', 'tills',
        'purchase_requests', 'goods_received', 'returns_refunds', 'expenses', 'loss_prevention',
        'daily_closing', 'pos_holds',
    ];

    private const WRITABLE = [
        'products', 'categories_brands', 'pricing_promotions', 'stock_receiving',
        'stock_adjustment', 'stock_transfer', 'stocktake', 'warehouse_shelves', 'staff',
        'shifts', 'tills', 'payments', 'customers', 'loyalty', 'purchase_requests',
        'suppliers', 'goods_received', 'returns_refunds', 'expenses', 'loss_prevention',
        'daily_closing', 'pos_holds',
    ];

    private const PENDING = [
        'pricing_promotions', 'stock_adjustment', 'stock_transfer', 'stocktake',
        'purchase_requests', 'returns_refunds', 'expenses',
    ];

    public function context(Request $request): JsonResponse
    {
        $context = Scope::context($request);

        return response()->json(['data' => [
            'business' => $context['business'],
            'branch' => $context['branch'],
            'assigned_branch' => $context['assigned_branch'],
            'authorized_branches' => $context['authorized_branches'],
            'can_manage_access' => $context['can_manage_access'],
            'role' => $context['user']->role,
        ]]);
    }

    public function index(Request $request, string $module): JsonResponse
    {
        $context = Scope::context($request);
        $rows = $this->rowsFor($module, $context);
        $rows = $this->filterRows($rows, $request);
        if ($request->boolean('export')) {
            return response()->json([
                'data' => $rows, 'meta' => ['total' => count($rows), 'export' => true],
                'options' => $this->optionsFor($context), 'module' => $module,
            ]);
        }
        [$pageRows, $meta] = $this->paginate($rows, $request);

        return response()->json([
            'data' => $pageRows,
            'meta' => $meta,
            'options' => $this->optionsFor($context),
            'module' => $module,
        ]);
    }

    public function show(Request $request, string $module, string $id): JsonResponse
    {
        $context = Scope::context($request);
        if (str_starts_with($id, 'NTF-')) {
            $notification = RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])->whereKey($id)->first();
            abort_unless($notification, 404, 'Notification not found in your authorized branch.');

            return response()->json(['data' => $this->notificationRow($notification)]);
        }

        $record = $this->findRecord($module, $id, $context);

        return response()->json(['data' => $this->rowForRecord($record, $context)]);
    }

    public function store(Request $request, string $module): JsonResponse
    {
        if (! in_array($module, self::WRITABLE, true)) {
            return response()->json(['message' => 'This register is read-only. Use its available action instead.'], 405);
        }
        $context = Scope::context($request);
        $data = $request->validate($this->rules());

        if ($module === 'payments') {
            return $this->storePayment($request, $context, $data);
        }
        if ($module === 'products') {
            return $this->storeProduct($context, $data);
        }
        if ($module === 'customers' || $module === 'suppliers') {
            return $this->storeParty($module, $context, $data);
        }

        $operation = DB::transaction(function () use ($module, $context, $data) {
            $operation = $this->makeOperation($module, $context, $data);
            $this->applyCreateSideEffects($module, $operation, $data, $context);

            return $operation;
        });
        RetailNotifications::sync($context);

        return response()->json(['data' => $this->rowForRecord($operation->fresh(), $context)], 201);
    }

    public function update(Request $request, string $module, string $id): JsonResponse
    {
        $context = Scope::context($request);
        abort_if($module === 'approvals', 404, 'Use the record module route for edits.');
        $data = $request->validate($this->rules(true));
        $record = $this->findRecord($module, $id, $context);

        if ($record instanceof Product) {
            return $this->updateProduct($record, $context, $data);
        }
        if ($record instanceof Customer || $record instanceof Supplier) {
            $allowed = $record instanceof Customer
                ? ['name', 'phone', 'group', 'points', 'debt', 'purchases', 'status']
                : ['name', 'contact', 'phone', 'category', 'orders', 'balance', 'status'];
            $record->fill(array_intersect_key($data, array_flip($allowed)))->save();

            return response()->json(['data' => $this->rowForRecord($record->fresh(), $context)]);
        }
        if ($record instanceof RetailBatch) {
            return $this->updateBatch($record, $context, $data);
        }
        if (! $record instanceof RetailOperation) {
            return response()->json(['message' => 'This financial record is read-only.'], 405);
        }
        if (in_array($record->status, ['approved', 'rejected', 'completed'], true)) {
            return response()->json(['message' => 'Closed records cannot be edited. Create a correcting record instead.'], 422);
        }
        if (in_array($record->module, self::PENDING, true) && isset($data['status']) && $data['status'] !== $record->status) {
            throw ValidationException::withMessages(['status' => ['Use the approve or reject action; direct edits cannot bypass the approval workflow.']]);
        }
        if ($record->module === 'tills' && isset($data['status']) && $data['status'] !== $record->status) {
            throw ValidationException::withMessages(['status' => ['Use the close action to reconcile a till.']]);
        }

        $related = $this->resolveOperationRelations($data, $context);
        $this->validateOperationItems($data, $context);
        $operation = DB::transaction(function () use ($record, $data, $related) {
            $record->fill(array_intersect_key($data, array_flip([
                'title', 'kind', 'status', 'occurred_on', 'amount', 'quantity',
            ])));
            if ($record->module === 'staff' && isset($data['name'])) $record->title = $data['name'];
            foreach (['product_id', 'customer_id', 'supplier_id', 'sale_id'] as $key) {
                if (array_key_exists($key, $related)) $record->{$key} = $related[$key]?->id;
            }
            $details = $record->details ?? [];
            foreach ($data as $key => $value) {
                if (! in_array($key, ['title', 'kind', 'status', 'occurred_on', 'amount', 'quantity', 'details', 'branch'], true)) {
                    $details[$key] = $value;
                }
            }
            if (isset($data['details']) && is_array($data['details'])) $details = array_merge($details, $data['details']);
            if (array_key_exists('product_id', $related)) $details['product_name'] = $related['product_id']?->name;
            if (array_key_exists('customer_id', $related)) $details['customer_name'] = $related['customer_id']?->name;
            if (array_key_exists('supplier_id', $related)) $details['supplier_name'] = $related['supplier_id']?->name;
            if (array_key_exists('sale_id', $related)) $details['sale_total'] = $related['sale_id'] ? (float) $related['sale_id']->total : null;
            if (array_key_exists('staff_id', $related)) {
                $details['staff_name'] = $related['staff_id']?->title;
                $details['role'] = $related['staff_id']?->details['role'] ?? 'Staff';
            }
            if (array_key_exists('purchase_request_id', $related)) {
                $details['purchase_request_reference'] = $related['purchase_request_id']?->reference;
                $details['purchase_request_status'] = $related['purchase_request_id']?->status;
            }
            $record->details = $this->sanitizeDetails($details);
            $record->save();

            return $record;
        });
        RetailNotifications::sync($context);

        return response()->json(['data' => $this->rowForRecord($operation->fresh(), $context)]);
    }

    public function approve(Request $request, string $module, string $id): JsonResponse
    {
        return $this->review($request, $module, $id, true);
    }

    public function reject(Request $request, string $module, string $id): JsonResponse
    {
        return $this->review($request, $module, $id, false);
    }

    public function reconcile(Request $request, string $module, string $id): JsonResponse
    {
        abort_unless(in_array($module, ['payments', 'payment_reconciliation'], true), 404, 'Unknown reconciliation route.');
        $context = Scope::context($request);
        $payment = Scope::scope(Payment::query(), $context)->whereKey($id)->first();
        abort_unless($payment, 404, 'Payment not found in your authorized branch.');
        if ($payment->status !== 'confirmed') {
            throw ValidationException::withMessages(['payment' => ['Only server-confirmed payments can be reconciled.']]);
        }
        $match = $this->matchSale($payment, $context);
        if (! $match) {
            throw ValidationException::withMessages(['payment' => ['No unique sale match was found; review the reference manually.']]);
        }
        $payment->reconciled_at = now();
        $payment->reconciled_by = $context['user']->id;
        $payment->save();

        return response()->json(['data' => $this->reconciliationRow($payment, $match, $context)]);
    }

    public function closeTill(Request $request, string $module, string $id): JsonResponse
    {
        abort_unless($module === 'tills', 404, 'Unknown till route.');
        $context = Scope::context($request);
        $data = $request->validate(['counted_cash' => ['required', 'numeric', 'min:0']]);
        $till = Scope::scope(RetailOperation::query(), $context)->whereKey($id)->where('module', 'tills')->first();
        abort_unless($till, 404, 'Till session not found in your authorized branch.');
        $details = $till->details ?? [];
        $expected = (float) ($details['expected_cash'] ?? 0);
        $counted = (float) $data['counted_cash'];
        $details['counted_cash'] = $counted;
        $details['expected_cash'] = $expected;
        $details['variance'] = round($counted - $expected, 2);
        $details['closed_at'] = now()->toIso8601String();
        $till->details = $details;
        $till->status = 'completed';
        $till->amount = $details['variance'];
        $till->save();
        RetailNotifications::sync($context);

        return response()->json(['data' => $this->rowForRecord($till->fresh(), $context)]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $context = Scope::context($request);
        RetailNotifications::sync($context);
        $rows = RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])
            ->latest()->get()->map(fn ($n) => $this->notificationRow($n))->all();
        [$pageRows, $meta] = $this->paginate($rows, $request);

        return response()->json([
            'data' => $pageRows, 'meta' => $meta,
            'unread' => RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])->whereNull('read_at')->count(),
        ]);
    }

    public function readNotifications(Request $request): JsonResponse
    {
        $context = Scope::context($request);
        $data = $request->validate(['id' => ['nullable', 'string']]);
        $query = RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])->whereNull('read_at');
        if (! empty($data['id'])) {
            $query->whereKey($data['id']);
        }
        $query->update(['read_at' => now()]);
        $unread = RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])
            ->whereNull('read_at')->count();

        return response()->json(['data' => ['ok' => true, 'unread' => $unread]]);
    }

    public function search(Request $request): JsonResponse
    {
        $context = Scope::context($request);
        $data = $request->validate(['q' => ['required', 'string', 'min:2', 'max:100']]);
        $q = $data['q'];
        $results = [];
        foreach (Scope::scope(Product::query(), $context)->where(function ($query) use ($q) {
            $query->where('name', 'like', "%{$q}%")->orWhere('sku', 'like', "%{$q}%")->orWhere('brand', 'like', "%{$q}%");
        })->limit(5)->get() as $product) {
            $results[] = ['type' => 'product', 'id' => $product->id, 'title' => $product->name, 'subtitle' => $product->sku . ' · ' . $product->stock . ' in stock', 'href' => '#/app/retail/products'];
        }
        foreach (Scope::scope(Customer::query(), $context)->where('name', 'like', "%{$q}%")->limit(4)->get() as $customer) {
            $results[] = ['type' => 'customer', 'id' => $customer->id, 'title' => $customer->name, 'subtitle' => $customer->phone ?: $customer->group, 'href' => '#/app/retail/customers'];
        }
        foreach (Scope::scope(Supplier::query(), $context)->where('name', 'like', "%{$q}%")->limit(3)->get() as $supplier) {
            $results[] = ['type' => 'supplier', 'id' => $supplier->id, 'title' => $supplier->name, 'subtitle' => $supplier->category ?: $supplier->contact, 'href' => '#/app/retail/suppliers'];
        }

        return response()->json(['data' => array_slice($results, 0, 12)]);
    }

    private function rowsFor(string $module, array $context): array
    {
        if ($module === 'notifications') {
            RetailNotifications::sync($context);

            return RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])->latest()->get()
                ->map(fn ($n) => $this->notificationRow($n))->all();
        }
        if ($module === 'products' || $module === 'inventory_control') {
            return Scope::scope(Product::query(), $context)->latest()->get()->map(fn ($p) => $this->productRow($p))->all();
        }
        if ($module === 'reorder') {
            return $this->reorderRows($context);
        }
        if ($module === 'sales_transactions') {
            return Scope::scope(Sale::query(), $context)->with('items')->latest()->get()->map(fn ($s) => $this->saleRow($s))->all();
        }
        if ($module === 'payments') {
            return Scope::scope(Payment::query(), $context)->latest()->get()->map(fn ($p) => $this->paymentRow($p, $context))->all();
        }
        if ($module === 'customers' || $module === 'loyalty') {
            return Scope::scope(Customer::query(), $context)->orderBy('name')->get()->map(fn ($c) => $this->customerRow($c))->all();
        }
        if ($module === 'suppliers') {
            return Scope::scope(Supplier::query(), $context)->orderBy('name')->get()->map(fn ($s) => $this->supplierRow($s))->all();
        }
        if ($module === 'batches_expiry') {
            return Scope::scope(RetailBatch::query(), $context)->with('product')->latest()->get()->map(fn ($b) => $this->batchRow($b))->all();
        }
        if ($module === 'payment_reconciliation') {
            return Scope::scope(Payment::query(), $context)->latest()->get()->map(function ($payment) use ($context) {
                $match = $this->matchSale($payment, $context);

                return $this->reconciliationRow($payment, $match, $context);
            })->all();
        }
        if ($module === 'approvals') {
            return Scope::scope(RetailOperation::query(), $context)->where('requires_approval', true)->latest()->get()
                ->map(fn ($o) => $this->operationRow($o))->all();
        }
        if ($module === 'loss_prevention') {
            return $this->lossRows($context);
        }
        if (in_array($module, self::GENERIC, true)) {
            return Scope::scope(RetailOperation::query(), $context)->where('module', $module)->latest()->get()
                ->map(fn ($o) => $this->operationRow($o))->all();
        }

        abort(404, 'Unknown retail module.');
    }

    private function filterRows(array $rows, Request $request): array
    {
        $q = trim((string) $request->query('q', ''));
        $status = (string) $request->query('status', '');
        $from = $request->query('from');
        $to = $request->query('to');
        $category = (string) $request->query('category', '');
        return array_values(array_filter($rows, function ($row) use ($q, $status, $from, $to, $category) {
            if ($q !== '' && ! str_contains(strtolower(json_encode($row) ?: ''), strtolower($q))) {
                return false;
            }
            if ($status !== '' && $status !== 'all' && (string) ($row['status'] ?? '') !== $status) {
                return false;
            }
            if ($category !== '' && $category !== 'all' && (string) ($row['category'] ?? $row['details']['category'] ?? '') !== $category) {
                return false;
            }
            $date = (string) ($row['occurred_on'] ?? $row['date'] ?? $row['created_at'] ?? '');
            $day = substr($date, 0, 10);
            if ($from && $day && $day < substr((string) $from, 0, 10)) return false;
            if ($to && $day && $day > substr((string) $to, 0, 10)) return false;
            return true;
        }));
    }

    private function paginate(array $rows, Request $request): array
    {
        $perPage = min(100, max(1, (int) $request->query('per_page', 10)));
        $total = count($rows);
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = min($lastPage, max(1, (int) $request->query('page', 1)));

        return [array_slice($rows, ($page - 1) * $perPage, $perPage), [
            'total' => $total, 'page' => $page, 'per_page' => $perPage, 'last_page' => $lastPage,
        ]];
    }

    private function optionsFor(array $context): array
    {
        $products = Scope::scope(Product::query(), $context)->orderBy('name')->get()->map(fn ($p) => [
            'id' => $p->id, 'name' => $p->name, 'sku' => $p->sku, 'stock' => (int) $p->stock,
            'price' => (float) $p->price, 'cost' => (float) $p->cost,
            'variants' => $p->variants ?? [], 'price_levels' => $p->price_levels ?? [],
        ])->all();
        $customers = Scope::scope(Customer::query(), $context)->orderBy('name')->get()->map(fn ($c) => [
            'id' => $c->id, 'name' => $c->name, 'phone' => $c->phone, 'group' => $c->group, 'points' => (int) $c->points,
        ])->all();
        $suppliers = Scope::scope(Supplier::query(), $context)->orderBy('name')->get()->map(fn ($s) => [
            'id' => $s->id, 'name' => $s->name, 'contact' => $s->contact, 'category' => $s->category,
        ])->all();
        $staff = Scope::scope(RetailOperation::query(), $context)->where('module', 'staff')->where('status', 'active')->get()->map(fn ($s) => [
            'id' => $s->id, 'name' => $s->title, 'role' => $s->details['role'] ?? 'Staff',
        ])->all();
        $sales = Scope::scope(Sale::query(), $context)->latest()->limit(100)->get()->map(fn ($s) => [
            'id' => $s->id, 'name' => $s->id . ' · ' . $s->customer, 'customer' => $s->customer,
            'total' => (float) $s->total, 'payment_method' => $s->payment_method,
        ])->all();
        $warehouses = Scope::scope(\App\Models\Warehouse::query(), $context)->orderBy('name')->get()->map(fn ($w) => [
            'id' => (string) $w->id, 'name' => $w->name, 'type' => $w->type,
        ])->all();
        $purchaseRequests = Scope::scope(RetailOperation::query(), $context)->where('module', 'purchase_requests')
            ->whereIn('status', ['approved', 'pending'])->get()->map(fn ($r) => [
                'id' => $r->id, 'name' => $r->reference . ' · ' . $r->title, 'status' => $r->status,
            ])->all();

        return [
            'products' => $products, 'customers' => $customers, 'suppliers' => $suppliers,
            'staff' => $staff, 'sales' => $sales, 'warehouses' => $warehouses,
            'purchaseRequests' => $purchaseRequests, 'branches' => $context['authorized_branches'],
        ];
    }

    private function rules(bool $update = false): array
    {
        $nullable = $update ? 'sometimes' : 'nullable';
        $rules = [
            'title' => [$nullable, 'string', 'max:255'], 'name' => [$nullable, 'string', 'max:255'],
            'sku' => [$nullable, 'string', 'max:100'], 'batch' => [$nullable, 'string', 'max:100'],
            'reference' => [$nullable, 'string', 'max:100'], 'kind' => [$nullable, 'string', 'max:50'],
            'status' => [$nullable, 'string', 'max:50'], 'branch' => [$nullable, 'string', 'max:255'],
            'product_id' => [$nullable, 'string', 'max:100'], 'customer_id' => [$nullable, 'string', 'max:100'],
            'supplier_id' => [$nullable, 'string', 'max:100'], 'sale_id' => [$nullable, 'string', 'max:100'],
            'staff_id' => [$nullable, 'string', 'max:100'], 'purchase_request_id' => [$nullable, 'string', 'max:100'],
            'payment_id' => [$nullable, 'string', 'max:100'], 'occurred_on' => [$nullable, 'date'],
            'date' => [$nullable, 'date'], 'closing_date' => [$nullable, 'date'], 'expected_date' => [$nullable, 'date'],
            'expiry_date' => [$nullable, 'date'], 'clock_in' => [$nullable, 'date'], 'clock_out' => [$nullable, 'date'],
            'amount' => [$nullable, 'numeric'], 'quantity' => [$nullable, 'integer'], 'delta' => [$nullable, 'integer'],
            'points' => [$nullable, 'integer'], 'stock' => [$nullable, 'integer', 'min:0'],
            'reorder' => [$nullable, 'integer', 'min:0'], 'cost' => [$nullable, 'numeric', 'min:0'],
            'price' => [$nullable, 'numeric', 'min:0'], 'discount_limit' => [$nullable, 'numeric', 'min:0'],
            'discount_percent' => [$nullable, 'numeric', 'min:0', 'max:100'], 'max_discount' => [$nullable, 'numeric', 'min:0'],
            'opening_float' => [$nullable, 'numeric', 'min:0'], 'counted_cash' => [$nullable, 'numeric', 'min:0'],
            'expected_cash' => [$nullable, 'numeric', 'min:0'], 'bins' => [$nullable, 'integer', 'min:0'],
            'orders' => [$nullable, 'integer', 'min:0'], 'purchases' => [$nullable, 'integer', 'min:0'],
            'debt' => [$nullable, 'numeric', 'min:0'], 'balance' => [$nullable, 'numeric', 'min:0'],
            'payment_method' => [$nullable, 'string', 'max:50'], 'method' => [$nullable, 'string', 'max:50'],
            'provider' => [$nullable, 'string', 'max:50'], 'cashier' => [$nullable, 'string', 'max:255'],
            'role' => [$nullable, 'string', 'max:100'], 'email' => [$nullable, 'email', 'max:255'],
            'phone' => [$nullable, 'string', 'max:50'], 'category' => [$nullable, 'string', 'max:100'],
            'brand' => [$nullable, 'string', 'max:100'], 'unit' => [$nullable, 'string', 'max:50'],
            'supplier' => [$nullable, 'string', 'max:255'], 'customer' => [$nullable, 'string', 'max:255'],
            'group' => [$nullable, 'string', 'max:100'], 'contact' => [$nullable, 'string', 'max:255'],
            'description' => [$nullable, 'string', 'max:1000'], 'location' => [$nullable, 'string', 'max:255'],
            'location_from' => [$nullable, 'string', 'max:255'], 'location_to' => [$nullable, 'string', 'max:255'],
            'expected_qty' => [$nullable, 'integer'], 'counted_qty' => [$nullable, 'integer'],
            'staff_name' => [$nullable, 'string', 'max:255'], 'cashier_name' => [$nullable, 'string', 'max:255'],
            'vendor' => [$nullable, 'string', 'max:255'], 'expense_category' => [$nullable, 'string', 'max:100'],
            'promotion_code' => [$nullable, 'string', 'max:100'], 'start_date' => [$nullable, 'date'], 'end_date' => [$nullable, 'date'],
            'target_price' => [$nullable, 'numeric', 'min:0'], 'refund_reason' => [$nullable, 'string', 'max:1000'],
            'notes' => [$nullable, 'string', 'max:2000'], 'handover_notes' => [$nullable, 'string', 'max:2000'],
            'rejection_reason' => [$nullable, 'string', 'max:2000'], 'batch_number' => [$nullable, 'string', 'max:100'],
            'price_level' => [$nullable, 'string', 'max:100'], 'type' => [$nullable, 'string', 'max:50'],
            'severity' => [$nullable, 'string', 'max:50'], 'requires_approval' => [$nullable, 'boolean'],
            'details' => [$nullable, 'array'], 'items' => [$nullable, 'array'],
            'items.*.product_id' => ['required_with:items', 'string', 'max:100'],
            'items.*.qty' => ['required_with:items', 'integer', 'min:1'],
            'items.*.variant' => ['nullable', 'string', 'max:100'],
            'variants' => [$nullable, 'array'], 'variants.*' => ['string', 'max:100'],
            'price_levels' => [$nullable, 'array'],
            'price_levels.*.label' => ['required_with:price_levels', 'string', 'max:100'],
            'price_levels.*.price' => ['required_with:price_levels', 'numeric', 'min:0'],
        ];
        if ($update) {
            foreach ($rules as $key => $rule) {
                if ($key === 'items.*.product_id' || $key === 'items.*.qty' || str_starts_with($key, 'price_levels.')) {
                    continue;
                }
                $rules[$key][0] = 'sometimes';
            }
        }

        return $rules;
    }

    private function storeProduct(array $context, array $data): JsonResponse
    {
        if (empty($data['name'])) {
            throw ValidationException::withMessages(['name' => ['Product name is required.']]);
        }
        $sku = $data['sku'] ?? null;
        if ($sku && Product::where('sku', $sku)->exists()) {
            throw ValidationException::withMessages(['sku' => ['This SKU already exists.']]);
        }
        do {
            $id = 'PRD-' . Str::upper(Str::random(6));
        } while (Product::whereKey($id)->exists());
        $stock = (int) ($data['stock'] ?? 0);
        $reorder = (int) ($data['reorder'] ?? 0);
        $product = DB::transaction(function () use ($context, $data, $id, $sku, $stock, $reorder) {
            $product = Product::create([
                'id' => $id, 'business' => $context['business'], 'branch' => $context['branch'],
                'name' => $data['name'], 'sku' => $sku ?: ('SKU-' . Str::upper(Str::random(6))),
                'category' => $data['category'] ?? 'Uncategorised', 'brand' => $data['brand'] ?? null,
                'unit' => $data['unit'] ?? 'Piece', 'supplier' => $data['supplier'] ?? null,
                'batch' => $data['batch_number'] ?? null, 'expiry' => $data['expiry_date'] ?? null,
                'cost' => $data['cost'] ?? 0, 'price' => $data['price'] ?? 0, 'stock' => 0,
                'reorder' => $reorder, 'status' => Product::deriveStatus(0, $reorder),
                'variants' => $data['variants'] ?? [], 'price_levels' => $data['price_levels'] ?? [],
                'discount_limit' => $data['discount_limit'] ?? null,
            ]);
            if ($stock > 0) {
                $batchNumber = $data['batch_number'] ?? ('OPENING-' . Str::upper(Str::random(6)));
                RetailStock::receive($product, $stock, $batchNumber, $data['expiry_date'] ?? null, 'Opening batch', $context);
            } else {
                $product->stock = 0;
                $product->status = Product::deriveStatus(0, $reorder);
                $product->save();
            }

            return $product;
        });

        return response()->json(['data' => $this->productRow($product->fresh())], 201);
    }

    private function updateProduct(Product $product, array $context, array $data): JsonResponse
    {
        if (! empty($data['sku']) && Product::where('sku', $data['sku'])->whereKeyNot($product->id)->exists()) {
            throw ValidationException::withMessages(['sku' => ['This SKU already exists.']]);
        }
        $product = DB::transaction(function () use ($product, $context, $data) {
            $newStock = array_key_exists('stock', $data) ? (int) $data['stock'] : (int) $product->stock;
            $allowed = ['name', 'sku', 'category', 'brand', 'unit', 'supplier', 'cost', 'price', 'reorder', 'variants', 'price_levels', 'discount_limit'];
            $product->fill(array_intersect_key($data, array_flip($allowed)));
            if ($newStock !== (int) $product->stock) {
                RetailStock::change($product, $newStock - (int) $product->stock, 'Product stock edit', $context);
            }
            $product->status = Product::deriveStatus((int) $product->stock, (int) $product->reorder);
            $product->save();

            return $product;
        });

        return response()->json(['data' => $this->productRow($product->fresh())]);
    }

    private function storeParty(string $module, array $context, array $data): JsonResponse
    {
        if (empty($data['name'])) {
            throw ValidationException::withMessages(['name' => ['Name is required.']]);
        }
        $class = $module === 'customers' ? Customer::class : Supplier::class;
        do {
            $id = ($module === 'customers' ? 'CUS-' : 'SUP-') . Str::upper(Str::random(6));
        } while ($class::whereKey($id)->exists());
        $record = $class::create(array_merge([
            'id' => $id, 'business' => $context['business'], 'branch' => $context['branch'],
            'name' => $data['name'], 'status' => 'active',
        ], array_intersect_key($data, array_flip($module === 'customers'
            ? ['phone', 'group', 'points', 'debt', 'purchases']
            : ['contact', 'phone', 'category', 'orders', 'balance']))));

        return response()->json(['data' => $this->rowForRecord($record, $context)], 201);
    }

    private function resolveOperationRelations(array $data, array $context): array
    {
        $related = [];
        foreach (['product_id', 'customer_id', 'supplier_id', 'sale_id'] as $key) {
            if (! array_key_exists($key, $data)) continue;
            $related[$key] = match ($key) {
                'product_id' => $data[$key] ? Scope::product($context, $data[$key]) : null,
                'customer_id' => $data[$key] ? Scope::customer($context, $data[$key]) : null,
                'supplier_id' => $data[$key] ? Scope::supplier($context, $data[$key]) : null,
                'sale_id' => $data[$key] ? Scope::sale($context, $data[$key]) : null,
            };
        }
        if (array_key_exists('staff_id', $data)) {
            $staff = $data['staff_id'] ? Scope::scope(RetailOperation::query(), $context)
                ->whereKey($data['staff_id'])->where('module', 'staff')->first() : null;
            if ($data['staff_id'] && ! $staff) {
                throw ValidationException::withMessages(['staff_id' => ['Select a staff member from your assigned branch.']]);
            }
            $related['staff_id'] = $staff;
        }
        if (array_key_exists('purchase_request_id', $data)) {
            $purchaseRequest = $data['purchase_request_id'] ? Scope::scope(RetailOperation::query(), $context)
                ->whereKey($data['purchase_request_id'])->where('module', 'purchase_requests')->first() : null;
            if ($data['purchase_request_id'] && ! $purchaseRequest) {
                throw ValidationException::withMessages(['purchase_request_id' => ['Select a purchase request from your assigned branch.']]);
            }
            $related['purchase_request_id'] = $purchaseRequest;
        }

        return $related;
    }

    private function validateOperationItems(array $data, array $context): void
    {
        $groups = [];
        if (isset($data['items']) && is_array($data['items'])) $groups[] = $data['items'];
        if (isset($data['details']['items']) && is_array($data['details']['items'])) $groups[] = $data['details']['items'];
        foreach ($groups as $items) {
            foreach ($items as $item) {
                if (! is_array($item) || ! isset($item['product_id']) || ! is_string($item['product_id']) || $item['product_id'] === '') {
                    throw ValidationException::withMessages(['items' => ['Every held or returned line must select a product.']]);
                }
                if (! isset($item['qty']) || filter_var($item['qty'], FILTER_VALIDATE_INT) === false || (int) $item['qty'] < 1) {
                    throw ValidationException::withMessages(['items' => ['Every held or returned line needs a positive whole-number quantity.']]);
                }
                $product = Scope::product($context, $item['product_id']);
                if (! empty($item['variant']) && ! in_array((string) $item['variant'], $product->variants ?? [], true)) {
                    throw ValidationException::withMessages(['items' => ["Unknown variant for {$product->name}."]]);
                }
            }
        }
    }

    private function makeOperation(string $module, array $context, array $data): RetailOperation
    {
        $this->validateOperationItems($data, $context);
        $product = ! empty($data['product_id']) ? Scope::product($context, $data['product_id']) : null;
        $customer = ! empty($data['customer_id']) ? Scope::customer($context, $data['customer_id']) : null;
        $supplier = ! empty($data['supplier_id']) ? Scope::supplier($context, $data['supplier_id']) : null;
        $sale = ! empty($data['sale_id']) ? Scope::sale($context, $data['sale_id']) : null;
        $staff = ! empty($data['staff_id']) ? Scope::scope(RetailOperation::query(), $context)->whereKey($data['staff_id'])->where('module', 'staff')->first() : null;
        if (! empty($data['staff_id']) && ! $staff) {
            throw ValidationException::withMessages(['staff_id' => ['Select a staff member from your assigned branch.']]);
        }
        $title = $data['title'] ?? $data['name'] ?? $data['cashier_name'] ?? $data['staff_name'] ?? null;
        $title = $title ?: ($product?->name ?? $customer?->name ?? $supplier?->name ?? $sale?->id ?? $staff?->title ?? null);
        if (! $title) {
            throw ValidationException::withMessages(['title' => ['A title or related record is required.']]);
        }
        $status = $data['status'] ?? (in_array($module, self::PENDING, true) ? 'pending' : ($module === 'shifts' && empty($data['clock_out']) ? 'active' : 'completed'));
        if ($module === 'categories_brands' || $module === 'warehouse_shelves' || $module === 'staff') $status = $data['status'] ?? 'active';
        if ($module === 'tills') $status = $data['status'] ?? 'active';
        if ($module === 'pos_holds') $status = 'suspended';
        if ($module === 'loss_prevention') $status = $data['status'] ?? 'open';
        $amount = $data['amount'] ?? ($sale ? abs((float) $sale->total) : null);
        $quantity = $data['quantity'] ?? $data['delta'] ?? $data['points'] ?? null;
        $occurred = $data['occurred_on'] ?? $data['date'] ?? $data['closing_date'] ?? $data['expected_date'] ?? now()->toDateString();
        $details = $data;
        unset($details['details'], $details['branch'], $details['business'], $details['password'], $details['pin'], $details['cardNumber']);
        $details = $this->sanitizeDetails(array_merge($details, $data['details'] ?? []));
        if ($product) $details['product_name'] = $product->name;
        if ($customer) $details['customer_name'] = $customer->name;
        if ($supplier) $details['supplier_name'] = $supplier->name;
        if ($sale) $details['sale_total'] = (float) $sale->total;
        if ($staff) {
            $details['staff_name'] = $staff->title;
            $details['role'] = $staff->details['role'] ?? 'Staff';
        }
        $reference = $data['reference'] ?? ($this->prefix($module) . '-' . Str::upper(Str::random(6)));
        $exists = RetailOperation::where('business', $context['business'])->where('branch', $context['branch'])
            ->where('module', $module)->where('reference', $reference)->exists();
        if ($exists) throw ValidationException::withMessages(['reference' => ['This reference already exists for the module.']]);
        do {
            $id = 'RO-' . Str::upper(Str::random(10));
        } while (RetailOperation::whereKey($id)->exists());

        return RetailOperation::create([
            'id' => $id, 'business' => $context['business'], 'branch' => $context['branch'],
            'module' => $module, 'kind' => $data['kind'] ?? $module, 'reference' => $reference,
            'title' => (string) $title, 'status' => $status, 'occurred_on' => $occurred,
            'amount' => $amount, 'quantity' => $quantity, 'product_id' => $product?->id,
            'customer_id' => $customer?->id, 'supplier_id' => $supplier?->id, 'sale_id' => $sale?->id,
            'details' => $details, 'requires_approval' => in_array($module, self::PENDING, true),
            'created_by' => $context['user']->id,
        ]);
    }

    private function applyCreateSideEffects(string $module, RetailOperation $operation, array $data, array $context): void
    {
        if ($module === 'stock_receiving' || $module === 'goods_received') {
            if (empty($data['product_id']) || ! isset($data['quantity']) || (int) $data['quantity'] < 1) {
                throw ValidationException::withMessages(['quantity' => ['Select a product and a received quantity of at least one.']]);
            }
            $product = Scope::product($context, $data['product_id']);
            $batch = $data['batch_number'] ?? ($operation->reference . '-BATCH');
            $batchRecord = RetailStock::receive($product, (int) $data['quantity'], $batch, $data['expiry_date'] ?? null, $operation->reference, $context);
            $operation->status = 'completed';
            $operation->details = array_merge($operation->details ?? [], ['batch_id' => $batchRecord->id]);
            $operation->save();
            if ($module === 'goods_received') {
                if (empty($data['purchase_request_id'])) {
                    throw ValidationException::withMessages(['purchase_request_id' => ['Select the approved purchase request.']]);
                }
                $request = Scope::scope(RetailOperation::query(), $context)->whereKey($data['purchase_request_id'])->where('module', 'purchase_requests')->first();
                abort_unless($request, 404, 'Purchase request not found.');
                if ($request->status !== 'approved') {
                    throw ValidationException::withMessages(['purchase_request_id' => ['Only an approved purchase request can be received.']]);
                }
                $request->status = 'received';
                $request->save();
            }
        }
        if ($module === 'loyalty') {
            if (empty($data['customer_id'])) throw ValidationException::withMessages(['customer_id' => ['Select a customer.']]);
            $customer = Scope::customer($context, $data['customer_id']);
            $points = (int) ($data['points'] ?? $data['quantity'] ?? 0);
            if ($points === 0) throw ValidationException::withMessages(['points' => ['Enter a non-zero points adjustment.']]);
            if ((int) $customer->points + $points < 0) throw ValidationException::withMessages(['points' => ['Redemption exceeds available points.']]);
            $customer->points += $points;
            $customer->save();
            $operation->quantity = $points;
            $operation->status = 'completed';
            $operation->save();
        }
        if ($module === 'tills') {
            $date = isset($data['clock_in']) ? Carbon::parse($data['clock_in'])->toDateString() : now()->toDateString();
            $cash = (float) Scope::scope(Payment::query(), $context)->where('method', 'Cash')->where('status', 'confirmed')->whereDate('date', $date)->sum('amount');
            $opening = (float) ($data['opening_float'] ?? 0);
            $operation->details = array_merge($operation->details ?? [], [
                'opening_float' => $opening, 'expected_cash' => round($opening + $cash, 2),
                'opened_at' => $data['clock_in'] ?? now()->toIso8601String(),
            ]);
            $operation->amount = $opening;
            $operation->save();
        }
        if ($module === 'daily_closing') {
            $date = $data['closing_date'] ?? now()->toDateString();
            $cash = (float) Scope::scope(Payment::query(), $context)->where('method', 'Cash')->where('status', 'confirmed')->whereDate('date', $date)->sum('amount');
            $sales = (float) Scope::scope(Sale::query(), $context)->where('status', 'confirmed')->whereDate('created_at', $date)->sum('total');
            $expenses = (float) Scope::scope(RetailOperation::query(), $context)->where('module', 'expenses')->where('status', 'approved')->whereDate('occurred_on', $date)->sum('amount');
            $counted = (float) ($data['counted_cash'] ?? 0);
            $operation->details = array_merge($operation->details ?? [], [
                'expected_cash' => $cash, 'sales_total' => $sales, 'expenses_total' => $expenses,
                'counted_cash' => $counted, 'variance' => round($counted - $cash, 2),
            ]);
            $operation->amount = round($counted - $cash, 2);
            $operation->status = 'completed';
            $operation->save();
        }
        if ($module === 'loss_prevention') {
            RetailNotifications::notify($context, 'fraud', $data['severity'] ?? 'warning', 'audit:' . $operation->id,
                'Audit note: ' . $operation->title, $data['description'] ?? $data['notes'] ?? $operation->reference);
        }
    }

    private function storePayment(Request $request, array $context, array $data): JsonResponse
    {
        $method = $data['method'] ?? $data['payment_method'] ?? null;
        if (! in_array($method, ['Cash', 'Bank Transfer'], true)) {
            throw ValidationException::withMessages(['method' => ['Only cash or bank-transfer records can be entered manually. Gateway payments require server verification.']]);
        }
        if (! isset($data['amount']) || (float) $data['amount'] <= 0) {
            throw ValidationException::withMessages(['amount' => ['Amount must be greater than zero.']]);
        }
        do {
            $id = 'PAY-' . Str::upper(Str::random(8));
        } while (Payment::whereKey($id)->exists());
        $payment = Payment::create([
            'id' => $id, 'business' => $context['business'], 'branch' => $context['branch'],
            'date' => $data['date'] ?? now()->toDateString(), 'provider' => $method,
            'method' => $method, 'ref' => $data['reference'] ?? $id,
            'amount' => $data['amount'], 'status' => 'pending',
        ]);

        return response()->json(['data' => $this->paymentRow($payment, $context)], 201);
    }

    private function review(Request $request, string $module, string $id, bool $approve): JsonResponse
    {
        $context = Scope::context($request);
        $data = $request->validate(['rejection_reason' => ['nullable', 'string', 'max:2000']]);
        $operation = DB::transaction(function () use ($module, $id, $context, $approve, $data) {
            $operation = Scope::scope(RetailOperation::query(), $context)->whereKey($id)->first();
            abort_unless($operation, 404, 'Approval record not found in your authorized branch.');
            if ($module !== 'approvals' && $operation->module !== $module) abort(404, 'Record not found.');
            if (! $operation->requires_approval || $operation->status !== 'pending') {
                throw ValidationException::withMessages(['status' => ['This record is not awaiting review.']]);
            }
            if ($approve) $this->applyApprovalSideEffects($operation, $context);
            $operation->status = $approve ? ($operation->module === 'pricing_promotions' ? 'active' : 'approved') : 'rejected';
            $operation->approved_by = $context['user']->id;
            $operation->approved_at = now();
            if (! $approve) {
                $operation->details = array_merge($operation->details ?? [], ['rejection_reason' => $data['rejection_reason'] ?? 'Not approved']);
            }
            $operation->save();

            return $operation;
        });
        RetailNotifications::sync($context);

        return response()->json(['data' => $this->rowForRecord($operation->fresh(), $context)]);
    }

    private function applyApprovalSideEffects(RetailOperation $operation, array $context): void
    {
        if (in_array($operation->module, ['stock_adjustment', 'stocktake'], true)) {
            if (empty($operation->product_id)) throw ValidationException::withMessages(['product_id' => ['A product is required.']]);
            $product = Scope::product($context, $operation->product_id);
            $delta = (int) ($operation->module === 'stocktake'
                ? (($operation->details['counted_qty'] ?? 0) - ($operation->details['expected_qty'] ?? $product->stock))
                : $operation->quantity);
            RetailStock::change($product, $delta, $operation->reference, $context);
        }
        if ($operation->module === 'stock_transfer') {
            $product = Scope::product($context, $operation->product_id);
            RetailStock::movement($context, $product, 0, $operation->reference . ' · ' . ($operation->details['location_to'] ?? 'Location transfer'));
        }
        if ($operation->module === 'returns_refunds') {
            if (empty($operation->sale_id)) throw ValidationException::withMessages(['sale_id' => ['A original sale is required.']]);
            $sale = Scope::sale($context, $operation->sale_id);
            $items = $operation->details['items'] ?? [];
            if (! $items && ! empty($operation->details['product_id']) && ! empty($operation->details['quantity'])) {
                $items = [['product_id' => $operation->details['product_id'], 'qty' => abs((int) $operation->details['quantity'])]];
            }
            foreach ($items as $item) {
                $product = Scope::product($context, $item['product_id']);
                RetailStock::change($product, (int) $item['qty'], $operation->reference . ' · return', $context);
            }
            $operation->details = array_merge($operation->details ?? [], ['refund_payment_status' => 'pending', 'sale_total' => (float) $sale->total]);
        }
    }

    private function updateBatch(RetailBatch $batch, array $context, array $data): JsonResponse
    {
        $product = Scope::product($context, $batch->product_id);
        $oldStatus = $batch->status;
        $newStatus = $data['status'] ?? $oldStatus;
        if (! in_array($newStatus, ['active', 'inactive', 'quarantined', 'depleted'], true)) {
            throw ValidationException::withMessages(['status' => ['Use active, inactive, quarantined, or depleted for a batch.']]);
        }

        $quantity = abs((int) $batch->quantity);
        $delta = 0;
        if ($oldStatus === 'active' && $newStatus !== 'active') {
            $delta = -$quantity;
        } elseif ($oldStatus !== 'active' && $newStatus === 'active' && $oldStatus !== 'depleted') {
            $delta = $quantity;
        }
        if ($delta !== 0) {
            // The batch row is the source of its own quantity. Adjust only the
            // product total here; adjusting batches too would consume or
            // duplicate the quantity during a status-only transition.
            RetailStock::change($product, $delta, 'Batch ' . $newStatus, $context, false);
        }
        $updates = array_intersect_key($data, array_flip(['status', 'expiry_date', 'batch_number']));
        if ($newStatus === 'depleted' && $oldStatus !== 'depleted') $updates['quantity'] = 0;
        $batch->fill($updates)->save();

        return response()->json(['data' => $this->batchRow($batch->fresh()->load('product'))]);
    }

    private function findRecord(string $module, string $id, array $context)
    {
        if ($module === 'products' || $module === 'inventory_control') {
            $record = Scope::scope(Product::query(), $context)->whereKey($id)->first();
        } elseif ($module === 'customers' || $module === 'loyalty') {
            $record = Scope::scope(Customer::query(), $context)->whereKey($id)->first();
        } elseif ($module === 'suppliers') {
            $record = Scope::scope(Supplier::query(), $context)->whereKey($id)->first();
        } elseif ($module === 'batches_expiry') {
            $record = Scope::scope(RetailBatch::query(), $context)->whereKey($id)->first();
        } elseif ($module === 'payments' || $module === 'payment_reconciliation') {
            $record = Scope::scope(Payment::query(), $context)->whereKey($id)->first();
        } elseif ($module === 'sales_transactions') {
            $record = Scope::scope(Sale::query(), $context)->whereKey($id)->first();
        } else {
            $record = Scope::scope(RetailOperation::query(), $context)->whereKey($id)->first();
            if ($record && $module !== 'approvals' && $record->module !== $module) $record = null;
        }
        abort_unless($record, 404, 'Record not found in your authorized branch.');

        return $record;
    }

    private function rowForRecord($record, array $context): array
    {
        if ($record instanceof Product) return $this->productRow($record);
        if ($record instanceof Customer) return $this->customerRow($record);
        if ($record instanceof Supplier) return $this->supplierRow($record);
        if ($record instanceof RetailBatch) return $this->batchRow($record->load('product'));
        if ($record instanceof Payment) return $this->paymentRow($record, $context);
        if ($record instanceof Sale) return $this->saleRow($record->load('items'));
        if ($record instanceof RetailOperation) return $this->operationRow($record);
        abort(404, 'Record not found.');
    }

    private function productRow(Product $p): array
    {
        return array_merge($p->toArray(), [
            'reference' => $p->sku, 'title' => $p->name, 'date' => optional($p->created_at)->toIso8601String(),
            'details' => ['variants' => $p->variants ?? [], 'price_levels' => $p->price_levels ?? [], 'discount_limit' => $p->discount_limit],
            'inventory_value' => round(((int) $p->stock) * (float) $p->cost, 2),
        ]);
    }

    private function customerRow(Customer $c): array
    {
        return array_merge($c->toArray(), ['reference' => $c->id, 'title' => $c->name, 'date' => optional($c->created_at)->toIso8601String()]);
    }

    private function supplierRow(Supplier $s): array
    {
        return array_merge($s->toArray(), ['reference' => $s->id, 'title' => $s->name, 'date' => optional($s->created_at)->toIso8601String()]);
    }

    private function saleRow(Sale $s): array
    {
        return array_merge($s->toArray(), [
            'reference' => $s->id, 'title' => $s->customer, 'date' => optional($s->created_at)->toIso8601String(),
            'amount' => (float) $s->total, 'payment_method' => $s->payment_method,
            'items' => $s->items->map(fn ($i) => $i->toArray())->all(),
        ]);
    }

    private function paymentRow(Payment $p, array $context): array
    {
        return array_merge($p->toArray(), [
            'reference' => $p->ref ?: $p->id, 'title' => $p->provider . ' · ' . $p->method,
            'date' => optional($p->date)->toIso8601String(), 'amount' => (float) $p->amount,
        ]);
    }

    private function batchRow(RetailBatch $b): array
    {
        return array_merge($b->toArray(), [
            'reference' => $b->batch_number, 'title' => $b->product?->name ?? $b->product_id,
            'product_name' => $b->product?->name ?? $b->product_id,
            'expiry_date' => optional($b->expiry_date)->toDateString(),
            'date' => optional($b->created_at)->toIso8601String(),
        ]);
    }

    private function operationRow(RetailOperation $o): array
    {
        return array_merge($o->toArray(), [
            'date' => optional($o->occurred_on ?? $o->created_at)->toIso8601String(),
            'product_name' => $o->details['product_name'] ?? $o->product_id,
            'customer_name' => $o->details['customer_name'] ?? $o->customer_id,
            'supplier_name' => $o->details['supplier_name'] ?? $o->supplier_id,
        ]);
    }

    private function notificationRow(RetailNotification $n): array
    {
        return [
            'id' => $n->id, 'reference' => $n->dedupe_key, 'title' => $n->title,
            'status' => $n->read_at ? 'read' : 'unread', 'type' => $n->type, 'severity' => $n->severity,
            'message' => $n->message, 'date' => optional($n->created_at)->toIso8601String(),
            'read_at' => optional($n->read_at)->toIso8601String(), 'details' => ['message' => $n->message, 'severity' => $n->severity],
        ];
    }

    private function reconciliationRow(Payment $payment, ?Sale $sale, array $context): array
    {
        $row = $this->paymentRow($payment, $context);
        $row['sale_id'] = $sale?->id;
        $row['sale_reference'] = $sale?->id;
        $row['match_status'] = $sale ? 'matched' : 'unmatched';
        $row['variance'] = $sale ? round((float) $payment->amount - (float) $sale->total, 2) : null;

        return $row;
    }

    private function matchSale(Payment $payment, array $context): ?Sale
    {
        $sales = Scope::scope(Sale::query(), $context)->get();
        $exact = $sales->firstWhere('id', $payment->ref);
        if ($exact) return $exact;
        $matches = $sales->filter(fn ($sale) => optional($sale->created_at)->toDateString() === optional($payment->date)->toDateString()
            && strtolower((string) $sale->payment_method) === strtolower((string) $payment->method)
            && abs((float) $sale->total - (float) $payment->amount) < 0.01)->values();

        return $matches->count() === 1 ? $matches->first() : null;
    }

    private function reorderRows(array $context): array
    {
        $from = now()->subDays(30)->startOfDay();
        $quantities = [];
        $items = \App\Models\SaleItem::whereHas('sale', function ($query) use ($context, $from) {
            Scope::scope($query, $context);
            $query->where('created_at', '>=', $from);
        })->get();
        foreach ($items as $item) $quantities[$item->product_id] = ($quantities[$item->product_id] ?? 0) + (int) $item->qty;
        return Scope::scope(Product::query(), $context)->get()->map(function ($product) use ($quantities) {
            $sold = $quantities[$product->id] ?? 0;
            $averageDaily = $sold / 30;
            $suggested = max(0, ((int) $product->reorder * 2) - (int) $product->stock, (int) ceil($averageDaily * 7) - (int) $product->stock);
            return array_merge($this->productRow($product), ['average_daily_sales' => round($averageDaily, 2), 'suggested_quantity' => $suggested]);
        })->all();
    }

    private function lossRows(array $context): array
    {
        $notes = Scope::scope(RetailOperation::query(), $context)->where('module', 'loss_prevention')->latest()->get()->map(fn ($o) => $this->operationRow($o))->all();
        $alerts = RetailNotification::where('business', $context['business'])->where('branch', $context['branch'])
            ->whereIn('type', ['fraud', 'cash_variance', 'stock_variance'])->latest()->get()->map(fn ($n) => $this->notificationRow($n))->all();

        return array_merge($notes, $alerts);
    }

    private function sanitizeDetails(array $details): array
    {
        array_walk_recursive($details, function (&$value, $key): void {
            if (in_array(strtolower((string) $key), ['password', 'pin', 'cvv', 'cardnumber', 'paymentcredentials'], true)) {
                $value = '[redacted]';
            }
        });

        return $details;
    }

    private function prefix(string $module): string
    {
        return strtoupper(substr(str_replace('_', '-', $module), 0, 12));
    }
}
