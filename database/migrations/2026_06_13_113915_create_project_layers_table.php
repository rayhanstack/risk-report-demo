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
        Schema::create('project_layers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('file_path', 512);
            $table->string('file_type', 10); // 'kml', 'shp', 'geojson'
            $table->magellanGeometry('geom', 4326)->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('project_layers');
    }
};
