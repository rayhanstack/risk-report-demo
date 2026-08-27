<?php

namespace App\Http\Controllers;

use App\Models\RasterLayers;
use App\Http\Requests\StoreRasterLayersRequest;
use App\Http\Requests\UpdateRasterLayersRequest;
use App\Services\GisService;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RasterLayersController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $layers = RasterLayers::orderBy('created_at', 'desc')->get()->map(function ($layer) {
            return [
                'id' => $layer->id,
                'layer_name' => $layer->layer_name,
                'file_path' => $layer->file_path,
                'file_size' => $layer->file_size,
                'projection' => $layer->projection,
                'bounding_box' => $layer->bounding_box,
                'created_at' => $layer->created_at->toIso8601String(),
                'updated_at' => $layer->updated_at->toIso8601String(),
            ];
        });

        return Inertia::render('raster-layers/index', [
            'layers' => $layers,
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        return redirect()->route('raster-layers.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreRasterLayersRequest $request, GisService $gisService)
    {
        $file = $request->file('file');

        // Store the file in public disk inside raster_layers folder
        $path = $file->store('raster_layers', 'public');

        // Determine layer name (fallback to original filename without extension)
        $originalName = $file->getClientOriginalName();
        $defaultName = pathinfo($originalName, PATHINFO_FILENAME);
        $layerName = $request->input('layer_name') ?: $defaultName;

        $rasterLayer = RasterLayers::create([
            'layer_name' => $layerName,
            'file_path' => $path,
            'file_size' => $file->getSize(),
            'projection' => 'EPSG:4326', // default, to be processed later
            'bounding_box' => null,       // to be processed later
        ]);

        // Attempt automatic metadata extraction
        try {
            $absolutePath = Storage::disk('public')->path($path);
            $metadata = $gisService->getRasterMetadata($absolutePath);

            $projection = $metadata['projection'] ?? 'EPSG:4326';
            $boundingBox = $this->parseBoundingBox($metadata['bounding_box'] ?? null);

            $rasterLayer->update([
                'projection' => $projection,
                'bounding_box' => $boundingBox,
            ]);
        } catch (\Exception $e) {
            logger()->warning('Automatic raster metadata processing failed: ' . $e->getMessage());
        }

        return redirect()->back()->with('success', 'Raster layer uploaded successfully.');
    }

    /**
     * Display the specified resource.
     */
    public function show(RasterLayers $rasterLayer)
    {
        return redirect()->route('raster-layers.index');
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(RasterLayers $rasterLayer)
    {
        return redirect()->route('raster-layers.index');
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateRasterLayersRequest $request, RasterLayers $rasterLayer)
    {
        $rasterLayer->update([
            'layer_name' => $request->input('layer_name'),
        ]);

        return redirect()->back()->with('success', 'Raster layer updated successfully.');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(RasterLayers $rasterLayer)
    {
        // Delete file from disk
        if (Storage::disk('public')->exists($rasterLayer->file_path)) {
            Storage::disk('public')->delete($rasterLayer->file_path);
        }

        // Delete record from database
        $rasterLayer->delete();

        return redirect()->back()->with('success', 'Raster layer deleted successfully.');
    }

    /**
     * Download the specified resource file from storage.
     */
    public function download(RasterLayers $rasterLayer): StreamedResponse
    {
        $extension = pathinfo($rasterLayer->file_path, PATHINFO_EXTENSION);
        $fileName = $rasterLayer->layer_name . '.' . $extension;

        return Storage::disk('public')->download($rasterLayer->file_path, $fileName);
    }

    /**
     * Manually process boundaries and metadata for the raster layer.
     */
    public function process(RasterLayers $rasterLayer, GisService $gisService)
    {
        try {
            $absolutePath = Storage::disk('public')->path($rasterLayer->file_path);
            $metadata = $gisService->getRasterMetadata($absolutePath);

            $projection = $metadata['projection'] ?? 'EPSG:4326';
            $boundingBox = $this->parseBoundingBox($metadata['coordinates'] ?? null);

            if (!$boundingBox) {
                throw new \Exception("Could not parse bounding box coordinates from metadata.");
            }

            $rasterLayer->update([
                'projection' => $projection,
                'bounding_box' => $boundingBox,
            ]);

            return redirect()->back()->with('success', 'Raster layer boundaries and metadata processed successfully.');
        } catch (\Exception $e) {
            return redirect()->back()->withErrors(['process' => 'Metadata processing failed: ' . $e->getMessage()]);
        }
    }

    /**
     * Parse bounding box data into Magellan Polygon.
     */
    protected function parseBoundingBox($bboxData): ?\Clickbar\Magellan\Data\Geometries\Polygon
    {
        if (!$bboxData || !is_array($bboxData)) {
            return null;
        }

        try {
            // Case 1: GeoJSON-like structure {"type": "Polygon", "coordinates": [...]}
            if (is_array($bboxData) && isset($bboxData['type']) && $bboxData['type'] === 'Polygon') {
                $parser = app(\Clickbar\Magellan\IO\Parser\GeoJson\GeoJsonParser::class);
                $geometry = $parser->parse(json_encode($bboxData));
                return $geometry instanceof \Clickbar\Magellan\Data\Geometries\Polygon ? $geometry : null;
            }

            // Case 2: List of coordinates [[x, y], [x, y], ...]
            if (isset($bboxData[0]) && is_array($bboxData[0])) {

                // If it is triple nested (e.g. [[[x, y], ...]]) like standard GeoJSON coordinates
                if (isset($bboxData[0][0]) && is_array($bboxData[0][0])) {
                    $bboxData = $bboxData[0];
                }

                $points = [];
                foreach ($bboxData as $coord) {
                    if (isset($coord['lng']) && isset($coord['lat'])) {
                        $points[] = \Clickbar\Magellan\Data\Geometries\Point::make($coord['lng'], $coord['lat']);
                    }
                }

                if (!empty($points)) {
                    // Ensure the polygon is closed
                    $first = $points[0];
                    $last = $points[count($points) - 1];
                    if ($first->getX() !== $last->getX() || $first->getY() !== $last->getY()) {
                        $points[] = \Clickbar\Magellan\Data\Geometries\Point::make($first->getX(), $first->getY());
                    }

                    return \Clickbar\Magellan\Data\Geometries\Polygon::make([
                        \Clickbar\Magellan\Data\Geometries\LineString::make($points)
                    ]);
                }
            }
        } catch (\Exception $e) {
            logger()->error('Failed to parse bounding box geometry: ' . $e->getMessage());
        }

        return null;
    }
}