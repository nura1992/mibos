<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('owner')->after('password');
            $table->string('branch')->default('Head Office')->after('role');
            $table->string('industry')->default('supermarket')->after('branch');
            $table->string('business')->default('Demo Enterprise Ltd')->after('industry');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['role', 'branch', 'industry', 'business']);
        });
    }
};
