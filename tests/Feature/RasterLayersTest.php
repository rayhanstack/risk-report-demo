<?php

use App\Models\RasterLayers;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('public');
});

test('can view raster layers index', function () {
    $response = $this->get(route('raster-layers.index'));
    $response->assertOk();
});

test('can upload a valid tif file', function () {
    $file = UploadedFile::fake()->create('layer.tif', 100, 'image/tiff');

    $response = $this->post(route('raster-layers.store'), [
        'file' => $file,
        'layer_name' => 'Custom Layer Name',
    ]);

    $response->assertRedirect();
    
    // Assert file exists in storage
    $this->assertDatabaseHas('raster_layers', [
        'layer_name' => 'Custom Layer Name',
    ]);
    
    $layer = RasterLayers::where('layer_name', 'Custom Layer Name')->first();
    expect($layer->file_path)->not->toBeNull();
    Storage::disk('public')->assertExists($layer->file_path);
});

test('cannot upload an invalid file extension', function () {
    $file = UploadedFile::fake()->create('layer.png', 100, 'image/png');

    $response = $this->post(route('raster-layers.store'), [
        'file' => $file,
    ]);

    $response->assertSessionHasErrors(['file']);
    $this->assertDatabaseEmpty('raster_layers');
});

test('can update layer name', function () {
    $layer = RasterLayers::create([
        'layer_name' => 'Old Name',
        'file_path' => 'raster_layers/dummy.tif',
        'file_size' => 1024,
    ]);

    $response = $this->put(route('raster-layers.update', $layer), [
        'layer_name' => 'New Name',
    ]);

    $response->assertRedirect();
    $this->assertDatabaseHas('raster_layers', [
        'id' => $layer->id,
        'layer_name' => 'New Name',
    ]);
});

test('can delete raster layer and its file', function () {
    // Write fake file to fake disk first
    Storage::disk('public')->put('raster_layers/dummy.tif', 'dummy content');
    
    $layer = RasterLayers::create([
        'layer_name' => 'To Delete',
        'file_path' => 'raster_layers/dummy.tif',
        'file_size' => 1024,
    ]);

    $response = $this->delete(route('raster-layers.destroy', $layer));

    $response->assertRedirect();
    $this->assertDatabaseMissing('raster_layers', [
        'id' => $layer->id,
    ]);
    
    Storage::disk('public')->assertMissing('raster_layers/dummy.tif');
});

test('can download raster layer file', function () {
    Storage::disk('public')->put('raster_layers/dummy.tif', 'tif binary content');
    
    $layer = RasterLayers::create([
        'layer_name' => 'Download Layer',
        'file_path' => 'raster_layers/dummy.tif',
        'file_size' => 1024,
    ]);

    $response = $this->get(route('raster-layers.download', $layer));

    $response->assertOk();
    $response->assertHeader('content-disposition', 'attachment; filename="Download Layer.tif"');
});

test('automatic metadata extraction runs on upload', function () {
    Http::fake([
        '*/raster/metadata' => Http::response([
            'projection' => 'EPSG:3857',
            'bounding_box' => [
                'type' => 'Polygon',
                'coordinates' => [
                    [
                        [8.0, 51.0],
                        [8.1, 51.0],
                        [8.1, 51.1],
                        [8.0, 51.1],
                        [8.0, 51.0]
                    ]
                ]
            ]
        ], 200)
    ]);

    $file = UploadedFile::fake()->create('layer.tif', 100, 'image/tiff');

    $response = $this->post(route('raster-layers.store'), [
        'file' => $file,
        'layer_name' => 'Auto GIS Layer',
    ]);

    $response->assertRedirect();
    
    $this->assertDatabaseHas('raster_layers', [
        'layer_name' => 'Auto GIS Layer',
        'projection' => 'EPSG:3857',
    ]);

    $layer = RasterLayers::where('layer_name', 'Auto GIS Layer')->first();
    expect($layer->bounding_box)->not->toBeNull();
});

test('can manually trigger metadata processing', function () {
    Http::fake([
        '*/raster/metadata' => Http::response([
            'projection' => 'EPSG:4326',
            'coordinates' => [
                ['lng' => 8.0, 'lat' => 51.0],
                ['lng' => 8.0, 'lat' => 51.1],
                ['lng' => 8.1, 'lat' => 51.1],
                ['lng' => 8.1, 'lat' => 51.0],
                ['lng' => 8.0, 'lat' => 51.0]
            ]
        ], 200)
    ]);

    Storage::disk('public')->put('raster_layers/dummy.tif', 'dummy content');
    
    $layer = RasterLayers::create([
        'layer_name' => 'Manual GIS Layer',
        'file_path' => 'raster_layers/dummy.tif',
        'file_size' => 1024,
        'projection' => 'EPSG:4326',
        'bounding_box' => null,
    ]);

    $response = $this->post(route('raster-layers.process', $layer));

    $response->assertRedirect();
    
    $layer->refresh();
    expect($layer->projection)->toBe('EPSG:4326');
    expect($layer->bounding_box)->not->toBeNull();
});
