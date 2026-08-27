<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_layers', function (Blueprint $table) {
            $table->double('min')->nullable();
            $table->double('max')->nullable();
            $table->double('average')->nullable();
            $table->double('plinth_level')->nullable();
            $table->string('risk_level', 50)->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('project_layers', function (Blueprint $table) {
            $table->dropColumn(['min', 'max', 'average', 'plinth_level', 'risk_level']);
        });
    }
};
