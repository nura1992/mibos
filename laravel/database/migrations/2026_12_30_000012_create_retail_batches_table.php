<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('retail_batches', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('business');
            $table->string('branch');
            $table->string('product_id');
            $table->string('batch_number');
            $table->date('expiry_date')->nullable();
            $table->integer('quantity')->default(0);
            $table->string('status')->default('active');
            $table->timestamps();
            $table->unique(['business', 'branch', 'product_id', 'batch_number'], 'retail_batch_unique');
            $table->index(['business', 'branch', 'expiry_date', 'status'], 'retail_batch_expiry_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retail_batches');
    }
};
