<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('retail_settings', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('business');
            $table->string('branch');
            $table->string('address')->nullable();
            $table->decimal('sales_target', 14, 2)->nullable();
            $table->string('currency', 3)->default('NGN');
            $table->string('timezone')->default('Africa/Lagos');
            $table->integer('expiry_days')->default(30);
            $table->decimal('variance_threshold', 14, 2)->default(1000);
            $table->string('receipt_footer')->nullable();
            $table->string('notification_email')->nullable();
            $table->json('details')->nullable();
            $table->timestamps();
            $table->unique(['business', 'branch'], 'retail_setting_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retail_settings');
    }
};
