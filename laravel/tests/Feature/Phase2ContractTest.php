<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Password;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Mirrors the reference-backend integration suite (see
 * docs/PHASE_2_BACKEND_INTEGRATION.md): same contract, same expectations.
 * CSRF middleware is bypassed automatically when running unit tests.
 */
class Phase2ContractTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoSeeder::class);
    }

    private function loginAs(string $email, string $password = '123456'): void
    {
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => $password])
            ->assertOk();
    }

    public function test_health_and_csrf_token(): void
    {
        $this->getJson('/api/health')->assertOk()->assertJsonPath('data.status', 'ok');
        $this->getJson('/api/csrf-token')->assertOk()->assertJsonStructure(['data' => ['csrfToken']]);
    }

    public function test_guest_cannot_list_products(): void
    {
        $this->getJson('/api/products')->assertUnauthorized();
    }

    public function test_login_wrong_password_then_me(): void
    {
        $this->postJson('/api/auth/login', ['email' => 'owner@demo.manabibo.com', 'password' => 'nope-nope'])
            ->assertUnauthorized();

        $this->postJson('/api/auth/login', ['email' => 'owner@demo.manabibo.com', 'password' => '123456'])
            ->assertOk()
            ->assertJsonPath('data.role', 'owner');

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'owner@demo.manabibo.com');
    }

    public function test_product_crud_and_inventory_adjust(): void
    {
        $this->loginAs('owner@demo.manabibo.com');

        $this->getJson('/api/products')->assertOk()->assertJsonCount(12, 'data');

        $created = $this->postJson('/api/products', [
            'name' => 'Phase2 Test Widget', 'sku' => 'TEST-001', 'category' => 'Pantry',
            'brand' => 'TestBrand', 'unit' => 'Piece', 'cost' => 100, 'price' => 250,
            'stock' => 40, 'reorder' => 5, 'supplier' => 'Test Supplier',
        ])->assertCreated();

        $id = $created->json('data.id');
        $this->assertNotEmpty($id);

        $this->putJson('/api/products/' . $id, ['price' => 300])
            ->assertOk()
            ->assertJsonPath('data.price', 300);

        $this->postJson('/api/inventory/adjust', ['id' => $id, 'delta' => -8, 'reason' => 'Stock count correction'])
            ->assertOk()
            ->assertJsonPath('data.stock', 32);

        $this->deleteJson('/api/products/' . $id)
            ->assertOk()
            ->assertJsonPath('data.deleted', true);
    }

    public function test_pos_sale_is_confirmed_with_server_prices_and_stock_decrement(): void
    {
        $this->loginAs('cashier@demo.manabibo.com');

        $product = Product::firstOrFail();
        $stockBefore = $product->stock;

        $response = $this->postJson('/api/pos/sales', [
            'items' => [['id' => $product->id, 'qty' => 2, 'price' => 1]],
            'customer' => 'Phase2 Tester', 'paymentMethod' => 'Cash', 'branch' => 'Ikeja Central',
        ])->assertCreated()
            ->assertJsonPath('data.confirmedByServer', true);

        $expectedTotal = round(((float) $product->price) * 2 * 1.075, 2);
        $this->assertEqualsWithDelta($expectedTotal, (float) $response->json('data.total'), 0.01);
        $this->assertSame($stockBefore - 2, (int) $product->fresh()->stock);
    }

    public function test_pos_oversell_is_rejected(): void
    {
        $this->loginAs('cashier@demo.manabibo.com');
        $product = Product::firstOrFail();

        $this->postJson('/api/pos/sales', [
            'items' => [['id' => $product->id, 'qty' => 999999]],
            'customer' => 'X', 'paymentMethod' => 'Cash', 'branch' => 'Ikeja Central',
        ])->assertUnprocessable();
    }

    public function test_payment_webhook_rejects_when_provider_not_configured(): void
    {
        $this->post('/api/payments/webhook/paystack', [], ['x-paystack-signature' => 'x'])
            ->assertStatus(503);
    }

    public function test_paystack_webhook_confirms_payment_with_valid_signature(): void
    {
        config(['manab.providerSecrets.paystack' => 'pk_test_secret']);
        $this->loginAs('cashier@demo.manabibo.com');

        $product = Product::firstOrFail();
        $sale = $this->postJson('/api/pos/sales', [
            'items' => [['id' => $product->id, 'qty' => 1]],
            'customer' => 'Webhook Tester', 'paymentMethod' => 'Card', 'branch' => 'Ikeja Central',
        ])->assertCreated();

        $ref = $sale->json('data.id');
        $raw = json_encode(['event' => 'charge.success', 'data' => [
            'reference' => $ref,
            'amount' => (int) round(((float) $sale->json('data.total')) * 100),
        ]]);
        $signature = hash_hmac('sha512', $raw, 'pk_test_secret');

        $this->call('POST', '/api/payments/webhook/paystack', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYSTACK_SIGNATURE' => $signature,
        ], $raw)->assertOk()->assertJsonPath('status', 'confirmed');

        $this->assertDatabaseHas('payments', ['ref' => $ref, 'status' => 'confirmed']);
    }

    public function test_payment_providers_stay_disabled(): void
    {
        $this->loginAs('accountant@demo.manabibo.com');

        $this->getJson('/api/payments/transactions')
            ->assertOk()
            ->assertJsonPath('providers.0.enabled', false);
    }

    public function test_collection_payloads_include_branch_and_payment_method(): void
    {
        $this->loginAs('cashier@demo.manabibo.com');

        $transactions = collect($this->getJson('/api/dashboard/branch_manager')
            ->assertOk()
            ->json('data.transactions'))->keyBy('ref');
        $this->assertSame('Card', $transactions['TXN-8841']['payment']);
        $this->assertSame('Ikeja Central', $transactions['TXN-8841']['branch']);

        $payments = collect($this->getJson('/api/payments/transactions')
            ->assertOk()
            ->json('data'))->keyBy('id');
        $this->assertSame('Ikeja Central', $payments['PAY-5001']['branch']);
        $this->assertSame('Lekki Phase 1', $payments['PAY-5004']['branch']);

        $sale = $this->postJson('/api/pos/sales', [
            'items' => [['id' => 'PRD-1001', 'qty' => 1]],
            'paymentMethod' => 'Card', 'branch' => 'Ikeja Central',
        ])->assertCreated();
        $reference = $sale->json('data.id');

        $transactions = collect($this->getJson('/api/dashboard/branch_manager')->json('data.transactions'))->keyBy('ref');
        $payments = collect($this->getJson('/api/payments/transactions')->json('data'))->keyBy('ref');
        $this->assertSame('Card', $transactions[$reference]['payment']);
        $this->assertSame('Ikeja Central', $payments[$reference]['branch']);
    }

    public function test_payment_providers_require_webhook_verification_spec(): void
    {
        $this->loginAs('accountant@demo.manabibo.com');
        config([
            'manab.providerSecrets.paystack' => 'pk_test_secret',
            'manab.providerSecrets.ercaspay' => 'ercas_test_secret',
            'manab.providerSecrets.erranpay' => 'erran_test_secret',
        ]);

        $response = $this->getJson('/api/payments/providers')->assertOk();
        $providers = collect($response->json('data'))->keyBy('id');

        $this->assertTrue($providers->get('paystack')['enabled']);
        $this->assertFalse($providers->get('ercaspay')['enabled']);
        $this->assertFalse($providers->get('erranpay')['enabled']);
        $this->postJson('/api/payments/webhook/erranpay', [])->assertStatus(503);
    }

    public function test_dashboard_variant_for_role(): void
    {
        $this->loginAs('cashier@demo.manabibo.com');

        $this->getJson('/api/dashboard/cashier')
            ->assertOk()
            ->assertJsonPath('data.variant', 'cashier');
    }

    public function test_report_generation_and_csv_download(): void
    {
        $this->loginAs('owner@demo.manabibo.com');

        $generated = $this->postJson('/api/reports/generate', ['type' => 'sales', 'format' => 'csv'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'ready');

        $download = $this->get('/api/reports/' . $generated->json('data.id') . '/download')->assertOk();
        $this->assertStringContainsString('text/csv', (string) $download->headers->get('Content-Type'));
        $this->assertStringContainsString('Reference,Date,Customer', $download->getContent());
    }

    public function test_register_reset_and_login(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Phase Two Tester', 'email' => 'phase2@test.local',
            'password' => 'testpass123', 'industry' => 'pharmacy', 'business' => 'Phase2 Pharmacy',
        ])->assertCreated()->assertJsonPath('data.role', 'owner');

        $this->postJson('/api/auth/forgot-password', ['email' => 'phase2@test.local'])
            ->assertOk();

        // Token-based reset (Phase 4): broker-issued single-use token.
        $token = Password::broker()->createToken(User::where('email', 'phase2@test.local')->firstOrFail());
        $this->postJson('/api/auth/reset-password', ['email' => 'phase2@test.local', 'token' => $token, 'password' => 'newpass456'])
            ->assertOk();

        $this->postJson('/api/auth/login', ['email' => 'phase2@test.local', 'password' => 'newpass456'])
            ->assertOk()
            ->assertJsonPath('data.industry', 'pharmacy');
    }

    public function test_password_reset_requires_valid_broker_token(): void
    {
        Password::broker()->createToken(User::where('email', 'cashier@demo.manabibo.com')->firstOrFail());

        $this->postJson('/api/auth/reset-password', ['email' => 'cashier@demo.manabibo.com', 'password' => 'newpass456'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('token');

        $this->postJson('/api/auth/reset-password', ['email' => 'cashier@demo.manabibo.com', 'token' => 'invalid-token', 'password' => 'newpass456'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('token');
    }

    public function test_onboarding_persists_workspace_records(): void
    {
        $this->loginAs('owner@demo.manabibo.com');

        $this->postJson('/api/onboarding/complete', [
            'business' => 'Workspace Biz Ltd', 'industry' => 'bakery',
            'branches' => [['name' => 'Ikeja Central'], ['name' => 'Lekki Phase 1']],
            'warehouses' => [['name' => 'Cold Store']],
            'teamSize' => '6-20', 'plan' => 'Growth',
            'staff' => [['name' => 'Adaeze Okafor', 'role' => 'Cashier']],
        ])->assertOk()
            ->assertJsonPath('data.business', 'Workspace Biz Ltd')
            ->assertJsonPath('workspace.teamSize', '6-20')
            ->assertJsonCount(2, 'workspace.branches')
            ->assertJsonCount(1, 'workspace.staff');

        $this->getJson('/api/workspace')
            ->assertOk()
            ->assertJsonPath('data.plan', 'Growth')
            ->assertJsonCount(2, 'data.branches');
    }

    public function test_rbac_denies_cashier_product_writes(): void
    {
        $this->loginAs('cashier@demo.manabibo.com');

        $this->postJson('/api/products', ['name' => 'Nope', 'sku' => 'NOPE-1', 'price' => 10, 'stock' => 1])
            ->assertForbidden();
        $this->deleteJson('/api/products/PRD-1001')->assertForbidden();
    }

    public function test_rbac_denies_auditor_pos_sale(): void
    {
        $this->loginAs('auditor@demo.manabibo.com');
        $product = Product::firstOrFail();

        $this->postJson('/api/pos/sales', [
            'items' => [['id' => $product->id, 'qty' => 1]],
            'customer' => 'X', 'paymentMethod' => 'Cash', 'branch' => 'Ikeja Central',
        ])->assertForbidden();
    }

    public function test_customer_create_update_and_rbac(): void
    {
        $this->loginAs('marketer@demo.manabibo.com');
        $this->postJson('/api/customers', ['name' => 'Nope'])->assertForbidden();

        $this->loginAs('owner@demo.manabibo.com');
        $created = $this->postJson('/api/customers', ['name' => 'Phase6 Customer', 'phone' => '+234 801', 'group' => 'Wholesale'])
            ->assertCreated();

        $this->putJson('/api/customers/' . $created->json('data.id'), ['group' => 'Retail VIP'])
            ->assertOk()
            ->assertJsonPath('data.group', 'Retail VIP');
    }

    public function test_module_endpoints_seed_and_create(): void
    {
        $this->loginAs('owner@demo.manabibo.com');

        $this->getJson('/api/employees')->assertOk()->assertJsonPath('data.0.name', 'Funke Ade');
        $this->postJson('/api/employees', ['name' => 'Phase6 Hire', 'role' => 'Packer'])->assertCreated();
        $this->getJson('/api/marketing/marketers')->assertOk()->assertJsonCount(3, 'data');
        $this->getJson('/api/manufacturing/batches')->assertOk()->assertJsonCount(3, 'data');
        $this->getJson('/api/logistics/deliveries')->assertOk()->assertJsonCount(3, 'data');

        $this->loginAs('production@demo.manabibo.com');
        $this->postJson('/api/manufacturing/batches', ['product' => 'Phase6 Loaf', 'planned' => 50])->assertCreated();
    }

    public function test_workspace_branch_and_warehouse_management(): void
    {
        $this->loginAs('cashier@demo.manabibo.com');
        $this->postJson('/api/workspace/branches', ['name' => 'Nope Branch'])->assertForbidden();

        $this->loginAs('owner@demo.manabibo.com');
        $this->postJson('/api/workspace/branches', ['name' => 'Phase7 Branch', 'address' => '12 Adeola Odeku St'])
            ->assertCreated()
            ->assertJsonFragment(['name' => 'Phase7 Branch']);

        $this->postJson('/api/workspace/warehouses', ['name' => 'Phase7 Warehouse'])
            ->assertCreated()
            ->assertJsonFragment(['name' => 'Phase7 Warehouse']);

        $this->deleteJson('/api/workspace/branches/' . rawurlencode('Phase7 Branch'))
            ->assertOk()
            ->assertJsonMissing(['name' => 'Phase7 Branch']);
    }

    public function test_stock_movements_recorded_on_adjust_and_pos(): void
    {
        $this->loginAs('owner@demo.manabibo.com');
        $product = Product::firstOrFail();
        $stockBefore = (int) $product->stock;

        $this->postJson('/api/inventory/adjust', ['id' => $product->id, 'delta' => 3, 'reason' => 'Phase7 count'])
            ->assertOk();
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $product->id, 'delta' => 3, 'balance_after' => $stockBefore + 3,
        ]);

        $this->loginAs('cashier@demo.manabibo.com');
        $this->postJson('/api/pos/sales', [
            'items' => [['id' => $product->id, 'qty' => 2]],
            'customer' => 'Movement Tester', 'paymentMethod' => 'Cash', 'branch' => 'Ikeja Central',
        ])->assertCreated();
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $product->id, 'delta' => -2, 'balance_after' => $stockBefore + 1,
        ]);

        $this->getJson('/api/inventory/movements')
            ->assertOk()
            ->assertJsonStructure(['data' => [['id', 'productId', 'productName', 'delta', 'balanceAfter', 'reason', 'source', 'at']]]);
    }

    public function test_workspace_staff_management(): void
    {
        $this->loginAs('cashier@demo.manabibo.com');
        $this->postJson('/api/workspace/staff', ['name' => 'Nope Person'])->assertForbidden();

        $this->loginAs('owner@demo.manabibo.com');
        $this->postJson('/api/workspace/staff', ['name' => 'Phase8 Tester', 'role' => 'Cashier'])
            ->assertCreated()
            ->assertJsonFragment(['name' => 'Phase8 Tester', 'role' => 'Cashier']);

        $this->postJson('/api/workspace/staff', [])->assertUnprocessable();

        $this->deleteJson('/api/workspace/staff/' . rawurlencode('Phase8 Tester'))
            ->assertOk()
            ->assertJsonMissing(['name' => 'Phase8 Tester']);

        $this->deleteJson('/api/workspace/staff/' . rawurlencode('Phase8 Tester'))
            ->assertNotFound();
    }

    public function test_movements_pagination_meta(): void
    {
        $this->loginAs('owner@demo.manabibo.com');

        $first = $this->getJson('/api/inventory/movements?limit=2&offset=0')
            ->assertOk()
            ->assertJsonStructure(['data', 'meta' => ['total', 'limit', 'offset']])
            ->json();

        $this->assertSame(2, $first['meta']['limit']);
        $this->assertSame(0, $first['meta']['offset']);
        $this->assertGreaterThanOrEqual(4, $first['meta']['total']);
        $this->assertCount(2, $first['data']);

        $second = $this->getJson('/api/inventory/movements?limit=2&offset=2')->assertOk()->json();
        $firstIds = array_column($first['data'], 'id');
        $secondIds = array_column($second['data'], 'id');
        $this->assertEmpty(array_intersect($firstIds, $secondIds));

        $clamped = $this->getJson('/api/inventory/movements?limit=9999')->assertOk()->json();
        $this->assertSame(200, $clamped['meta']['limit']);
    }

    public function test_onboarding_completion_updates_profile(): void
    {
        $this->loginAs('owner@demo.manabibo.com');

        $this->postJson('/api/onboarding/complete', [
            'business' => 'New Biz Ltd', 'industry' => 'pharmacy', 'branches' => 'Ajah',
        ])->assertOk()->assertJsonPath('data.business', 'New Biz Ltd');

        $this->getJson('/api/auth/me')->assertOk()->assertJsonPath('data.industry', 'pharmacy');
    }
}
