<?php

namespace App\Http\Controllers;

use App\Models\RasterLayers;
use App\Models\ProjectLayer;
use App\Http\Requests\StoreProjectLayerRequest;
use Inertia\Inertia;
use Inertia\Response;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Clickbar\Magellan\Facades\GeojsonParser;

class ProjectLayerController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(): Response
    {
        $rasterLayers = RasterLayers::all()
            ->filter(fn(RasterLayers $layer): bool => $layer->bounding_box !== null)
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

        $projectLayers = ProjectLayer::all()
            ->map(function (ProjectLayer $layer): array {
                return [
                    'id' => $layer->id,
                    'name' => $layer->name,
                    'file_path' => $layer->file_path,
                    'file_type' => $layer->file_type,
                    'geom' => $layer->geom,
                    'min' => $layer->min,
                    'max' => $layer->max,
                    'average' => $layer->average,
                    'plinth_level' => $layer->plinth_level,
                    'risk_level' => $layer->risk_level,
                    'division' => $layer->division,
                    'district' => $layer->district,
                    'upazila' => $layer->upazila,
                    'union' => $layer->union,
                    'sector' => $layer->sector,
                    'description' => $layer->description,
                    'created_at' => $layer->created_at->toIso8601String(),
                ];
            });

        return Inertia::render('project-layers/index', [
            'rasterLayers' => $rasterLayers,
            'projectLayers' => $projectLayers,
            'gisServiceUrl' => config('services.gis_service.url'),
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreProjectLayerRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $vectorFile = $request->file('vector_file');
        $rasterLayerId = $validated['raster_layer_id'];
        $plinthLevel = isset($validated['plinth_level']) ? (float) $validated['plinth_level'] : null;

        $rasterLayer = RasterLayers::findOrFail($rasterLayerId);

        // Save the uploaded vector file
        $extension = strtolower($vectorFile->getClientOriginalExtension());
        $fileName = 'vector_' . time() . '_' . uniqid() . '.' . $extension;
        $storedPath = $vectorFile->storeAs('project_layers', $fileName, 'public');
        $absoluteVectorPath = storage_path('app/public/' . $storedPath);

        // Get absolute path to the raster file
        $rasterFileName = basename($rasterLayer->file_path);
        $absoluteRasterPath = storage_path('app/public/raster_layers/' . $rasterFileName);

        // Generate a unique output file path for the masked TIFF
        $outputFileName = 'masked_' . time() . '_' . uniqid() . '.tif';
        $absoluteOutputPath = storage_path('app/public/raster_layers/' . $outputFileName);

        // Call the FastAPI GIS service /api/v1/spatial/mask endpoint
        $gisServiceUrl = config('services.gis_service.url');
        $cleanUrl = rtrim($gisServiceUrl, '/');

        $response = Http::timeout(60)
            ->post("{$cleanUrl}/spatial/mask", [
                'raster_path' => $absoluteRasterPath,
                'vector_path' => $absoluteVectorPath,
                'output_path' => $absoluteOutputPath,
            ]);

        if ($response->failed()) {
            Storage::disk('public')->delete($storedPath);
            return back()->withErrors(['vector_file' => 'GIS microservice failed: ' . ($response->json('detail') ?? 'Unknown error')]);
        }

        $responseData = $response->json();

        // Reformat GeoJSON FeatureCollection if needed to GeometryCollection or standard geometry for Magellan
        $geojson = $responseData['geojson'];
        if ($geojson['type'] === 'FeatureCollection') {
            $geometries = [];
            foreach ($geojson['features'] as $feature) {
                $geometries[] = $feature['geometry'];
            }
            if (count($geometries) === 1) {
                $geometryToParse = $geometries[0];
            } else {
                $geometryToParse = [
                    'type' => 'GeometryCollection',
                    'geometries' => $geometries,
                ];
            }
        } else {
            $geometryToParse = $geojson;
        }

        // Parse using Magellan's GeojsonParser
        $geom = GeojsonParser::parse($geometryToParse);

        $stats = $responseData['stats'];
        $min = isset($stats['min']) ? (float) $stats['min'] : null;
        $max = isset($stats['max']) ? (float) $stats['max'] : null;
        $average = isset($stats['mean']) ? (float) $stats['mean'] : null;

        $riskLevel = null;
        if ($plinthLevel !== null && $average !== null) {
            $riskValue = $average - $plinthLevel;
            if ($riskValue < 0) {
                $riskLevel = 'Safe / No Risk';
            } elseif ($riskValue <= 0.30) {
                $riskLevel = 'Low Risk';
            } elseif ($riskValue <= 0.60) {
                $riskLevel = 'Moderate Risk';
            } elseif ($riskValue <= 1.0) {
                $riskLevel = 'High Risk';
            } else {
                $riskLevel = 'Very High Risk';
            }
        }

        // Create ProjectLayer record
        ProjectLayer::create([
            'name' => $validated['name'],
            'file_path' => 'project_layers/' . $fileName,
            'file_type' => $extension,
            'geom' => $geom,
            'min' => $min,
            'max' => $max,
            'average' => $average,
            'plinth_level' => $plinthLevel,
            'risk_level' => $riskLevel,
            'division' => $validated['division'] ?? null,
            'district' => $validated['district'] ?? null,
            'upazila' => $validated['upazila'] ?? null,
            'union' => $validated['union'] ?? null,
            'sector' => $validated['sector'] ?? null,
            'description' => $validated['description'] ?? null,
        ]);

        return redirect()->route('project-layers.index')
            ->with([
                'success' => 'Overlay analysis completed successfully!',
                'analysis' => [
                    'stats' => [
                        'pixel_count' => $stats['pixel_count'],
                        'min' => $min,
                        'max' => $max,
                        'mean' => $average,
                        'median' => $stats['median'] ?? null,
                        'sum' => $stats['sum'] ?? null,
                        'plinth_level' => $plinthLevel,
                        'risk_level' => $riskLevel,
                    ],
                    'geojson' => $responseData['geojson'],
                    'masked_filename' => $outputFileName,
                ],
            ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(ProjectLayer $projectLayer): RedirectResponse
    {
        if ($projectLayer->file_path) {
            Storage::disk('public')->delete($projectLayer->file_path);
        }

        $projectLayer->delete();

        return redirect()->route('project-layers.index')
            ->with('success', 'Project layer deleted successfully.');
    }
}
