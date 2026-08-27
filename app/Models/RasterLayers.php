<?php

namespace App\Models;

use Clickbar\Magellan\Data\Geometries\Polygon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RasterLayers extends Model
{
    /** @use HasFactory<\Database\Factories\RasterLayersFactory> */
    use HasFactory;

    protected $guarded = [];

    protected $casts = [
        'bounding_box' => Polygon::class,
    ];
}
