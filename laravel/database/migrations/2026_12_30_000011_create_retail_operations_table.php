<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('retail_operations', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('business');
            $table->string('branch');
            $table->string('module');
            $table->string('kind')->nullable();
            $table->string('reference');
            $table->string('title');
            $table->string('status')->default('pending');
            $table->date('occurred_on')->nullable();
            $table->decimal('amount', 14, 2)->nullable();
            $table->integer('quantity')->nullable();
            $table->string('product_id')->nullable();
            $table->string('customer_id')->nullable();
            $table->string('supplier_id')->nullable();
            $table->string('sale_id')->nullable();
            $table->json('details')->nullable();
            $table->boolean('requires_approval')->default(false);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
            $table->unique(['business', 'branch', 'module', 'reference'], 'retail_operation_reference_unique');
            $table->index(['business', 'branch', 'module', 'status'], 'retail_operation_scope_index');
            $table->index(['business', 'branch', 'requires_approval', 'status'], 'retail_operation_approval_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retail_operations');
    }
};
