<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Payment;
use App\Models\Product;
use App\Models\RetailBatch;
use App\Models\RetailNotification;
use App\Models\RetailOperation;
use App\Models\Sale;
use App\Models\User;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RetailCommandCentreTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoSeeder::class);
    }

    private function loginAs(string $email): void
    {
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => '123456'])->assertOk();
    }

    public function test_dashboard_and_registers_are_limited_to_assigned_branch(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $expected = Sale::where('business', 'Demo Enterprise Ltd')->where('branch', 'Ikeja Central')
            ->where('status', 'confirmed')->where('type', 'Sale')->sum('total');
        $response = $this->getJson('/api/retail/dashboard?from=2026-12-01&to=2026-12-31')->assertOk();
        $response->assertJsonPath('data.branch', 'Ikeja Central');
        $this->assertEqualsWithDelta((float) $expected, (float) $response->json('data.kpis.sales'), 0.01);
        $products = $this->getJson('/api/retail/modules/products?from=2026-01-01&to=2027-12-31')->assertOk()->json('data');
        $this->assertNotEmpty($products);
        foreach ($products as $product) {
            $this->assertSame('Ikeja Central', $product['branch']);
            $this->assertSame('Demo Enterprise Ltd', $product['business']);
        }
        $this->getJson('/api/retail/modules/products?branch=Lekki%20Phase%201')->assertForbidden();
    }

    public function test_retail_pos_uses_server_price_level_discount_limit_and_cost(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $created = $this->postJson('/api/retail/modules/products', [
            'name' => 'Retail Test Variant', 'sku' => 'RETAIL-TEST-1', 'category' => 'Test',
            'cost' => 100, 'price' => 200, 'stock' => 10, 'reorder' => 2,
            'discount_limit' => 10, 'variants' => ['Small', 'Large'],
            'price_levels' => [['label' => 'Trade', 'price' => 180]],
        ])->assertCreated();
        $id = $created->json('data.id');
        $this->assertSame('Ikeja Central', $created->json('data.branch'));
        $customerId = $this->postJson('/api/retail/modules/customers', [
            'name' => 'Server Resolved Customer', 'phone' => '0800000000',
        ])->assertCreated()->json('data.id');
        $sale = $this->postJson('/api/pos/sales', [
            'branch' => 'Ikeja Central', 'paymentMethod' => 'Cash', 'priceLevel' => 'Trade',
            'discountPercent' => 5, 'customer_id' => $customerId, 'customer' => 'Browser Spoof',
            'cashier' => 'Browser Spoof', 'items' => [['id' => $id, 'qty' => 2, 'variant' => 'Small']],
        ])->assertCreated();
        $this->assertSame('Server Resolved Customer', $sale->json('data.customer'));
        $this->assertSame('Tunde Balogun', $sale->json('data.cashier'));
        $this->assertEqualsWithDelta(367.65, (float) $sale->json('data.total'), 0.01);
        $this->assertSame(8, (int) Product::findOrFail($id)->stock);
        $this->assertEqualsWithDelta(100.0, (float) $sale->json('data.items.0.unitCost'), 0.01);
        $this->assertDatabaseHas('payments', ['ref' => $sale->json('data.id'), 'branch' => 'Ikeja Central', 'status' => 'pending']);
        $this->postJson('/api/pos/sales', [
            'branch' => 'Lekki Phase 1', 'items' => [['id' => $id, 'qty' => 1]],
        ])->assertForbidden();
        $hold = $this->postJson('/api/retail/modules/pos_holds', [
            'title' => 'Held variant sale',
            'items' => [['product_id' => $id, 'qty' => 1, 'variant' => 'Small']],
            'payment_method' => 'Cash',
        ])->assertCreated()->assertJsonPath('data.status', 'suspended');
        $holdId = $hold->json('data.id');
        $this->getJson('/api/retail/modules/pos_holds/' . $holdId)->assertOk()
            ->assertJsonPath('data.details.items.0.variant', 'Small');
        $this->putJson('/api/retail/modules/pos_holds/' . $holdId, ['status' => 'resumed'])
            ->assertOk()->assertJsonPath('data.status', 'resumed');
        $this->postJson('/api/auth/logout')->assertOk();
        $this->loginAs('cashier@demo.manabibo.com');
        $this->postJson('/api/pos/sales', [
            'branch' => 'Lekki Phase 1', 'items' => [['id' => 'PRD-1001', 'qty' => 1]],
        ])->assertForbidden();
    }

    public function test_pos_rechecks_stock_for_duplicate_cart_lines(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $id = $this->postJson('/api/retail/modules/products', [
            'name' => 'Duplicate Line Product', 'price' => 100, 'cost' => 50, 'stock' => 3,
        ])->assertCreated()->json('data.id');

        $salesBefore = Sale::where('branch', 'Ikeja Central')->count();
        $this->postJson('/api/pos/sales', [
            'items' => [['id' => $id, 'qty' => 2], ['id' => $id, 'qty' => 2]],
        ])->assertUnprocessable();

        $this->assertSame(3, (int) Product::findOrFail($id)->stock);
        $this->assertSame(3, (int) RetailBatch::where('product_id', $id)->sum('quantity'));
        $this->assertSame($salesBefore, Sale::where('branch', 'Ikeja Central')->count());
    }

    public function test_pos_rejects_a_customer_from_another_branch(): void
    {
        $customer = Customer::create([
            'id' => 'CUS-LEKKI-POS', 'business' => 'Demo Enterprise Ltd', 'branch' => 'Lekki Phase 1',
            'name' => 'Lekki Customer', 'status' => 'active',
        ]);
        $this->loginAs('branch.manager@demo.manabibo.com');

        $this->postJson('/api/pos/sales', [
            'customer_id' => $customer->id,
            'items' => [['id' => 'PRD-1001', 'qty' => 1]],
        ])->assertUnprocessable();
    }

    public function test_receiving_creates_batch_and_stock_adjustment_waits_for_approval(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $before = (int) Product::findOrFail('PRD-1001')->stock;
        $received = $this->postJson('/api/retail/modules/stock_receiving', [
            'product_id' => 'PRD-1001', 'quantity' => 5, 'batch_number' => 'TEST-BATCH',
            'expiry_date' => '2027-01-01', 'supplier_id' => 'SUP-01',
        ])->assertCreated();
        $this->assertSame('completed', $received->json('data.status'));
        $this->assertSame($before + 5, (int) Product::findOrFail('PRD-1001')->stock);
        $this->assertDatabaseHas('retail_batches', ['product_id' => 'PRD-1001', 'batch_number' => 'TEST-BATCH', 'quantity' => 5]);

        $adjustment = $this->postJson('/api/retail/modules/stock_adjustment', [
            'product_id' => 'PRD-1001', 'quantity' => -2, 'description' => 'Damaged units',
        ])->assertCreated();
        $operationId = $adjustment->json('data.id');
        $this->assertSame('pending', $adjustment->json('data.status'));
        $this->assertSame($before + 5, (int) Product::findOrFail('PRD-1001')->stock);
        $this->postJson('/api/retail/modules/approvals/' . $operationId . '/approve')->assertOk();
        $this->assertSame($before + 3, (int) Product::findOrFail('PRD-1001')->stock);
        $this->assertDatabaseHas('retail_operations', ['id' => $operationId, 'status' => 'approved']);
    }

    public function test_rejected_adjustment_and_direct_status_edit_cannot_change_stock(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $before = (int) Product::findOrFail('PRD-1001')->stock;
        $adjustment = $this->postJson('/api/retail/modules/stock_adjustment', [
            'product_id' => 'PRD-1001', 'quantity' => -2, 'description' => 'Rejected correction',
        ])->assertCreated();
        $id = $adjustment->json('data.id');

        $this->putJson('/api/retail/modules/stock_adjustment/' . $id, ['status' => 'approved'])->assertUnprocessable();
        $this->assertSame($before, (int) Product::findOrFail('PRD-1001')->stock);
        $this->postJson('/api/retail/modules/approvals/' . $id . '/reject', ['rejection_reason' => 'Not supported'])->assertOk();
        $this->assertSame($before, (int) Product::findOrFail('PRD-1001')->stock);
    }

    public function test_batch_quarantine_and_reactivation_preserve_quantity(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $before = (int) Product::findOrFail('PRD-1001')->stock;
        $this->postJson('/api/retail/modules/stock_receiving', [
            'product_id' => 'PRD-1001', 'quantity' => 5, 'batch_number' => 'QUARANTINE-TEST',
        ])->assertCreated();
        $batch = RetailBatch::where('product_id', 'PRD-1001')->where('batch_number', 'QUARANTINE-TEST')->firstOrFail();
        $received = $before + 5;

        $this->putJson('/api/retail/modules/batches_expiry/' . $batch->id, ['status' => 'quarantined'])->assertOk();
        $this->assertSame($received - 5, (int) Product::findOrFail('PRD-1001')->stock);
        $this->assertSame(5, (int) $batch->fresh()->quantity);
        $this->assertSame('quarantined', $batch->fresh()->status);

        $this->putJson('/api/retail/modules/batches_expiry/' . $batch->id, ['status' => 'active'])->assertOk();
        $this->assertSame($received, (int) Product::findOrFail('PRD-1001')->stock);
        $this->assertSame(5, (int) $batch->fresh()->quantity);
        $this->assertSame('active', $batch->fresh()->status);
    }

    public function test_held_sale_lines_cannot_reference_another_branch(): void
    {
        $otherBranchProduct = Product::create([
            'id' => 'PRD-LEKKI-HOLD', 'business' => 'Demo Enterprise Ltd', 'branch' => 'Lekki Phase 1',
            'name' => 'Lekki Only Product', 'sku' => 'LEKKI-HOLD-1', 'price' => 100, 'cost' => 50, 'stock' => 2,
        ]);
        $this->loginAs('branch.manager@demo.manabibo.com');

        $this->postJson('/api/retail/modules/pos_holds', [
            'title' => 'Cross-branch held sale',
            'items' => [['product_id' => $otherBranchProduct->id, 'qty' => 1]],
        ])->assertUnprocessable();
        $this->assertDatabaseMissing('retail_operations', ['title' => 'Cross-branch held sale']);
    }

    public function test_pending_request_relationship_edits_stay_in_branch(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $product = $this->postJson('/api/retail/modules/products', [
            'name' => 'Replacement Product', 'price' => 250, 'stock' => 0,
        ])->assertCreated()->json('data.id');
        $request = $this->postJson('/api/retail/modules/purchase_requests', [
            'supplier_id' => 'SUP-01', 'product_id' => 'PRD-1001', 'quantity' => 1, 'amount' => 100,
        ])->assertCreated()->json('data.id');

        $updated = $this->putJson('/api/retail/modules/purchase_requests/' . $request, [
            'product_id' => $product, 'supplier_id' => 'SUP-02',
        ])->assertOk();
        $this->assertSame($product, $updated->json('data.product_id'));
        $this->assertSame('SUP-02', $updated->json('data.supplier_id'));
        $this->assertSame('Replacement Product', $updated->json('data.details.product_name'));
        $this->postJson('/api/retail/modules/approvals/' . $request . '/approve')->assertOk();
        $this->postJson('/api/retail/modules/goods_received', [
            'purchase_request_id' => $request, 'product_id' => $product, 'supplier_id' => 'SUP-02',
            'quantity' => 1, 'batch_number' => 'REPLACEMENT-BATCH',
        ])->assertCreated();
        $this->assertSame(1, (int) Product::findOrFail($product)->stock);
    }

    public function test_sales_report_does_not_total_partial_costs(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $known = Sale::create([
            'id' => 'TXN-COST-KNOWN', 'business' => 'Demo Enterprise Ltd', 'branch' => 'Ikeja Central',
            'customer' => 'Cost Test', 'payment_method' => 'Cash', 'subtotal' => 100, 'tax' => 7.5,
            'total' => 107.5, 'status' => 'confirmed', 'type' => 'Sale', 'cashier' => 'Test Cashier',
        ]);
        $known->items()->create([
            'product_id' => 'PRD-1001', 'name' => 'Costed item', 'qty' => 1, 'price' => 100, 'unit_cost' => 40,
        ]);
        $unknown = Sale::create([
            'id' => 'TXN-COST-UNKNOWN', 'business' => 'Demo Enterprise Ltd', 'branch' => 'Ikeja Central',
            'customer' => 'Missing Cost Test', 'payment_method' => 'Cash', 'subtotal' => 200, 'tax' => 15,
            'total' => 215, 'status' => 'confirmed', 'type' => 'Sale', 'cashier' => 'Test Cashier',
        ]);
        $unknown->items()->create([
            'product_id' => 'PRD-1002', 'name' => 'Uncosted item', 'qty' => 1, 'price' => 200, 'unit_cost' => null,
        ]);

        $response = $this->getJson('/api/retail/reports/sales?from=2026-12-01&to=2026-12-31')->assertOk();
        $this->assertNull($response->json('summary.gross_profit'));
        $rows = collect($response->json('data'))->keyBy('id');
        $this->assertEqualsWithDelta(60, (float) $rows['TXN-COST-KNOWN']['gross_profit'], 0.01);
        $this->assertNull($rows['TXN-COST-UNKNOWN']['gross_profit']);
    }

    public function test_marking_one_notification_preserves_other_unread_count(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        foreach (['A', 'B'] as $suffix) {
            RetailNotification::create([
                'id' => 'NTF-TEST-' . $suffix, 'business' => 'Demo Enterprise Ltd', 'branch' => 'Ikeja Central',
                'dedupe_key' => 'test:' . $suffix, 'type' => 'test', 'severity' => 'info',
                'title' => 'Test notification ' . $suffix, 'message' => 'Test message',
            ]);
        }

        $this->postJson('/api/retail/notifications/read', ['id' => 'NTF-TEST-A'])->assertOk()
            ->assertJsonPath('data.unread', 1);
        $this->assertNull(RetailNotification::findOrFail('NTF-TEST-B')->read_at);
    }

    public function test_webhook_does_not_confirm_an_ambiguous_payment_reference(): void
    {
        config(['manab.providerSecrets.paystack' => 'retail-webhook-secret']);
        foreach ([['PAY-DUP-A', 'Tenant A', 'Branch A'], ['PAY-DUP-B', 'Tenant B', 'Branch B']] as [$id, $business, $branch]) {
            Payment::create([
                'id' => $id, 'business' => $business, 'branch' => $branch, 'date' => now()->toDateString(),
                'provider' => 'Paystack', 'method' => 'Card', 'ref' => 'SHARED-WEBHOOK-REF',
                'amount' => 100, 'status' => 'pending',
            ]);
        }
        $raw = json_encode(['event' => 'charge.success', 'data' => ['reference' => 'SHARED-WEBHOOK-REF', 'amount' => 10000]]);
        $this->call('POST', '/api/payments/webhook/paystack', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYSTACK_SIGNATURE' => hash_hmac('sha512', $raw, 'retail-webhook-secret'),
        ], $raw)->assertStatus(422);
        $this->assertSame('pending', Payment::findOrFail('PAY-DUP-A')->status);
        $this->assertSame('pending', Payment::findOrFail('PAY-DUP-B')->status);
    }

    public function test_webhook_rejects_payment_from_another_branch_sale(): void
    {
        config(['manab.providerSecrets.paystack' => 'retail-webhook-secret']);
        Sale::create([
            'id' => 'TXN-WEBHOOK-SCOPE', 'business' => 'Demo Enterprise Ltd', 'branch' => 'Ikeja Central',
            'customer' => 'Scope Test', 'payment_method' => 'Card', 'subtotal' => 100, 'tax' => 7.5,
            'total' => 107.5, 'status' => 'confirmed', 'type' => 'Sale',
        ]);
        Payment::create([
            'id' => 'PAY-WRONG-SCOPE', 'business' => 'Other Tenant', 'branch' => 'Lekki Phase 1',
            'date' => now()->toDateString(), 'provider' => 'Paystack', 'method' => 'Card',
            'ref' => 'TXN-WEBHOOK-SCOPE', 'amount' => 107.5, 'status' => 'pending',
        ]);
        $raw = json_encode(['event' => 'charge.success', 'data' => ['reference' => 'TXN-WEBHOOK-SCOPE', 'amount' => 10750]]);
        $this->call('POST', '/api/payments/webhook/paystack', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYSTACK_SIGNATURE' => hash_hmac('sha512', $raw, 'retail-webhook-secret'),
        ], $raw)->assertStatus(422);
        $this->assertSame('pending', Payment::findOrFail('PAY-WRONG-SCOPE')->status);
    }

    public function test_every_backend_command_centre_register_is_available(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $modules = [
            'sales_transactions', 'products', 'categories_brands', 'pricing_promotions',
            'inventory_control', 'stock_receiving', 'stock_adjustment', 'stock_transfer',
            'stocktake', 'warehouse_shelves', 'batches_expiry', 'reorder', 'staff', 'shifts',
            'tills', 'payments', 'payment_reconciliation', 'customers', 'loyalty',
            'purchase_requests', 'suppliers', 'goods_received', 'returns_refunds', 'expenses',
            'approvals', 'loss_prevention', 'daily_closing', 'pos_holds',
        ];
        foreach ($modules as $module) {
            $this->getJson('/api/retail/modules/' . $module)->assertOk();
        }
        foreach (['sales', 'inventory', 'cashiers', 'customers', 'suppliers'] as $report) {
            $this->getJson('/api/retail/reports/' . $report)->assertOk();
        }
        $this->getJson('/api/retail/notifications')->assertOk();
    }

    public function test_expense_approval_reconciliation_reports_and_settings_use_backend_records(): void
    {
        $this->loginAs('branch.manager@demo.manabibo.com');
        $expense = $this->postJson('/api/retail/modules/expenses', [
            'title' => 'Test petty cash', 'amount' => 500, 'expense_category' => 'Supplies',
            'occurred_on' => now()->toDateString(),
        ])->assertCreated();
        $this->assertSame('pending', $expense->json('data.status'));
        $this->postJson('/api/retail/modules/approvals/' . $expense->json('data.id') . '/approve')->assertOk();
        $this->putJson('/api/retail/settings', [
            'sales_target' => 1000, 'expiry_days' => 45, 'currency' => 'USD',
            'timezone' => 'Africa/Accra', 'variance_threshold' => 250, 'receipt_footer' => 'Keep this footer',
        ])->assertOk()->assertJsonPath('data.sales_target', 1000);
        $this->putJson('/api/retail/settings', ['sales_target' => 2000])->assertOk()
            ->assertJsonPath('data.sales_target', 2000)
            ->assertJsonPath('data.expiry_days', 45)
            ->assertJsonPath('data.currency', 'USD')
            ->assertJsonPath('data.timezone', 'Africa/Accra')
            ->assertJsonPath('data.variance_threshold', 250)
            ->assertJsonPath('data.receipt_footer', 'Keep this footer');
        $this->getJson('/api/retail/reports/sales?from=2026-12-01&to=2026-12-31')->assertOk()
            ->assertJsonPath('branch', 'Ikeja Central');
        $this->postJson('/api/retail/modules/payment_reconciliation/PAY-5001/reconcile')->assertOk()
            ->assertJsonPath('data.match_status', 'matched');
        $this->assertNotNull(Payment::findOrFail('PAY-5001')->reconciled_at);
    }

    public function test_additional_branch_access_requires_an_explicit_grant(): void
    {
        $target = User::create([
            'name' => 'Grant Test Manager', 'email' => 'grant.manager@demo.test', 'password' => '123456',
            'role' => 'branch_manager', 'branch' => 'Lekki Phase 1', 'industry' => 'supermarket',
            'business' => 'Demo Enterprise Ltd',
        ]);
        $this->loginAs('owner@demo.manabibo.com');
        $this->postJson('/api/retail/branch-access', ['branch' => 'Ikeja Central', 'email' => $target->email])
            ->assertCreated();
        $this->postJson('/api/auth/logout')->assertOk();
        $this->loginAs($target->email);
        $this->getJson('/api/retail/context?branch=Ikeja%20Central')->assertOk()->assertJsonPath('data.branch', 'Ikeja Central');
        $this->getJson('/api/retail/modules/products?branch=Ikeja%20Central')->assertOk();
        $this->postJson('/api/retail/modules/products?branch=Ikeja%20Central', [
            'name' => 'Granted Branch Product', 'price' => 100, 'stock' => 0,
        ])->assertCreated()->assertJsonPath('data.branch', 'Ikeja Central');
        $this->getJson('/api/retail/modules/products?branch=Yaba%20Express')->assertForbidden();
    }
}
