import { Head, Link } from '@inertiajs/react';
import React from 'react';
import Navbar from '@/components/Navbar';
import { index as mapViewsIndex } from '@/routes/map-views';
import { index as projectLayersIndex } from '@/routes/project-layers';
import { index as rasterLayersIndex } from '@/routes/raster-layers';

export default function Welcome() {
    return (
        <div className="flex min-h-screen flex-col bg-gray-50 font-sans text-gray-900 selection:bg-indigo-500/30 selection:text-indigo-200">
            <Head title="GIS Dashboard Welcome" />

            {/* Header / Navigation */}
            <Navbar />

            {/* Main Content Area */}
            <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 md:py-20 lg:px-8">
                {/* Hero Section */}
                <div className="animate-in fade-in slide-in-from-bottom-4 mx-auto mb-16 max-w-3xl space-y-6 text-center duration-500 md:mb-24">
                    <span className="text-2xs inline-flex items-center gap-1.5 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1 font-semibold text-indigo-400">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-400" />
                        Active Environment Enabled
                    </span>

                    <h1 className="bg-linear-to-r from-slate-100 via-indigo-300 to-emerald-300 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-5xl md:text-6xl">
                        Advanced Geospatial Data & Mapping
                    </h1>

                    <p className="sm:text-md text-sm leading-relaxed font-medium text-gray-600">
                        Welcome to the DRIP GIS Platform. Upload GeoTIFF raster
                        layers, automatically extract spatial metadata and
                        projection alignments via microservices, and visualize
                        bounds interactively using multi-layered basemaps.
                    </p>
                </div>

                {/* Feature Cards Grid */}
                <div className="animate-in fade-in slide-in-from-bottom-6 mx-auto grid w-full max-w-6xl gap-8 duration-700 md:grid-cols-3">
                    {/* Card 1: Raster Layers */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200 bg-white/40 p-8 shadow-2xl transition-all duration-300 hover:border-indigo-500/50 hover:bg-white/60">
                        {/* Decorative background glow */}
                        <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-indigo-500/5 blur-3xl transition-colors duration-300 group-hover:bg-indigo-500/10" />

                        <div className="relative z-10 space-y-4">
                            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 transition-transform duration-200 group-hover:scale-105">
                                <svg
                                    className="h-6 w-6"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                                    />
                                </svg>
                            </span>

                            <h2 className="text-xl font-bold text-gray-900 transition-colors group-hover:text-indigo-300">
                                Raster Layers Manager
                            </h2>

                            <p className="text-xs leading-relaxed text-gray-600">
                                Upload GeoTIFF (`.tif`/`.tiff`) raster files.
                                Automatically detect metadata coordinate
                                projections, extract spatial bounding
                                coordinates using a local FastAPI microservice,
                                and monitor processing states.
                            </p>

                            <ul className="text-2xs space-y-2 pt-2 text-gray-600">
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-indigo-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Supports GeoTIFF files up to 50MB
                                </li>
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-indigo-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Asynchronous metadata extraction
                                </li>
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-indigo-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Manual retry and processing controls
                                </li>
                            </ul>
                        </div>

                        <div className="relative z-10 pt-8">
                            <Link
                                href={rasterLayersIndex.url()}
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-indigo-400/10 transition-colors hover:bg-indigo-300"
                            >
                                Manage Raster Files
                                <svg
                                    className="h-3.5 w-3.5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M14 5l7 7m0 0l-7 7m7-7H3"
                                    />
                                </svg>
                            </Link>
                        </div>
                    </div>

                    {/* Card 2: Map Viewer */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200 bg-white/40 p-8 shadow-2xl transition-all duration-300 hover:border-emerald-500/50 hover:bg-white/60">
                        {/* Decorative background glow */}
                        <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-emerald-500/5 blur-3xl transition-colors duration-300 group-hover:bg-emerald-500/10" />

                        <div className="relative z-10 space-y-4">
                            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 transition-transform duration-200 group-hover:scale-105">
                                <svg
                                    className="h-6 w-6"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 01.553-.894L9 2l6 3 5.447-2.724A1 1 0 0121 3.176v10.764a1 1 0 01-.553.894L15 18l-6 2z"
                                    />
                                </svg>
                            </span>

                            <h2 className="text-xl font-bold text-gray-900 transition-colors group-hover:text-emerald-300">
                                Interactive Map Viewer
                            </h2>

                            <p className="text-xs leading-relaxed text-gray-600">
                                View Leaflet maps layered with standard
                                OpenStreetMap, satellite imagery, topography, or
                                custom external tiles. Overlay the spatial
                                boundaries of uploaded raster files with live
                                metadata inspection.
                            </p>

                            <ul className="text-2xs space-y-2 pt-2 text-gray-600">
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Leaflet.js mapping with OpenStreetMap
                                </li>
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Dynamic custom external tile configuration
                                </li>
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Raster bounds overlay with popup metadata
                                </li>
                            </ul>
                        </div>

                        <div className="relative z-10 pt-8">
                            <Link
                                href={mapViewsIndex.url()}
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-400/10 transition-colors hover:bg-emerald-300"
                            >
                                Launch Map Viewer
                                <svg
                                    className="h-3.5 w-3.5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M14 5l7 7m0 0l-7 7m7-7H3"
                                    />
                                </svg>
                            </Link>
                        </div>
                    </div>

                    {/* Card 3: Spatial Analysis */}
                    <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200 bg-white/40 p-8 shadow-2xl transition-all duration-300 hover:border-violet-500/50 hover:bg-white/60">
                        {/* Decorative background glow */}
                        <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-violet-500/5 blur-3xl transition-colors duration-300 group-hover:bg-violet-500/10" />

                        <div className="relative z-10 space-y-4">
                            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-400 transition-transform duration-200 group-hover:scale-105">
                                <svg
                                    className="h-6 w-6"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z"
                                    />
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z"
                                    />
                                </svg>
                            </span>

                            <h2 className="text-xl font-bold text-gray-900 transition-colors group-hover:text-violet-300">
                                Spatial Analysis Engine
                            </h2>

                            <p className="text-xs leading-relaxed text-gray-600">
                                Upload vector boundaries (SHP, KML, GeoJSON) to
                                mask raster layers in real-time, extract
                                overlapping pixel values, and calculate zonal
                                stats.
                            </p>

                            <ul className="text-2xs space-y-2 pt-2 text-gray-600">
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-violet-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Mask rasters on-the-fly via FastAPI
                                </li>
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-violet-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Interactive double overlay toggles
                                </li>
                                <li className="flex items-center gap-2">
                                    <svg
                                        className="h-3.5 w-3.5 shrink-0 text-violet-400"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                    Zonal stats and paginated pixel tables
                                </li>
                            </ul>
                        </div>

                        <div className="relative z-10 pt-8">
                            <Link
                                href={projectLayersIndex.url()}
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-violet-400/10 transition-colors hover:bg-violet-300"
                            >
                                Open Zonal Analysis
                                <svg
                                    className="h-3.5 w-3.5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M14 5l7 7m0 0l-7 7m7-7H3"
                                    />
                                </svg>
                            </Link>
                        </div>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="text-3xs border-t border-slate-900 py-6 text-center text-slate-500">
                DRIP Demo GIS Platform &copy; {new Date().getFullYear()}. Built
                with Laravel, Inertia, React, and Leaflet.
            </footer>
        </div>
    );
}
