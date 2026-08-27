<?php

namespace App\Http\Controllers;

use App\Models\RasterLayers;
use Inertia\Inertia;
use Inertia\Response;

class MapViewController extends Controller
{
    /**
     * Display the map view with external tile layers and uploaded raster layer bounds.
     */
    public function index(): Response
    {
        $rasterLayers = RasterLayers::all()
            ->filter(fn (RasterLayers $layer): bool => $layer->bounding_box !== null)
            ->values()
            ->map(function (RasterLayers $layer): array {
                return [
                    'id' => $layer->id,
                    'layer_name' => $layer->layer_name,
                    'file_path' => $layer->file_path,
                    'file_size' => $layer->file_size,
                    'projection' => $layer->projection,
                    'bounding_box' => $layer->bounding_box,
                    'created_at' => $layer->created_at->toIso8601String(),
                ];
            });

        return Inertia::render('map-views/index', [
            'rasterLayers' => $rasterLayers,
            'gisServiceUrl' => config('services.gis_service.url'),
        ]);
    }
}

