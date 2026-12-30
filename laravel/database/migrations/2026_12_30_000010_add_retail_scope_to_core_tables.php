<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('business')->nullable()->after('id');
            $table->string('branch')->nullable()->after('business');
            $table->json('variants')->nullable()->after('status');
            $table->json('price_levels')->nullable()->after('variants');
            $table->decimal('discount_limit', 12, 2)->nullable()->after('price_levels');
            $table->index(['business', 'branch']);
        });

        Schema::table('customers', function (Blueprint $table) {
            $table->string('business')->nullable()->after('id');
            $table->string('branch')->nullable()->after('business');
            $table->index(['business', 'branch']);
        });

        Schema::table('suppliers', function (Blueprint $table) {
            $table->string('business')->nullable()->after('id');
            $table->string('branch')->nullable()->after('business');
            $table->index(['business', 'branch']);
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->string('business')->nullable()->after('id');
            $table->string('type')->default('Sale')->after('status');
            $table->string('cashier')->nullable()->after('type');
            $table->string('price_level')->nullable()->after('cashier');
            $table->decimal('discount_amount', 12, 2)->default(0)->after('price_level');
            $table->index(['business', 'branch']);
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->decimal('unit_cost', 12, 2)->nullable()->after('price');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->string('business')->nullable()->after('id');
            $table->string('branch')->nullable()->after('business');
            $table->timestamp('reconciled_at')->nullable()->after('status');
            $table->unsignedBigInteger('reconciled_by')->nullable()->after('reconciled_at');
            $table->index(['business', 'branch']);
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->string('business')->nullable()->after('id');
            $table->string('branch')->nullable()->after('business');
            $table->index(['business', 'branch']);
        });

        Schema::table('warehouses', function (Blueprint $table) {
            $table->string('business')->nullable()->after('user_id');
            $table->index(['business', 'branch']);
        });
    }

    public function down(): void
    {
        Schema::table('warehouses', function (Blueprint $table) {
            $table->dropIndex(['business', 'branch']);
            $table->dropColumn('business');
        });
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropIndex(['business', 'branch']);
            $table->dropColumn(['business', 'branch']);
        });
        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex(['business', 'branch']);
            $table->dropColumn(['business', 'branch', 'reconciled_at', 'reconciled_by']);
        });
        Schema::table('sale_items', function (Blueprint $table) {
            $table->dropColumn('unit_cost');
        });
        Schema::table('sales', function (Blueprint $table) {
            $table->dropIndex(['business', 'branch']);
            $table->dropColumn(['business', 'type', 'cashier', 'price_level', 'discount_amount']);
        });
        Schema::table('suppliers', function (Blueprint $table) {
            $table->dropIndex(['business', 'branch']);
            $table->dropColumn(['business', 'branch']);
        });
        Schema::table('customers', function (Blueprint $table) {
            $table->dropIndex(['business', 'branch']);
            $table->dropColumn(['business', 'branch']);
        });
        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex(['business', 'branch']);
            $table->dropColumn(['business', 'branch', 'variants', 'price_levels', 'discount_limit']);
        });
    }
};
