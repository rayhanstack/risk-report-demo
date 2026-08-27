<?php

namespace App\Models;

use Clickbar\Magellan\Data\Geometries\Geometry;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProjectLayer extends Model
{
    /** @use HasFactory<\Database\Factories\ProjectLayerFactory> */
    use HasFactory;

    protected $guarded = [];

    protected $casts = [
        'geom' => Geometry::class,
    ];
}
