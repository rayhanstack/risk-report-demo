import { Head, Link, useForm, usePage } from '@inertiajs/react';
import L from 'leaflet';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';
import React, { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';

const DefaultIcon = L.icon({
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
});
L.Marker.prototype.options.icon = DefaultIcon;

// Dynamic Location Data for Bangladesh
const LOCATION_DATA: Record<
    string,
    Record<string, Record<string, string[]>>
> = {
    Dhaka: {
        Dhaka: {
            Savar: ['Savar Union', 'Birulia', 'Aminbazar', 'Tetuljhora'],
            Dhamrai: ['Dhamrai Union', 'Kushura', 'Sutarpara'],
            Keraniganj: ['Keraniganj Union', 'Shakta', 'Taranagar'],
        },
        Gazipur: {
            Kaliakair: ['Kaliakair Union', 'Chapair', 'Boali'],
            Sreepur: ['Sreepur Union', 'Maona', 'Teliati'],
            Kapasia: ['Kapasia Union', 'Taraganj', 'Rayed'],
        },
        Narayanganj: {
            Rupganj: ['Rupganj Union', 'Bhulta', 'Golakandail'],
            Araihazar: ['Araihazar Union', 'Uchita', 'Khagkanda'],
            Sonargaon: ['Sonargaon Union', 'Mughrapara', 'Sambhudia'],
        },
    },
    Chattogram: {
        Chittagong: {
            Hathazari: ['Hathazari Union', 'Fatehpur', 'Chikandandi'],
            Mirsharai: ['Mirsharai Union', 'Karerhat', 'Wahedpur'],
            Patiya: ['Patiya Union', 'Kasiais', 'Habilashdwip'],
        },
        "Cox's Bazar": {
            Teknaf: ['Teknaf Union', 'Sabrang', 'Baharchhara'],
            Ukhia: ['Ukhia Union', 'Palong Khali', 'Jalia Palong'],
            Ramu: ['Ramu Union', 'Fatekharkul', 'Joarianala'],
        },
    },
    Rajshahi: {
        Rajshahi: {
            Paba: ['Paba Union', 'Harian', 'Duaripara'],
            Godagari: ['Godagari Union', 'Gogram', 'Matikata'],
        },
    },
    Khulna: {
        Khulna: {
            Batiaghata: ['Batiaghata Union', 'Surkhali', 'Bhandarpara'],
            Dacope: ['Dacope Union', 'Bajua', 'Kailashganj'],
        },
    },
    Barishal: {
        Barisal: {
            Bakerganj: ['Bakerganj Union', 'Kabirajpur', 'Dharampur'],
            Babuganj: ['Babuganj Union', 'Dehergoti', 'Chandpasha'],
        },
    },
    Sylhet: {
        Sylhet: {
            Beanibazar: ['Beanibazar Union', 'Mullaapur', 'Alinagar'],
            Golapganj: ['Golapganj Union', 'Amura', 'Bagha'],
        },
    },
    Rangpur: {
        Rangpur: {
            Mithapukur: ['Mithapukur Union', 'Gopalpur', 'Durgapur'],
            Badarganj: ['Badarganj Union', 'Laldighi', 'Radhanagar'],
        },
    },
    Mymensingh: {
        Mymensingh: {
            Trishal: ['Trishal Union', 'Kanihari', 'Bailor'],
            Bhaluka: ['Bhaluka Union', 'Mallikbari', 'Uthura'],
        },
    },
};

const SECTOR_OPTIONS = [
    'Agriculture',
    'Water Resources',
    'Transport',
    'Urban Planning',
    'Disaster Management',
    'Forestry',
    'Fisheries',
    'Livestock',
];

interface RasterLayer {
    id: number;
    layer_name: string;
    file_path: string;
    file_size: number;
    projection: string;
    bounding_box: any;
    created_at: string;
}

interface ProjectLayer {
    id: number;
    name: string;
    file_path: string;
    file_type: string;
    geom: any;
    min: number | null;
    max: number | null;
    average: number | null;
    plinth_level: number | null;
    risk_level: string | null;
    division?: string | null;
    district?: string | null;
    upazila?: string | null;
    union?: string | null;
    sector?: string | null;
    description?: string | null;
    created_at: string;
}

interface AnalysisResult {
    stats: {
        pixel_count: number;
        min: number;
        max: number;
        mean: number;
        median: number;
        sum: number;
        plinth_level?: number | null;
        risk_level?: string | null;
    };
    geojson: any;
    masked_filename: string;
}

interface PageProps {
    rasterLayers: RasterLayer[];
    projectLayers: ProjectLayer[];
    gisServiceUrl: string;
    flash: {
        success: string | null;
        error: string | null;
        analysis: AnalysisResult | null;
    };
}

export default function ProjectLayersIndex() {
    const { rasterLayers, projectLayers, gisServiceUrl, flash } = usePage<any>()
        .props as unknown as PageProps;

    // Map References
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const vectorOverlayRef = useRef<L.GeoJSON | null>(null);
    const tileOverlayRef = useRef<L.TileLayer | null>(null);

    // File Input Reference
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Form State
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        raster_layer_id: '',
        vector_file: null as File | null,
        plinth_level: '',
        division: '',
        district: '',
        upazila: '',
        union: '',
        sector: '',
        description: '',
    });

    // Layer Toggles
    const [showVector, setShowVector] = useState(true);
    const [showRasterTiles, setShowRasterTiles] = useState(true);

    // Active analysis state
    const [activeAnalysis, setActiveAnalysis] = useState<{
        name: string;
        stats: {
            pixel_count: number;
            min: number | null;
            max: number | null;
            mean: number | null;
        };
        geojson: any;
        masked_filename?: string | null;
    } | null>(null);

    const [localPlinthLevel, setLocalPlinthLevel] = useState<number | ''>('');

    // Load newly submitted analysis
    useEffect(() => {
        if (flash?.analysis) {
            const analysis = flash.analysis;
            setTimeout(() => {
                setActiveAnalysis({
                    name: data.name || 'Current Zonal Analysis',
                    stats: {
                        pixel_count: analysis.stats.pixel_count,
                        min: analysis.stats.min,
                        max: analysis.stats.max,
                        mean: analysis.stats.mean,
                    },
                    geojson: analysis.geojson,
                    masked_filename: analysis.masked_filename,
                });
                setLocalPlinthLevel(
                    analysis.stats.plinth_level !== null &&
                        analysis.stats.plinth_level !== undefined
                        ? analysis.stats.plinth_level
                        : '',
                );
            }, 0);
        }
    }, [flash?.analysis]);

    // Handle Form Submit
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/project-layers', {
            onSuccess: () => {
                reset('vector_file');
            },
        });
    };

    // Handle Form Cancel
    const handleCancel = () => {
        reset();
    };

    // Initialize Map on active analysis toggle
    useEffect(() => {
        if (!activeAnalysis) {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
            return;
        }

        if (!mapContainerRef.current || mapRef.current) {
            return;
        }

        const map = L.map(mapContainerRef.current, {
            zoomControl: false,
        }).setView([23.811, 90.412], 7);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
        }).addTo(map);

        L.control.zoom({ position: 'topright' }).addTo(map);

        mapRef.current = map;

        return () => {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, [activeAnalysis]);

    // Update map overlays when active analysis is updated
    useEffect(() => {
        const map = mapRef.current;

        if (!map || !activeAnalysis) {
            return;
        }

        // Clear existing overlays
        if (vectorOverlayRef.current) {
            map.removeLayer(vectorOverlayRef.current);
            vectorOverlayRef.current = null;
        }

        if (tileOverlayRef.current) {
            map.removeLayer(tileOverlayRef.current);
            tileOverlayRef.current = null;
        }

        // 1. Vector GeoJSON Overlay
        if (activeAnalysis.geojson && showVector) {
            try {
                const vectorLayer = L.geoJSON(activeAnalysis.geojson, {
                    style: {
                        color: '#10b981', // Emerald 500
                        weight: 3,
                        fillColor: '#10b981',
                        fillOpacity: 0.15,
                    },
                }).addTo(map);

                vectorOverlayRef.current = vectorLayer;

                // Fly/zoom to vector extent
                map.fitBounds(vectorLayer.getBounds(), {
                    padding: [30, 30],
                    maxZoom: 16,
                });
            } catch (err) {
                console.error('Failed to draw analysis vector overlay:', err);
            }
        }

        // 2. Masked Raster Tiles Overlay
        if (
            activeAnalysis.masked_filename &&
            showRasterTiles &&
            gisServiceUrl
        ) {
            try {
                const cleanUrl = gisServiceUrl.replace(/\/$/, '');
                const tileUrl = `${cleanUrl}/raster/tiles/${activeAnalysis.masked_filename}/{z}/{x}/{y}.png`;

                const tileLayer = L.tileLayer(tileUrl, {
                    maxZoom: 19,
                    opacity: 0.85,
                }).addTo(map);

                tileOverlayRef.current = tileLayer;
            } catch (err) {
                console.error('Failed to draw analysis raster tiles:', err);
            }
        }
    }, [activeAnalysis, showVector, showRasterTiles, gisServiceUrl]);

    // Calculate Risk Levels dynamically based on local Plinth Level input
    const getRiskDetails = (average: number | null, plinth: number | '') => {
        if (average === null) {
            return null;
        }

        const plinthVal = plinth === '' ? 0 : Number(plinth);
        const riskValue = average - plinthVal;

        let riskLevel = 'Safe / No Risk';
        let badgeClass =
            'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';

        if (riskValue < 0) {
            riskLevel = 'Safe / No Risk';
            badgeClass =
                'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';
        } else if (riskValue <= 0.3) {
            riskLevel = 'Low Risk';
            badgeClass = 'bg-blue-500/10 border-blue-500/20 text-blue-400';
        } else if (riskValue <= 0.6) {
            riskLevel = 'Moderate Risk';
            badgeClass =
                'bg-yellow-500/10 border-yellow-500/20 text-yellow-400';
        } else if (riskValue <= 1.0) {
            riskLevel = 'High Risk';
            badgeClass =
                'bg-orange-500/10 border-orange-500/20 text-orange-400';
        } else {
            riskLevel = 'Very High Risk';
            badgeClass = 'bg-red-500/10 border-red-500/20 text-red-400';
        }

        return { riskValue, riskLevel, badgeClass };
    };

    const riskDetails = activeAnalysis
        ? getRiskDetails(activeAnalysis.stats.mean, localPlinthLevel)
        : null;

    // Derived Location lists based on form selections
    const divisions = Object.keys(LOCATION_DATA);
    const districts = data.division
        ? Object.keys(LOCATION_DATA[data.division] || {})
        : [];
    const upazilas =
        data.division && data.district
            ? Object.keys(LOCATION_DATA[data.division]?.[data.district] || {})
            : [];
    const unions =
        data.division && data.district && data.upazila
            ? LOCATION_DATA[data.division]?.[data.district]?.[data.upazila] ||
              []
            : [];

    return (
        <div className="flex min-h-screen flex-col overflow-x-hidden bg-white font-sans text-gray-900 selection:bg-indigo-500/30 selection:text-indigo-200">
            <Head title="Disaster Risk Report" />
            <Navbar />

            {/* Main Content Area */}
            <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
                {/* 1. Conditional Rendering: Active Report Layout vs parameters form */}
                {activeAnalysis ? (
                    <div className="space-y-8">
                        {/* Report Header / Title Section */}
                        <div className="flex flex-col gap-4 border-b border-gray-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                {/* Cascading Location Breadcrumbs */}
                                <div className="text-3xs flex items-center gap-1 font-semibold tracking-widest text-indigo-400 uppercase">
                                    <span>
                                        Division:{' '}
                                        {data.division || 'Chittagong'}
                                    </span>
                                    <span>/</span>
                                    <span>
                                        District:{' '}
                                        {data.district || 'Brahmanbaria'}
                                    </span>
                                    <span>/</span>
                                    <span>
                                        Upazila: {data.upazila || 'Sadar'}
                                    </span>
                                </div>
                                <h1 className="mt-2 text-2xl leading-tight font-extrabold text-gray-900">
                                    {data.name || activeAnalysis.name}
                                </h1>
                            </div>

                            {/* Status Pills and Actions */}
                            <div className="flex flex-wrap items-center gap-3">
                                <span className="text-3xs rounded-full border border-red-500/30 bg-red-500/10 px-3.5 py-1 font-bold tracking-wider text-red-400 uppercase">
                                    VULNERABILITY: HIGH
                                </span>
                                <span className="text-3xs rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 font-bold tracking-wider text-indigo-400 uppercase">
                                    CONFIDENCE: 92%
                                </span>
                                <button
                                    onClick={() => window.print()}
                                    className="text-3xs flex items-center gap-1.5 rounded-lg border border-gray-300 bg-gray-50 px-3 py-1.5 font-bold text-gray-800 transition-colors hover:bg-slate-700"
                                >
                                    <svg
                                        className="h-3.5 w-3.5"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                                        />
                                    </svg>
                                    Print Report
                                </button>
                                <button
                                    onClick={() => setActiveAnalysis(null)}
                                    className="text-3xs flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 font-bold text-slate-950 transition-colors hover:bg-emerald-400"
                                >
                                    <svg
                                        className="h-3.5 w-3.5"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2.5}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M10 19l-7-7m0 0l7-7m-7 7h18"
                                        />
                                    </svg>
                                    New Analysis
                                </button>
                            </div>
                        </div>

                        {/* Top Block: Project Outline, Risk Profile (left) and Map (right) */}
                        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                            {/* Left Column: Project Details & Risk Profile (5 cols) */}
                            <div className="space-y-6 lg:col-span-5">
                                {/* Project Outline Card */}
                                <div className="rounded-xl border border-gray-200 bg-gray-100 p-5 shadow-lg backdrop-blur-md">
                                    <h2 className="mb-4 border-b border-gray-200 pb-2 text-xs font-bold tracking-wider text-gray-600 uppercase">
                                        Project Outline
                                    </h2>

                                    <div className="space-y-3">
                                        <div>
                                            <span className="text-3xs font-bold tracking-wider text-gray-500 uppercase">
                                                Sector / Type
                                            </span>
                                            <p className="mt-0.5 text-xs font-semibold text-indigo-300">
                                                {data.sector ||
                                                    'Agriculture Modernization'}
                                            </p>
                                        </div>
                                        <div>
                                            <span className="text-3xs font-bold tracking-wider text-gray-500 uppercase">
                                                Institution
                                            </span>
                                            <p className="mt-0.5 text-xs font-medium text-gray-800">
                                                Agriculture /{' '}
                                                {data.division || 'Dhaka'}
                                            </p>
                                        </div>
                                        <div>
                                            <span className="text-3xs font-bold tracking-wider text-gray-500 uppercase">
                                                Description
                                            </span>
                                            <p className="mt-1 text-xs leading-relaxed text-gray-600">
                                                {data.description ||
                                                    'Strengthening climate-resilient farming practices, irrigation infrastructure, and flood-resilient storage facilities across ucovery selected regions.'}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Risk Profile Table Card */}
                                <div className="rounded-xl border border-gray-200 bg-gray-100 p-5 shadow-lg backdrop-blur-md">
                                    <h2 className="mb-4 border-b border-gray-200 pb-2 text-xs font-bold tracking-wider text-gray-600 uppercase">
                                        Risk Profile
                                    </h2>

                                    <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
                                        <table className="divide-slate-850 min-w-full divide-y text-xs">
                                            <thead>
                                                <tr className="bg-white text-[10px] font-bold text-gray-600 uppercase">
                                                    <th className="px-4 py-2.5 text-left">
                                                        Element
                                                    </th>
                                                    <th className="px-4 py-2.5 text-right">
                                                        Value / Level
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-slate-850 divide-y text-gray-700">
                                                <tr>
                                                    <td className="px-4 py-2.5 font-medium">
                                                        Hazard (Raster Mean)
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right font-mono font-bold text-indigo-400">
                                                        {activeAnalysis.stats
                                                            .mean !== null
                                                            ? activeAnalysis.stats.mean.toFixed(
                                                                  4,
                                                              )
                                                            : '0.0000'}
                                                        m
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td className="px-4 py-2.5 font-medium">
                                                        Exposure
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right">
                                                        <span className="rounded-full border border-yellow-500/25 bg-yellow-500/10 px-2 py-0.5 text-[10px] font-bold text-yellow-400 uppercase">
                                                            Moderate
                                                        </span>
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td className="px-4 py-2.5 font-medium">
                                                        Vulnerability
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right">
                                                        <span className="rounded-full border border-red-500/25 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400 uppercase">
                                                            High
                                                        </span>
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td className="px-4 py-2.5 font-medium">
                                                        Plinth Level
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right font-mono font-bold text-gray-600">
                                                        {localPlinthLevel !== ''
                                                            ? Number(
                                                                  localPlinthLevel,
                                                              ).toFixed(2)
                                                            : '0.00'}
                                                        m
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td className="px-4 py-2.5 font-semibold text-gray-900">
                                                        Calculated Risk Level
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right">
                                                        {riskDetails ? (
                                                            <span
                                                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${riskDetails.badgeClass}`}
                                                            >
                                                                {
                                                                    riskDetails.riskLevel
                                                                }
                                                            </span>
                                                        ) : (
                                                            <span className="rounded-full border border-gray-300 bg-gray-50 px-2 py-0.5 text-[10px] text-gray-600">
                                                                N/A
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Inline Interactive Risk Assessor slider */}
                                    <div className="mt-4 space-y-2 rounded-lg border border-gray-200 bg-white p-3">
                                        <div className="text-2xs flex items-center justify-between">
                                            <span className="font-semibold text-gray-600 uppercase">
                                                Adjust Plinth Level
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <input
                                                    type="number"
                                                    step="0.05"
                                                    value={localPlinthLevel}
                                                    onChange={(e) => {
                                                        const val =
                                                            e.target.value;
                                                        setLocalPlinthLevel(
                                                            val === ''
                                                                ? ''
                                                                : Number(val),
                                                        );
                                                    }}
                                                    className="w-14 rounded border border-gray-200 bg-gray-100 px-1 py-0.5 text-right font-mono text-[10px] text-gray-900 focus:border-indigo-500 focus:outline-hidden"
                                                />
                                                <span className="text-[10px] text-gray-500">
                                                    m
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="range"
                                            min="0"
                                            max="5"
                                            step="0.05"
                                            value={
                                                localPlinthLevel === ''
                                                    ? 0
                                                    : Number(localPlinthLevel)
                                            }
                                            onChange={(e) =>
                                                setLocalPlinthLevel(
                                                    Number(e.target.value),
                                                )
                                            }
                                            className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-gray-50 accent-emerald-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Right Column: Leaflet Map Viewer (7 cols) */}
                            <div className="lg:col-span-7">
                                <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-100 shadow-lg backdrop-blur-md">
                                    <div className="border-gray-300 flex flex-wrap items-center justify-between gap-3 border-b bg-gray-100 p-3">
                                        <span className="text-2xs font-semibold text-gray-700">
                                            Interactive Spatial Map View
                                        </span>

                                        <div className="flex items-center gap-4">
                                            <label className="flex cursor-pointer items-center gap-2 select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={showVector}
                                                    onChange={() =>
                                                        setShowVector(
                                                            !showVector,
                                                        )
                                                    }
                                                    className="h-3.5 w-3.5 cursor-pointer rounded border-gray-300 bg-white text-emerald-500 focus:ring-emerald-500/30"
                                                />
                                                <span className="text-3xs font-bold tracking-wider text-gray-600 uppercase">
                                                    Vector Boundary
                                                </span>
                                            </label>

                                            {activeAnalysis.masked_filename && (
                                                <label className="flex cursor-pointer items-center gap-2 select-none">
                                                    <input
                                                        type="checkbox"
                                                        checked={
                                                            showRasterTiles
                                                        }
                                                        onChange={() =>
                                                            setShowRasterTiles(
                                                                !showRasterTiles,
                                                            )
                                                        }
                                                        className="text-indigo-505 h-3.5 w-3.5 cursor-pointer rounded border-gray-300 bg-white focus:ring-indigo-500/30"
                                                    />
                                                    <span className="text-3xs font-bold tracking-wider text-gray-600 uppercase">
                                                        Masked Raster Tiles
                                                    </span>
                                                </label>
                                            )}
                                        </div>
                                    </div>

                                    {/* Map Body */}
                                    <div
                                        ref={mapContainerRef}
                                        className="z-10 h-96 w-full bg-gray-100"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 2. Analytical Risk Projections Section */}
                        <div className="space-y-4">
                            <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider text-gray-600 uppercase">
                                <svg
                                    className="h-4 w-4 text-indigo-400"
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
                                Analytical Risk Projections
                            </h3>

                            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                                {/* Card 1: Exposure Components */}
                                <div className="bg-gray-100 space-y-4 rounded-xl border border-gray-200 p-5 shadow-lg backdrop-blur-md">
                                    <h4 className="border-gray-300 border-b pb-2 text-xs font-bold tracking-wider text-gray-600 uppercase">
                                        Exposure Components
                                    </h4>

                                    <div className="space-y-3">
                                        {/* Infrastructure */}
                                        <div className="space-y-1">
                                            <div className="text-3xs flex justify-between font-semibold text-gray-600 uppercase">
                                                <span>Infrastructure</span>
                                                <span>92%</span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-50">
                                                <div
                                                    className="h-full rounded-full bg-indigo-500"
                                                    style={{ width: '92%' }}
                                                />
                                            </div>
                                        </div>
                                        {/* Agriculture */}
                                        <div className="space-y-1">
                                            <div className="text-3xs flex justify-between font-semibold text-gray-600 uppercase">
                                                <span>Agriculture</span>
                                                <span>67%</span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-50">
                                                <div
                                                    className="h-full rounded-full bg-indigo-500"
                                                    style={{ width: '67%' }}
                                                />
                                            </div>
                                        </div>
                                        {/* Population */}
                                        <div className="space-y-1">
                                            <div className="text-3xs flex justify-between font-semibold text-gray-600 uppercase">
                                                <span>Population</span>
                                                <span>45%</span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-50">
                                                <div
                                                    className="h-full rounded-full bg-indigo-500"
                                                    style={{ width: '45%' }}
                                                />
                                            </div>
                                        </div>
                                        {/* Environment */}
                                        <div className="space-y-1">
                                            <div className="text-3xs flex justify-between font-semibold text-gray-600 uppercase">
                                                <span>Environment</span>
                                                <span>32%</span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-50">
                                                <div
                                                    className="h-full rounded-full bg-indigo-500"
                                                    style={{ width: '32%' }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 2: Adaptive Capacity */}
                                <div className="bg-gray-100 space-y-4 rounded-xl border border-gray-200 p-5 shadow-lg backdrop-blur-md">
                                    <h4 className="border-gray-300 border-b pb-2 text-xs font-bold tracking-wider text-gray-600 uppercase">
                                        Adaptive Capacity
                                    </h4>

                                    {/* Stylized CSS/SVG Bar Chart */}
                                    <div className="border-gray-300 flex h-28 items-end justify-around border-b pb-2 font-mono text-[10px] text-gray-500">
                                        <div className="flex w-8 flex-col items-center gap-1.5">
                                            <div className="flex h-10 w-full items-end justify-center rounded-t-sm border border-indigo-500/40 bg-indigo-500/25 pb-1 font-bold text-indigo-400">
                                                35
                                            </div>
                                            <span>2020</span>
                                        </div>
                                        <div className="flex w-8 flex-col items-center gap-1.5">
                                            <div className="flex h-6 w-full items-end justify-center rounded-t-sm border border-indigo-500/30 bg-indigo-500/20 pb-1 font-bold text-indigo-400/80">
                                                20
                                            </div>
                                            <span>2023</span>
                                        </div>
                                        <div className="flex w-8 flex-col items-center gap-1.5">
                                            <div className="flex h-14 w-full items-end justify-center rounded-t-sm border border-emerald-500/50 bg-emerald-500/40 pb-1 font-bold text-emerald-400">
                                                48
                                            </div>
                                            <span>2026</span>
                                        </div>
                                    </div>
                                    <p className="text-center text-[10px] leading-normal text-gray-600">
                                        Regional adaptive capacity index shows a
                                        24% upward trend over ucovery past 6
                                        years.
                                    </p>
                                </div>

                                {/* Card 3: Sensitivity Indices */}
                                <div className="bg-gray-100 space-y-4 rounded-xl border border-gray-200 p-5 shadow-lg backdrop-blur-md">
                                    <h4 className="border-gray-300 border-b pb-2 text-xs font-bold tracking-wider text-gray-600 uppercase">
                                        Sensitivity Indices
                                    </h4>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="border-gray-300 rounded-lg border bg-white p-2.5 text-center">
                                            <span className="text-[10px] font-semibold text-gray-500 uppercase">
                                                Housing
                                            </span>
                                            <div className="mt-0.5 text-sm font-bold text-indigo-400">
                                                24.2%
                                            </div>
                                        </div>
                                        <div className="border-gray-300 rounded-lg border bg-white p-2.5 text-center">
                                            <span className="text-[10px] font-semibold text-gray-500 uppercase">
                                                Health
                                            </span>
                                            <div className="mt-0.5 text-sm font-bold text-indigo-400">
                                                72.1%
                                            </div>
                                        </div>
                                        <div className="border-gray-300 rounded-lg border bg-white p-2.5 text-center">
                                            <span className="text-[10px] font-semibold text-gray-500 uppercase">
                                                Productive
                                            </span>
                                            <div className="mt-0.5 text-sm font-bold text-indigo-400">
                                                0.14
                                            </div>
                                        </div>
                                        <div className="border-gray-300 rounded-lg border bg-white p-2.5 text-center">
                                            <span className="text-[10px] font-semibold text-gray-500 uppercase">
                                                Social
                                            </span>
                                            <div className="mt-0.5 text-sm font-bold text-indigo-400">
                                                58%
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 3. Critical Risk Assessment (CRA) */}
                        <div className="space-y-4">
                            <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider text-gray-600 uppercase">
                                <svg
                                    className="h-4 w-4 text-red-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                    />
                                </svg>
                                Critical Risk Assessment (CRA)
                            </h3>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {/* Q1 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q1
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            Does ucovery project area fall
                                            within high-intensity flood zones?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Assessment: Moderate exposure
                                            detected in northern regions.
                                        </p>
                                    </div>
                                </div>
                                {/* Q2 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q2
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            Is ucovery infrastructure designed
                                            to withstand 7.5+ magnitude seismic
                                            events?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Compliance: Structures validate
                                            local design guidelines.
                                        </p>
                                    </div>
                                </div>
                                {/* Q3 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q3
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            Are ucoveryre adequate emergency
                                            exit routes for high population
                                            clusters?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Status: Evacuation mapping completed
                                            for zones A and B.
                                        </p>
                                    </div>
                                </div>
                                {/* Q4 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q4
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            What is ucovery level of community
                                            awareness regarding early warning
                                            systems?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Survey: 65% of local population
                                            familiar with warning protocols.
                                        </p>
                                    </div>
                                </div>
                                {/* Q5 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q5
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            Does ucovery drainage system account
                                            for 50-year return period rainfall?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Design: Existing system capacity is
                                            75% of expected peak.
                                        </p>
                                    </div>
                                </div>
                                {/* Q6 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q6
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            Are critical health facilities
                                            located outside risk-prone lowlands?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Status: 2 health centers inside
                                            lowlands; flood protection active.
                                        </p>
                                    </div>
                                </div>
                                {/* Q7 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q7
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            Is ucoveryre a contingency fund
                                            allocated for rapid disaster
                                            recovery?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Allocation: 5% of total project
                                            budget reserved.
                                        </p>
                                    </div>
                                </div>
                                {/* Q8 */}
                                <div className="bg-gray-100 flex gap-3.5 rounded-xl border border-gray-200 p-4">
                                    <span className="text-3xs flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/10 font-bold text-indigo-400">
                                        Q8
                                    </span>
                                    <div>
                                        <h4 className="text-xs font-bold text-gray-800">
                                            How will climate change affect
                                            project longevity over 20 years?
                                        </h4>
                                        <p className="text-slate-450 mt-1 text-xs">
                                            Projection: Anticipated 15% increase
                                            in seasonal flooding severity.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 4. Disaster Risk Reduction (DRR) Measures Table */}
                        <div className="space-y-4">
                            <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider text-gray-600 uppercase">
                                <svg
                                    className="h-4 w-4 text-emerald-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                    />
                                </svg>
                                Disaster Risk Reduction (DRR) Measures
                            </h3>

                            <div className="bg-gray-100 overflow-hidden rounded-xl border border-gray-200 shadow-lg backdrop-blur-md">
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-slate-800 text-xs">
                                        <thead>
                                            <tr className="bg-gray-100 text-[10px] font-bold tracking-wider text-gray-600 uppercase">
                                                <th className="px-5 py-3 text-left">
                                                    Hazard Category
                                                </th>
                                                <th className="px-5 py-3 text-left">
                                                    Component
                                                </th>
                                                <th className="px-5 py-3 text-left">
                                                    Recommended Action
                                                </th>
                                                <th className="px-5 py-3 text-right">
                                                    Estimated Budget
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-slate-850 divide-y text-gray-700">
                                            <tr>
                                                <td className="px-5 py-3.5 font-bold text-gray-800">
                                                    Agriculture & Irrigation
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    Crop Protection, Pump
                                                    Stations
                                                </td>
                                                <td className="px-5 py-3.5 text-gray-600">
                                                    Elevated seed beds,
                                                    flood-tolerant crop
                                                    varieties, solar pump
                                                    irrigation
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-400">
                                                    BDT 45,000
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-5 py-3.5 font-bold text-gray-800">
                                                    Infrastructure
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    Roads, Culverts, Bridges
                                                </td>
                                                <td className="px-5 py-3.5 text-gray-600">
                                                    Reinforced concrete
                                                    embankments, increased
                                                    vertical clearance for
                                                    bridges
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-400">
                                                    BDT 125,000
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-5 py-3.5 font-bold text-gray-800">
                                                    Medical / Public Health
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    Clinics, Emergency Supplies
                                                </td>
                                                <td className="px-5 py-3.5 text-gray-600">
                                                    Elevated storage facility,
                                                    baseline emergency medical
                                                    kits
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-400">
                                                    BDT 18,000
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-5 py-3.5 font-bold text-gray-800">
                                                    Livestock & Food
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    Cattle Sheds, Silos
                                                </td>
                                                <td className="px-5 py-3.5 text-gray-600">
                                                    Constructing 'Macha' (raised
                                                    platform),
                                                    moisture-controlled grain
                                                    storage
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-400">
                                                    BDT 37,000
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-5 py-3.5 font-bold text-gray-800">
                                                    Utility Services
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    Power Lines, Water Supply
                                                </td>
                                                <td className="px-5 py-3.5 text-gray-600">
                                                    Submersible cabling in
                                                    high-risk zones, raised tube
                                                    well platforms
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-400">
                                                    BDT 50,000
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* 5. Resilience Info & Technical Guidelines */}
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            {/* Card A: Resilience Info */}
                            <div className="bg-gray-100 space-y-4 rounded-xl border border-gray-200 p-5 shadow-lg backdrop-blur-md">
                                <h4 className="text-slate-450 border-gray-300 flex items-center gap-2 border-b pb-2 text-xs font-bold tracking-wider uppercase">
                                    <svg
                                        className="h-4 w-4 text-emerald-400"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                        />
                                    </svg>
                                    Resilience Information
                                </h4>
                                <ul className="text-slate-350 space-y-3 text-xs">
                                    <li className="flex items-start gap-2.5">
                                        <svg
                                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                            strokeWidth={2.5}
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                d="M9 12l2 2 4-4"
                                            />
                                        </svg>
                                        <span>
                                            <strong>
                                                Disaster Management Committees
                                            </strong>
                                            : Active & trained at District &
                                            Upazila levels.
                                        </span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <svg
                                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                            strokeWidth={2.5}
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                d="M9 12l2 2 4-4"
                                            />
                                        </svg>
                                        <span>
                                            <strong>
                                                Early Warning Dissemination
                                            </strong>
                                            : SMS warning alerts & local
                                            megaphones configured.
                                        </span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <svg
                                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                            strokeWidth={2.5}
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                d="M9 12l2 2 4-4"
                                            />
                                        </svg>
                                        <span>
                                            <strong>Shelter Capacity</strong>:
                                            Current shelters support up to 1,200
                                            local inhabitants.
                                        </span>
                                    </li>
                                </ul>
                            </div>

                            {/* Card B: Technical Guidelines */}
                            <div className="bg-gray-100 space-y-4 rounded-xl border border-gray-200 p-5 shadow-lg backdrop-blur-md">
                                <h4 className="text-slate-450 border-gray-300 flex items-center gap-2 border-b pb-2 text-xs font-bold tracking-wider uppercase">
                                    <svg
                                        className="h-4 w-4 text-indigo-400"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                                        />
                                    </svg>
                                    Technical Guidelines
                                </h4>
                                <ol className="text-slate-350 list-decimal space-y-2.5 pl-4 text-xs">
                                    <li>
                                        Standing Order on Disasters (SOD) 2019
                                    </li>
                                    <li>
                                        Bangladesh National Building Code (BNBC)
                                        2020
                                    </li>
                                    <li>
                                        Climate-Resilient Infrastructure Design
                                        Manual
                                    </li>
                                    <li>
                                        Disaster Risk Reduction (DRR) Planning
                                        Guidelines
                                    </li>
                                </ol>
                            </div>
                        </div>

                        {/* Official Disclaimer */}
                        <div className="text-3xs rounded-lg border border-yellow-500/10 bg-yellow-500/5 p-4 leading-normal text-yellow-500/70">
                            <strong>OFFICIAL DISCLAIMER:</strong> This report is
                            generated dynamically by the DRIP system based on
                            the selected hazard layer and vector boundary. The
                            information is for planning purposes only and should
                            be verified on-site by relevant engineering and
                            disaster management authorities.
                        </div>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {/* Header Title */}
                        <div>
                            <h1 className="bg-linear-to-r from-indigo-400 to-emerald-400 bg-clip-text text-2xl font-extrabold text-transparent">
                                Generate Disaster Risk Report
                            </h1>
                            <p className="mt-1 text-xs text-gray-600">
                                Fill in the location details, planning sector,
                                upload vector files, and select hazards to
                                generate spatial analysis reports.
                            </p>
                        </div>

                        {/* Form Section */}
                        <form onSubmit={handleSubmit} className="space-y-6">
                            {/* Location Selections Card */}
                            <div className="rounded-xl border border-gray-200 bg-gray-100 p-6 shadow-lg backdrop-blur-md md:p-8">
                                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                                    {/* Division */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            Division
                                        </label>
                                        <select
                                            value={data.division}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setData((prev) => ({
                                                    ...prev,
                                                    division: val,
                                                    district: '',
                                                    upazila: '',
                                                    union: '',
                                                }));
                                            }}
                                            className="border-gray-300 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden"
                                        >
                                            <option value="">Select</option>
                                            {divisions.map((div) => (
                                                <option key={div} value={div}>
                                                    {div}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.division && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.division}
                                            </p>
                                        )}
                                    </div>

                                    {/* District */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            District
                                        </label>
                                        <select
                                            value={data.district}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setData((prev) => ({
                                                    ...prev,
                                                    district: val,
                                                    upazila: '',
                                                    union: '',
                                                }));
                                            }}
                                            disabled={!data.division}
                                            className="border-slate-855 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden disabled:bg-gray-100 disabled:opacity-40"
                                        >
                                            <option value="">Select</option>
                                            {districts.map((dist) => (
                                                <option key={dist} value={dist}>
                                                    {dist}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.district && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.district}
                                            </p>
                                        )}
                                    </div>

                                    {/* Upazila */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            Upazila
                                        </label>
                                        <select
                                            value={data.upazila}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setData((prev) => ({
                                                    ...prev,
                                                    upazila: val,
                                                    union: '',
                                                }));
                                            }}
                                            disabled={!data.district}
                                            className="border-slate-855 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden disabled:bg-gray-100 disabled:opacity-40"
                                        >
                                            <option value="">Select</option>
                                            {upazilas.map((up) => (
                                                <option key={up} value={up}>
                                                    {up}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.upazila && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.upazila}
                                            </p>
                                        )}
                                    </div>

                                    {/* Union */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            Union
                                        </label>
                                        <select
                                            value={data.union}
                                            onChange={(e) =>
                                                setData('union', e.target.value)
                                            }
                                            disabled={!data.upazila}
                                            className="border-slate-855 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden disabled:bg-gray-100 disabled:opacity-40"
                                        >
                                            <option value="">Select</option>
                                            {unions.map((un) => (
                                                <option key={un} value={un}>
                                                    {un}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.union && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.union}
                                            </p>
                                        )}
                                    </div>

                                    {/* Sector */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            Sector
                                        </label>
                                        <select
                                            value={data.sector}
                                            onChange={(e) =>
                                                setData(
                                                    'sector',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-gray-300 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden"
                                        >
                                            <option value="">Select</option>
                                            {SECTOR_OPTIONS.map((sec) => (
                                                <option key={sec} value={sec}>
                                                    {sec}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.sector && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.sector}
                                            </p>
                                        )}
                                    </div>

                                    {/* Plinth Level */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            Plinth Level (in meter)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={data.plinth_level}
                                            onChange={(e) =>
                                                setData(
                                                    'plinth_level',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Select"
                                            className="border-gray-300 placeholder-gray-400 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden"
                                        />
                                        {errors.plinth_level && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.plinth_level}
                                            </p>
                                        )}
                                    </div>

                                    {/* Select Hazard (Target Raster Layer) */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            Select Hazard
                                        </label>
                                        <select
                                            value={data.raster_layer_id}
                                            onChange={(e) =>
                                                setData(
                                                    'raster_layer_id',
                                                    e.target.value,
                                                )
                                            }
                                            className="border-gray-300 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden"
                                            required
                                        >
                                            <option value="">Select</option>
                                            {rasterLayers.map((layer) => (
                                                <option
                                                    key={layer.id}
                                                    value={layer.id}
                                                >
                                                    {layer.layer_name} (
                                                    {layer.projection})
                                                </option>
                                            ))}
                                        </select>
                                        {errors.raster_layer_id && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.raster_layer_id}
                                            </p>
                                        )}
                                    </div>

                                    {/* Upload file */}
                                    <div>
                                        <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                            Upload file
                                        </label>
                                        <div
                                            onClick={() =>
                                                fileInputRef.current?.click()
                                            }
                                            className="relative flex h-[38px] w-full cursor-pointer items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 transition-colors hover:border-indigo-500"
                                        >
                                            <span
                                                className={
                                                    data.vector_file
                                                        ? 'truncate pr-2 font-medium text-gray-900'
                                                        : 'text-gray-400'
                                                }
                                            >
                                                {data.vector_file
                                                    ? data.vector_file.name
                                                    : 'Select'}
                                            </span>
                                            <svg
                                                className="text-slate-505 h-4 w-4 flex-shrink-0"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.5"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                                                />
                                            </svg>
                                            <input
                                                type="file"
                                                ref={fileInputRef}
                                                onChange={(e) =>
                                                    setData(
                                                        'vector_file',
                                                        e.target.files
                                                            ? e.target.files[0]
                                                            : null,
                                                    )
                                                }
                                                accept=".zip,.kml,.geojson,.json"
                                                className="hidden"
                                                required={!activeAnalysis}
                                            />
                                        </div>
                                        {errors.vector_file && (
                                            <p className="text-3xs mt-1 text-red-400">
                                                {errors.vector_file}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Project Name and Description Card */}
                            <div className="space-y-6 rounded-xl border border-gray-200 bg-gray-100 p-6 shadow-lg backdrop-blur-md md:p-8">
                                {/* Project Name */}
                                <div>
                                    <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                        Project Name
                                    </label>
                                    <input
                                        type="text"
                                        value={data.name}
                                        onChange={(e) =>
                                            setData('name', e.target.value)
                                        }
                                        placeholder="Select"
                                        className="border-gray-300 placeholder-gray-400 h-[38px] w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden"
                                        required
                                    />
                                    {errors.name && (
                                        <p className="text-3xs mt-1 text-red-400">
                                            {errors.name}
                                        </p>
                                    )}
                                </div>

                                {/* Description */}
                                <div>
                                    <label className="text-2xs mb-1.5 block font-semibold tracking-wide text-gray-600 uppercase">
                                        Description
                                    </label>
                                    <textarea
                                        value={data.description}
                                        onChange={(e) =>
                                            setData(
                                                'description',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Write"
                                        rows={4}
                                        className="border-gray-300 placeholder-gray-400 w-full rounded-lg border bg-white px-3 py-2 text-xs text-gray-900 transition-colors focus:border-indigo-500 focus:outline-hidden"
                                    />
                                    {errors.description && (
                                        <p className="text-3xs mt-1 text-red-400">
                                            {errors.description}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Action Buttons Container */}
                            <div className="bg-gray-100 flex items-center justify-center gap-4 rounded-xl border border-gray-200 p-4 shadow-lg backdrop-blur-md">
                                {/* Cancel */}
                                <button
                                    type="button"
                                    onClick={handleCancel}
                                    className="bg-red-955/15 flex cursor-pointer items-center justify-center rounded-lg border border-red-500/20 px-6 py-2.5 text-xs font-bold text-red-400 shadow-xs transition-colors hover:bg-red-500/20"
                                >
                                    <svg
                                        className="mr-2 h-4 w-4"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2.5}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M6 18L18 6M6 6l12 12"
                                        />
                                    </svg>
                                    Clear
                                </button>

                                {/* Generate Report */}
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="flex cursor-pointer items-center justify-center rounded-lg bg-emerald-500 px-6 py-2.5 text-xs font-bold text-slate-950 shadow-xs transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {processing ? (
                                        <>
                                            <svg
                                                className="text-slate-955 mr-2 h-4 w-4 animate-spin"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                            >
                                                <circle
                                                    className="opacity-25"
                                                    cx="12"
                                                    cy="12"
                                                    r="10"
                                                    stroke="currentColor"
                                                    strokeWidth="4"
                                                />
                                                <path
                                                    className="opacity-75"
                                                    fill="currentColor"
                                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                                />
                                            </svg>
                                            Generating Report...
                                        </>
                                    ) : (
                                        <>
                                            <svg
                                                className="mr-2 h-4 w-4"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                                strokeWidth={2.5}
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                                />
                                            </svg>
                                            Generate Report
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer className="text-3xs border-t border-slate-900 py-6 text-center font-sans text-gray-500">
                Copyright &copy; 2026 Ministry of Planning, Bangladesh. All
                Rights Reserved. Designed & Developed By Dream71 | GP2D
            </footer>
        </div>
    );
}
