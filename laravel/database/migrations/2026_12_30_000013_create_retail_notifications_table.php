<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('retail_notifications', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('business');
            $table->string('branch');
            $table->string('dedupe_key');
            $table->string('type');
            $table->string('severity')->default('info');
            $table->string('title');
            $table->text('message');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->unique(['business', 'branch', 'dedupe_key'], 'retail_notification_unique');
            $table->index(['business', 'branch', 'read_at'], 'retail_notification_scope_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retail_notifications');
    }
};
