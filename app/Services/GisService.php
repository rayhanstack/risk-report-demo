<?php

namespace App\Services;

use App\Models\ProjectLayer;
use App\Models\RasterLayers;
use Illuminate\Support\Facades\Http;

class GisService
{
    protected string $baseUrl;

    public function __construct()
    {
        $this->baseUrl = config('services.gis_service.url', env('GIS_SERVICE_URL'));
    }

    /**
     * Call Python to extract the bounding coordinates for Magellan database tracking.
     */
    public function getRasterMetadata(string $absolutePath): array
    {
        $response = Http::acceptJson()->post("{$this->baseUrl}/raster/metadata", [
            'raster_path' => $absolutePath
        ]);

        if ($response->failed()) {
            throw new \Exception("GIS Microservice Metadata Request Error: " . $response->body());
        }

        return $response->json();
    }

    /**
     * Trigger the calculation overlay analysis.
     */
    public function runOverlayAnalysis(RasterLayers $raster, ProjectLayer $vector): array
    {
        $response = Http::acceptJson()
            ->timeout(300) // 5 minutes for massive data layers
            ->post("{$this->baseUrl}/spatial/calculate", [
                'raster_path' => storage_path('app/' . $raster->file_path),
                'vector_path' => storage_path('app/' . $vector->file_path),
            ]);

        if ($response->failed()) {
            throw new \Exception("GIS Microservice Calculation Error: " . $response->body());
        }

        return $response->json();
    }
}
