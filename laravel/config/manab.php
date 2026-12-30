<?php

// MANAB-IBO Phase 2/3 configuration — generated from the reference backend
// seed data (server/data.js). Payment providers stay disabled until
// credentials and webhook verification are configured server-side.

return [
    'vatRate' => 0.075,

    // Webhook secrets (env-only). A provider's status flips to enabled only
    // when its secret is set here AND PaymentWebhookController has a spec.
    'providerSecrets' => [
        'paystack' => env('PAYSTACK_SECRET_KEY'),
        'flutterwave' => env('FLUTTERWAVE_SECRET_HASH'),
        'moniepoint' => env('MONIEPOINT_SECRET_KEY'),
        'ercaspay' => env('ERCASPAY_SECRET_KEY'),
        'erranpay' => env('ERRANPAY_SECRET_KEY'),
    ],
    'moniepointSignatureHeader' => env('MONIEPOINT_SIGNATURE_HEADER', 'x-moniepoint-signature'),
    'providers' => [
        [
            'id' => 'moniepoint',
            'label' => 'Moniepoint',
            'enabled' => false,
            'note' => 'Awaiting backend configuration',
        ],
        [
            'id' => 'paystack',
            'label' => 'Paystack',
            'enabled' => false,
            'note' => 'Awaiting backend configuration',
        ],
        [
            'id' => 'flutterwave',
            'label' => 'Flutterwave',
            'enabled' => false,
            'note' => 'Awaiting backend configuration',
        ],
        [
            'id' => 'ercaspay',
            'label' => 'ERCAS / ErcasPay',
            'enabled' => false,
            'note' => 'Awaiting backend configuration',
        ],
        [
            'id' => 'erranpay',
            'label' => 'ErranPay',
            'enabled' => false,
            'note' => 'Subject to confirmed provider integration',
        ],
    ],
    'salesTrend' => [
        'labels' => [
            'Mon',
            'Tue',
            'Wed',
            'Thu',
            'Fri',
            'Sat',
            'Sun',
        ],
        'values' => [
            412000,
            468500,
            395200,
            521800,
            604300,
            742900,
            558600,
        ],
    ],
    'branchPerformance' => [
        [
            'name' => 'Ikeja Central',
            'sales' => 2145600,
            'transactions' => 412,
            'target' => 92,
        ],
        [
            'name' => 'Lekki Phase 1',
            'sales' => 1682400,
            'transactions' => 318,
            'target' => 84,
        ],
        [
            'name' => 'Yaba Express',
            'sales' => 942700,
            'transactions' => 205,
            'target' => 67,
        ],
    ],
    'dashboardVariants' => [
        'owner' => 'owner',
        'director' => 'director',
        'branch_manager' => 'branch_manager',
        'cashier' => 'cashier',
        'accountant' => 'accountant',
        'inventory_controller' => 'inventory',
        'warehouse_manager' => 'warehouse',
        'procurement_officer' => 'procurement',
        'marketer' => 'marketer',
        'production_manager' => 'production',
        'delivery_operator' => 'logistics',
        'auditor' => 'auditor',
        'super_admin' => 'super_admin',
    ],
    'reportTypes' => [
        'sales',
        'inventory',
        'profitLoss',
        'expenses',
        'cashflow',
        'customers',
        'suppliers',
        'employees',
        'commissions',
        'production',
        'branches',
    ],

    // Business-module seed records (Phase 6 endpoints; mirror the
    // frontend demo fixtures and the Node reference seeds).
    'employees' => [
        ['name' => 'Funke Ade', 'role' => 'Cashier', 'branch' => 'Ikeja Central', 'status' => 'active'],
        ['name' => 'Emeka Obi', 'role' => 'Cashier', 'branch' => 'Ikeja Central', 'status' => 'active'],
        ['name' => 'Halima Sule', 'role' => 'Stock Clerk', 'branch' => 'Ikeja Central', 'status' => 'active'],
        ['name' => 'Tunde Balogun', 'role' => 'Branch Manager', 'branch' => 'Lekki Phase 1', 'status' => 'active'],
        ['name' => 'Ngozi Eze', 'role' => 'Accountant', 'branch' => 'Head Office', 'status' => 'active'],
    ],
    'marketers' => [
        ['name' => 'Adaeze Okafor', 'target' => 500000, 'achieved' => 412000, 'commission' => 20600, 'progress' => 82],
        ['name' => 'Bisi Adeyemi', 'target' => 400000, 'achieved' => 398000, 'commission' => 19900, 'progress' => 100],
        ['name' => 'Chidi Nwosu', 'target' => 300000, 'achieved' => 154000, 'commission' => 7700, 'progress' => 51],
    ],
    'batches' => [
        ['id' => 'BK-1230', 'product' => 'Artisan Sourdough Loaf', 'planned' => 120, 'produced' => 96, 'status' => 'processing'],
        ['id' => 'BK-1229', 'product' => 'Margarine Baking Block 500g', 'planned' => 400, 'produced' => 400, 'status' => 'completed'],
        ['id' => 'BK-1228', 'product' => 'All-Purpose Flour 10kg (pack)', 'planned' => 200, 'produced' => 150, 'status' => 'processing'],
    ],
    'deliveries' => [
        ['id' => 'WB-2041', 'customer' => 'Bisi Adeyemi', 'route' => 'Ikeja → Lekki', 'operator' => 'Segun Adebayo', 'status' => 'processing'],
        ['id' => 'WB-2040', 'customer' => 'Ibrahim Musa', 'route' => 'Ikeja → Yaba', 'operator' => 'Maryam Yusuf', 'status' => 'completed'],
        ['id' => 'WB-2039', 'customer' => 'Folake Bankole', 'route' => 'Lekki → Ajah', 'operator' => 'Segun Adebayo', 'status' => 'pending'],
    ],
];
