<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('retail_branch_access', function (Blueprint $table) {
            $table->id();
            $table->string('business');
            $table->string('branch');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('granted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['business', 'branch', 'user_id'], 'retail_branch_access_unique');
            $table->index(['user_id', 'business'], 'retail_branch_access_user_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retail_branch_access');
    }
};
