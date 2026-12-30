<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\ModuleController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PaymentWebhookController;
use App\Http\Controllers\Api\PosController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\RetailDashboardController;
use App\Http\Controllers\Api\RetailOperationController;
use App\Http\Controllers\Api\RetailReportController;
use App\Http\Controllers\Api\RetailSettingsController;
use App\Http\Controllers\Api\SupplierController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MANAB-IBO API (Phase 2 contract — identical paths/shapes to the
| reference backend in ../server/server.js)
|--------------------------------------------------------------------------
*/

Route::get('/health', fn () => response()->json([
    'data' => [
        'status' => 'ok',
        'mode' => 'laravel',
        'version' => '2.0.0',
        'time' => now()->toIso8601String(),
    ],
]));

Route::get('/csrf-token', fn () => response()->json([
    'data' => ['csrfToken' => csrf_token()],
    'csrfToken' => csrf_token(),
]));

Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword']);

// Provider webhooks: signature-verified, outside session auth/CSRF.
Route::post('/payments/webhook/{provider}', PaymentWebhookController::class);

Route::middleware('auth')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::patch('/auth/me', [AuthController::class, 'updateProfile']);
    Route::post('/onboarding/complete', [AuthController::class, 'completeOnboarding']);
    Route::get('/workspace', [AuthController::class, 'workspace']);
    Route::post('/workspace/branches', [AuthController::class, 'addBranch'])->middleware('role:owner,director,branch_manager');
    Route::delete('/workspace/branches/{name}', [AuthController::class, 'removeBranch'])->middleware('role:owner,director,branch_manager');
    Route::post('/workspace/warehouses', [AuthController::class, 'addWarehouse'])->middleware('role:owner,director,branch_manager');
    Route::delete('/workspace/warehouses/{name}', [AuthController::class, 'removeWarehouse'])->middleware('role:owner,director,branch_manager');
    Route::post('/workspace/staff', [AuthController::class, 'addStaff'])->middleware('role:owner,director,branch_manager');
    Route::delete('/workspace/staff/{name}', [AuthController::class, 'removeStaff'])->middleware('role:owner,director,branch_manager');

    Route::get('/products', [ProductController::class, 'index']);
    Route::post('/products', [ProductController::class, 'store'])->middleware('role:owner,director,branch_manager,inventory_controller,warehouse_manager,procurement_officer');
    Route::get('/products/{product}', [ProductController::class, 'show']);
    Route::put('/products/{product}', [ProductController::class, 'update'])->middleware('role:owner,director,branch_manager,inventory_controller,warehouse_manager,procurement_officer');
    Route::patch('/products/{product}', [ProductController::class, 'update'])->middleware('role:owner,director,branch_manager,inventory_controller,warehouse_manager,procurement_officer');
    Route::delete('/products/{product}', [ProductController::class, 'destroy'])->middleware('role:owner,director,branch_manager,inventory_controller,warehouse_manager,procurement_officer');

    Route::get('/inventory/overview', [InventoryController::class, 'overview']);
    Route::get('/inventory/movements', [InventoryController::class, 'movements']);
    Route::post('/inventory/adjust', [InventoryController::class, 'adjust'])->middleware('role:owner,director,branch_manager,inventory_controller,warehouse_manager,procurement_officer');

    Route::get('/customers', [CustomerController::class, 'index']);
    Route::post('/customers', [CustomerController::class, 'store'])->middleware('role:owner,director,branch_manager,accountant');
    Route::put('/customers/{customer}', [CustomerController::class, 'update'])->middleware('role:owner,director,branch_manager,accountant');
    Route::delete('/customers/{customer}', [CustomerController::class, 'destroy'])->middleware('role:owner,director,branch_manager,accountant');

    Route::get('/suppliers', [SupplierController::class, 'index']);
    Route::post('/suppliers', [SupplierController::class, 'store'])->middleware('role:owner,director,branch_manager,procurement_officer,accountant');
    Route::put('/suppliers/{supplier}', [SupplierController::class, 'update'])->middleware('role:owner,director,branch_manager,procurement_officer,accountant');
    Route::delete('/suppliers/{supplier}', [SupplierController::class, 'destroy'])->middleware('role:owner,director,branch_manager,procurement_officer,accountant');

    Route::get('/payments/transactions', [PaymentController::class, 'transactions']);
    Route::get('/payments/providers', [PaymentController::class, 'providers']);

    Route::get('/dashboard/{role}', [DashboardController::class, 'show']);

    Route::post('/pos/sales', [PosController::class, 'store'])->middleware('role:owner,director,branch_manager,cashier');

    Route::post('/reports/generate', [ReportController::class, 'generate'])->middleware('role:owner,director,branch_manager,accountant,auditor,inventory_controller');
    Route::get('/reports/{report}/download', [ReportController::class, 'download'])->middleware('role:owner,director,branch_manager,accountant,auditor,inventory_controller');

    Route::get('/employees', [ModuleController::class, 'employees']);
    Route::post('/employees', [ModuleController::class, 'storeEmployee'])->middleware('role:owner,director,branch_manager');
    Route::get('/marketing/marketers', [ModuleController::class, 'marketers']);
    Route::get('/manufacturing/batches', [ModuleController::class, 'batches']);
    Route::post('/manufacturing/batches', [ModuleController::class, 'storeBatch'])->middleware('role:owner,director,branch_manager,production_manager');
    Route::get('/logistics/deliveries', [ModuleController::class, 'deliveries']);
    Route::post('/logistics/deliveries', [ModuleController::class, 'storeDelivery'])->middleware('role:owner,director,branch_manager,delivery_operator');

    // Retail & Supermarket command centre. Every route resolves the branch
    // from the authenticated user and explicit grants, never from a trusted
    // client branch field. Head-office roles may select within their business.
    Route::prefix('retail')->middleware('role:owner,director,branch_manager')->group(function () {
        Route::get('/context', [RetailOperationController::class, 'context']);
        Route::get('/dashboard', [RetailDashboardController::class, 'show']);
        Route::get('/search', [RetailOperationController::class, 'search']);
        Route::get('/notifications', [RetailOperationController::class, 'notifications']);
        Route::post('/notifications/read', [RetailOperationController::class, 'readNotifications']);
        Route::get('/reports/{type}', [RetailReportController::class, 'show']);
        Route::get('/settings', [RetailSettingsController::class, 'show']);
        Route::put('/settings', [RetailSettingsController::class, 'update']);
        Route::patch('/settings', [RetailSettingsController::class, 'update']);
        Route::get('/branch-access', [RetailSettingsController::class, 'accessIndex']);
        Route::post('/branch-access', [RetailSettingsController::class, 'accessStore'])->middleware('role:owner,director');
        Route::delete('/branch-access/{id}', [RetailSettingsController::class, 'accessDestroy'])->middleware('role:owner,director');
        Route::get('/modules/{module}', [RetailOperationController::class, 'index']);
        Route::post('/modules/{module}', [RetailOperationController::class, 'store']);
        Route::get('/modules/{module}/{id}', [RetailOperationController::class, 'show']);
        Route::put('/modules/{module}/{id}', [RetailOperationController::class, 'update']);
        Route::patch('/modules/{module}/{id}', [RetailOperationController::class, 'update']);
        Route::post('/modules/{module}/{id}/approve', [RetailOperationController::class, 'approve']);
        Route::post('/modules/{module}/{id}/reject', [RetailOperationController::class, 'reject']);
        Route::post('/modules/{module}/{id}/reconcile', [RetailOperationController::class, 'reconcile']);
        Route::post('/modules/{module}/{id}/close', [RetailOperationController::class, 'closeTill']);
    });
});
