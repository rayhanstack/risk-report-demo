<?php

use App\Http\Controllers\MapViewController;
use App\Http\Controllers\RasterLayersController;
use App\Http\Controllers\ProjectLayerController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::get('map-views', [MapViewController::class, 'index'])->name('map-views.index');

Route::get('raster-layers/{rasterLayer}/download', [RasterLayersController::class, 'download'])->name('raster-layers.download');
Route::post('raster-layers/{rasterLayer}/process', [RasterLayersController::class, 'process'])->name('raster-layers.process');
Route::resource('raster-layers', RasterLayersController::class)->parameters([
    'raster-layers' => 'rasterLayer',
]);

Route::resource('project-layers', ProjectLayerController::class);
