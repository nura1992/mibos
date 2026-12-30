<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('production_batches', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('product');
            $table->integer('planned')->default(0);
            $table->integer('produced')->default(0);
            $table->string('status')->default('processing');
            $table->timestamps();
        });

        Schema::create('deliveries', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('customer');
            $table->string('route');
            $table->string('operator')->default('Unassigned');
            $table->string('status')->default('pending');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('deliveries');
        Schema::dropIfExists('production_batches');
    }
};
