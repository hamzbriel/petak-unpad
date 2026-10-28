<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('password')->nullable()->change();
            $table->string('google_sub')->nullable()->unique();
            $table->string('role')->default('USER');
            $table->boolean('is_active')->default(true);
            $table->string('avatar_url')->nullable();
            $table->timestampTz('last_login_at')->nullable();
        });

        Schema::create('admin_facilities', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('facility_id')->constrained()->cascadeOnDelete();
            $table->timestampsTz();
            $table->primary(['user_id', 'facility_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_facilities');

        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['google_sub']);
            $table->dropColumn(['google_sub', 'role', 'is_active', 'avatar_url', 'last_login_at']);
        });
    }
};
