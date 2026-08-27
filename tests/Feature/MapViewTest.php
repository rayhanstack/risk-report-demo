<?php

use App\Models\RasterLayers;

test('it renders the map views page successfully with empty raster layers', function () {
    $response = $this->get(route('map-views.index'));

    $response->assertSuccessful();
    $response->assertInertia(fn ($page) => $page
        ->component('map-views/index')
        ->has('rasterLayers')
    );
});

test('it passes processed raster layers to the map views page', function () {
    $boundingBox = \Clickbar\Magellan\Data\Geometries\Polygon::make([
        \Clickbar\Magellan\Data\Geometries\LineString::make([
            \Clickbar\Magellan\Data\Geometries\Point::make(0, 0),
            \Clickbar\Magellan\Data\Geometries\Point::make(0, 1),
            \Clickbar\Magellan\Data\Geometries\Point::make(1, 1),
            \Clickbar\Magellan\Data\Geometries\Point::make(1, 0),
            \Clickbar\Magellan\Data\Geometries\Point::make(0, 0),
        ])
    ]);

    RasterLayers::create([
        'layer_name' => 'Test Spatial Layer',
        'file_path' => 'raster_layers/test.tif',
        'file_size' => 1024,
        'projection' => 'EPSG:4326',
        'bounding_box' => $boundingBox,
    ]);

    RasterLayers::create([
        'layer_name' => 'Unprocessed Layer',
        'file_path' => 'raster_layers/unprocessed.tif',
        'file_size' => 2048,
        'projection' => 'EPSG:4326',
        'bounding_box' => null,
    ]);

    $response = $this->get(route('map-views.index'));

    $response->assertSuccessful();
    $response->assertInertia(fn ($page) => $page
        ->component('map-views/index')
        ->has('rasterLayers', 1)
        ->where('rasterLayers.0.layer_name', 'Test Spatial Layer')
    );
});

