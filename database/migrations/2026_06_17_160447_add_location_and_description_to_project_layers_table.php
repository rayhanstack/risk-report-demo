<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_layers', function (Blueprint $table) {
            $table->string('division', 100)->nullable();
            $table->string('district', 100)->nullable();
            $table->string('upazila', 100)->nullable();
            $table->string('union', 100)->nullable();
            $table->string('sector', 100)->nullable();
            $table->text('description')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('project_layers', function (Blueprint $table) {
            $table->dropColumn(['division', 'district', 'upazila', 'union', 'sector', 'description']);
        });
    }
};
