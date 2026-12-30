<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\Delivery;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductionBatch;
use App\Models\Sale;
use App\Models\Supplier;
use App\Models\StockMovement;
use App\Models\Branch;
use App\Models\RetailBatch;
use App\Models\RetailOperation;
use App\Models\User;
use App\Models\Warehouse;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class DemoSeeder extends Seeder
{
    /**
     * The 18 demo accounts, including one Branch Manager per industry (docs/DEMO_ACCOUNTS.md).
     * All use the public six-digit demo password 123456 — development only.
     */
    private const ACCOUNTS = [
        ['owner', 'Chinedu Eze', 'owner@demo.manabibo.com', 'Ikeja Central', 'supermarket', 'Demo Enterprise Ltd'],
        ['director', 'Fatima Bello', 'director@demo.manabibo.com', 'Head Office', 'supermarket', 'Demo Enterprise Ltd'],
        ['branch_manager', 'Tunde Balogun', 'branch.manager@demo.manabibo.com', 'Ikeja Central', 'supermarket', 'Demo Enterprise Ltd'],
        ['cashier', 'Funke Ade', 'cashier@demo.manabibo.com', 'Ikeja Central', 'supermarket', 'Demo Enterprise Ltd'],
        ['accountant', 'Ngozi Eze', 'accountant@demo.manabibo.com', 'Head Office', 'supermarket', 'Demo Enterprise Ltd'],
        ['inventory_controller', 'Halima Sule', 'inventory@demo.manabibo.com', 'Main Warehouse', 'supermarket', 'Demo Enterprise Ltd'],
        ['warehouse_manager', 'Emeka Obi', 'warehouse@demo.manabibo.com', 'Main Warehouse', 'supermarket', 'Demo Enterprise Ltd'],
        ['procurement_officer', 'Ibrahim Musa', 'procurement@demo.manabibo.com', 'Head Office', 'supermarket', 'Demo Enterprise Ltd'],
        ['marketer', 'Bisi Adeyemi', 'marketer@demo.manabibo.com', 'Ikeja Central', 'supermarket', 'Demo Enterprise Ltd'],
        ['production_manager', 'Segun Adebayo', 'production@demo.manabibo.com', 'Central Production Unit', 'bakery', 'Demo Enterprise Ltd'],
        ['delivery_operator', 'Maryam Yusuf', 'delivery@demo.manabibo.com', 'Logistics Hub', 'supermarket', 'Demo Enterprise Ltd'],
        ['auditor', 'Folake Bankole', 'auditor@demo.manabibo.com', 'Head Office', 'supermarket', 'Demo Enterprise Ltd'],
        ['super_admin', 'Manab Platform Admin', 'superadmin@demo.manabibo.com', 'Manab Technologies (Platform)', 'supermarket', 'Manab Technologies'],
        ['branch_manager', 'Amina Bakare', 'bakery.manager@demo.manabibo.com', 'Bakery Central', 'bakery', 'Golden Crust Bakery Ltd'],
        ['branch_manager', 'Chidi Okafor', 'wholesale.manager@demo.manabibo.com', 'Distribution Hub', 'wholesale', 'Wholesale & Distribution Ltd'],
        ['branch_manager', 'Zainab Bello', 'boutique.manager@demo.manabibo.com', 'Boutique Flagship', 'boutique', 'Boutique & Fashion Ltd'],
        ['branch_manager', 'Femi Adeyemi', 'factory.manager@demo.manabibo.com', 'Factory Floor', 'factory', 'Factory & Manufacturing Ltd'],
        ['branch_manager', 'Aisha Musa', 'pharmacy.manager@demo.manabibo.com', 'Pharmacy Central', 'pharmacy', 'Pharmacy & Chemist Ltd'],
    ];

    public function run(): void
    {
        foreach (self::ACCOUNTS as [$role, $name, $email, $branch, $industry, $business]) {
            $user = User::updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => '123456',
                    'role' => $role,
                    'branch' => $branch,
                    'industry' => $industry,
                    'business' => $business,
                ]
            );
            Branch::updateOrCreate(
                ['user_id' => $user->id, 'name' => $branch],
                ['status' => 'active']
            );
        }

        $demo = json_decode(file_get_contents(database_path('seeders/data/demo.json')), true);

        // The seed catalogue belongs to the demonstration Ikeja branch. These
        // are development fixtures, not new production figures; every value is
        // still returned by the Laravel API just like a real branch record.
        foreach ($demo['products'] as $p) {
            Product::updateOrCreate(['id' => $p['id']], array_merge($p, [
                'business' => 'Demo Enterprise Ltd',
                'branch' => 'Ikeja Central',
            ]));
        }

        foreach ($demo['warehouses'] as $w) {
            Warehouse::firstOrCreate(['name' => $w['name']], [
                'business' => 'Demo Enterprise Ltd',
                'branch' => $w['branch'],
                'type' => $w['type'],
                'bins' => $w['bins'],
                'status' => $w['status'],
            ]);
        }

        foreach ($demo['customers'] as $c) {
            Customer::updateOrCreate(['id' => $c['id']], array_merge($c, [
                'business' => 'Demo Enterprise Ltd',
                'branch' => 'Ikeja Central',
            ]));
        }

        foreach ($demo['suppliers'] as $s) {
            Supplier::updateOrCreate(['id' => $s['id']], array_merge($s, [
                'business' => 'Demo Enterprise Ltd',
                'branch' => 'Ikeja Central',
            ]));
        }

        foreach ($demo['payments'] as $pay) {
            Payment::updateOrCreate(['id' => $pay['id']], [
                'business' => 'Demo Enterprise Ltd',
                'branch' => $pay['branch'] ?? null,
                'date' => substr((string) $pay['date'], 0, 10),
                'provider' => $pay['provider'],
                'method' => $pay['method'],
                'ref' => $pay['ref'],
                'amount' => $pay['amount'],
                'status' => $pay['status'],
            ]);
        }

        foreach (config('manab.batches', []) as $batch) {
            ProductionBatch::updateOrCreate(['id' => $batch['id']], $batch);
        }

        foreach (config('manab.deliveries', []) as $delivery) {
            Delivery::updateOrCreate(['id' => $delivery['id']], $delivery);
        }

        $seedMovements = [
            ['PRD-1003', -12, 'POS sale TXN-8839'],
            ['PRD-1001', 48, 'Supplier delivery - Delta Foods Ltd'],
            ['PRD-1005', -5, 'POS sale TXN-8837'],
            ['PRD-1002', 20, 'Stock count correction'],
        ];
        foreach ($seedMovements as [$productId, $delta, $reason]) {
            $product = Product::whereKey($productId)->first();
            if ($product) {
                StockMovement::firstOrCreate(
                    ['product_id' => $productId, 'reason' => $reason, 'delta' => $delta],
                    [
                        'business' => 'Demo Enterprise Ltd',
                        'branch' => $product->branch,
                        'balance_after' => (int) $product->stock,
                    ]
                );
            }
        }

        foreach ($demo['transactions'] as $t) {
            $amount = (float) $t['amount'];
            $subtotal = round($amount / 1.075, 2);
            $sale = Sale::updateOrCreate(['id' => $t['id']], [
                'local_id' => null,
                'business' => 'Demo Enterprise Ltd',
                'customer' => $t['customer'],
                'branch' => $t['branch'],
                'payment_method' => $t['payment'] ?? 'Cash',
                'subtotal' => $subtotal,
                'tax' => round($amount - $subtotal, 2),
                'total' => $amount,
                'status' => ($t['status'] ?? 'confirmed') === 'paid' ? 'confirmed' : $t['status'],
                'type' => $t['type'] ?? 'Sale',
                'cashier' => $t['cashier'] ?? null,
            ]);
            $sale->forceFill(['created_at' => Carbon::parse($t['date'])])->save();
        }

        // Derive the retail registers from the existing demonstration catalogue
        // rather than inventing a second set of operational figures.
        $seedProducts = Product::where('business', 'Demo Enterprise Ltd')
            ->where('branch', 'Ikeja Central')->get();
        foreach (['category', 'brand'] as $field) {
            foreach ($seedProducts->pluck($field)->filter()->unique() as $value) {
                $suffix = substr(md5($field . '|' . $value), 0, 10);
                RetailOperation::updateOrCreate(['id' => 'RO-' . strtoupper($field) . '-' . $suffix], [
                    'business' => 'Demo Enterprise Ltd', 'branch' => 'Ikeja Central',
                    'module' => 'categories_brands', 'kind' => $field,
                    'reference' => strtoupper($field) . '-' . $suffix,
                    'title' => (string) $value, 'status' => 'active',
                    'details' => ['description' => 'Derived from the branch catalogue'],
                    'requires_approval' => false,
                ]);
            }
        }

        foreach (config('manab.employees', []) as $employee) {
            if (($employee['branch'] ?? null) !== 'Ikeja Central') {
                continue;
            }
            $suffix = substr(md5((string) $employee['name']), 0, 10);
            RetailOperation::updateOrCreate(['id' => 'RO-STAFF-' . $suffix], [
                'business' => 'Demo Enterprise Ltd', 'branch' => 'Ikeja Central',
                'module' => 'staff', 'kind' => 'staff',
                'reference' => 'STAFF-' . $suffix, 'title' => $employee['name'],
                'status' => $employee['status'] ?? 'active',
                'details' => [
                    'role' => $employee['role'] ?? 'Staff',
                    'email' => $employee['email'] ?? null,
                    'phone' => $employee['phone'] ?? null,
                ],
                'requires_approval' => false,
            ]);
        }

        foreach (Warehouse::where('business', 'Demo Enterprise Ltd')->get() as $warehouse) {
            RetailOperation::updateOrCreate(['id' => 'RO-WAREHOUSE-' . $warehouse->id], [
                'business' => 'Demo Enterprise Ltd', 'branch' => $warehouse->branch,
                'module' => 'warehouse_shelves', 'kind' => 'warehouse',
                'reference' => 'WAREHOUSE-' . $warehouse->id, 'title' => $warehouse->name,
                'status' => $warehouse->status,
                'details' => ['type' => $warehouse->type, 'bins' => $warehouse->bins],
                'requires_approval' => false,
            ]);
        }

        foreach ($seedProducts as $product) {
            if (! $product->batch) {
                continue;
            }
            $suffix = substr(md5($product->id . '|' . $product->batch), 0, 12);
            RetailBatch::updateOrCreate(['id' => 'RB-' . $suffix], [
                'business' => 'Demo Enterprise Ltd', 'branch' => 'Ikeja Central',
                'product_id' => $product->id, 'batch_number' => $product->batch,
                'expiry_date' => $product->expiry, 'quantity' => $product->stock,
                'status' => $product->stock > 0 ? 'active' : 'depleted',
            ]);
        }
    }
}
