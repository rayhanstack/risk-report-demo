<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('raster_layers', function (Blueprint $table) {
            $table->id();
            $table->string('layer_name');
            $table->string('file_path');
            $table->unsignedInteger('file_size');
            $table->string('projection', 50)->default('EPSG:4326');
            $table->magellanPolygon('bounding_box', 4326)->nullable()->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('raster_layers');
    }
};
