<?php

use App\Models\RasterLayers;
use App\Models\ProjectLayer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

test('project layers index page renders successfully', function () {
    $response = $this->get(route('project-layers.index'));

    $response->assertSuccessful();
    $response->assertInertia(fn ($page) => $page
        ->component('project-layers/index')
        ->has('rasterLayers')
        ->has('projectLayers')
    );
});

test('can upload vector and mask raster layer', function () {
    Storage::fake('public');
    Http::fake([
        '*/api/v1/spatial/mask' => Http::response([
            'success' => true,
            'stats' => [
                'pixel_count' => 10,
                'min' => 1.5,
                'max' => 5.2,
                'mean' => 3.3,
                'median' => 3.1,
                'sum' => 33.0
            ],
            'pixels' => [
                ['lat' => 20.123, 'lng' => 80.456, 'value' => 3.3]
            ],
            'geojson' => [
                'type' => 'Polygon',
                'coordinates' => [
                    [[80.4, 20.1], [80.5, 20.1], [80.5, 20.2], [80.4, 20.2], [80.4, 20.1]]
                ]
            ],
            'masked_filename' => 'masked_test.tif'
        ], 200)
    ]);

    $boundingBox = \Clickbar\Magellan\Data\Geometries\Polygon::make([
        \Clickbar\Magellan\Data\Geometries\LineString::make([
            \Clickbar\Magellan\Data\Geometries\Point::make(0, 0),
            \Clickbar\Magellan\Data\Geometries\Point::make(0, 1),
            \Clickbar\Magellan\Data\Geometries\Point::make(1, 1),
            \Clickbar\Magellan\Data\Geometries\Point::make(1, 0),
            \Clickbar\Magellan\Data\Geometries\Point::make(0, 0),
        ])
    ]);

    $raster = RasterLayers::create([
        'layer_name' => 'Test Spatial Layer',
        'file_path' => 'raster_layers/test.tif',
        'file_size' => 1024,
        'projection' => 'EPSG:4326',
        'bounding_box' => $boundingBox,
    ]);

    $file = UploadedFile::fake()->create('boundary.geojson', 100, 'application/json');

    $response = $this->post(route('project-layers.store'), [
        'name' => 'Test Project Layer',
        'raster_layer_id' => $raster->id,
        'vector_file' => $file
    ]);

    $response->assertRedirect(route('project-layers.index'));
    
    // Verify record in database
    $this->assertDatabaseHas('project_layers', [
        'name' => 'Test Project Layer',
        'file_type' => 'geojson'
    ]);

    // Verify vector file stored on disk
    $projectLayer = ProjectLayer::where('name', 'Test Project Layer')->first();
    Storage::disk('public')->assertExists($projectLayer->file_path);
});
