import { Head } from '@inertiajs/react';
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

interface RasterLayer {
    id: number;
    layer_name: string;
    file_path: string;
    file_size: number;
    projection: string;
    bounding_box: any;
    created_at: string;
}

interface Props {
    rasterLayers: RasterLayer[];
    gisServiceUrl: string;
}

interface TileLayerConfig {
    id: string;
    name: string;
    url: string;
    attribution: string;
    isCustom?: boolean;
}

interface OverlayConfig extends TileLayerConfig {
    visible: boolean;
    opacity: number;
}

// Pre-configured high-quality base maps
const BASE_MAPS: TileLayerConfig[] = [
    {
        id: 'osm',
        name: 'OpenStreetMap (Standard)',
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
    {
        id: 'esri-satellite',
        name: 'Esri World Imagery (Satellite)',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution:
            'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    },
    {
        id: 'carto-dark',
        name: 'CartoDB Dark Matter',
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    },
    {
        id: 'opentopo',
        name: 'OpenTopoMap (Topographic)',
        url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
        attribution:
            'Kartendaten: &copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende, SRTM | Kartendarstellung: &copy; <a href="http://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)',
    },
];

// Pre-configured overlays
const PRE_CONFIGURED_OVERLAYS: OverlayConfig[] = [
    {
        id: 'carto-labels',
        name: 'CartoDB Reference Labels',
        url: 'https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png',
        attribution: '&copy; CARTO',
        visible: false,
        opacity: 0.9,
    },
    {
        id: 'waymarked-trails',
        name: 'Waymarked Hiking Trails',
        url: 'https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png',
        attribution: 'Map &copy; Waymarked Trails',
        visible: false,
        opacity: 0.8,
    },
];

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) {
        return '0 Bytes';
    }

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

export default function MapViewsIndex({ rasterLayers, gisServiceUrl }: Props) {
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const baseLayerRef = useRef<L.TileLayer | null>(null);
    const overlayLayersRef = useRef<{ [id: string]: L.TileLayer }>({});
    const rasterPolygonsRef = useRef<{ [id: number]: L.GeoJSON }>({});
    const rasterTileLayersRef = useRef<{ [id: number]: L.TileLayer }>({});

    // Map States
    const [activeBaseMapId, setActiveBaseMapId] = useState<string>('osm');
    const [overlays, setOverlays] = useState<OverlayConfig[]>(() => {
        const preconfigured = PRE_CONFIGURED_OVERLAYS;

        try {
            const saved = localStorage.getItem('drip_custom_overlays');

            if (saved) {
                const parsed: OverlayConfig[] = JSON.parse(saved);
                const preconfiguredFiltered = preconfigured.filter(
                    (p) => !p.isCustom,
                );

                return [
                    ...preconfiguredFiltered,
                    ...parsed.map((c) => ({ ...c, isCustom: true })),
                ];
            }
        } catch (e) {
            console.error(
                'Failed to load custom overlays from localStorage:',
                e,
            );
        }

        return preconfigured;
    });

    const [activeRasterLayerIds, setActiveRasterLayerIds] = useState<number[]>(
        [],
    );

    // Custom Layer Form State
    const [showCustomForm, setShowCustomForm] = useState(false);
    const [customName, setCustomName] = useState('');
    const [customUrl, setCustomUrl] = useState('');
    const [customAttribution, setCustomAttribution] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    // Live Map Coordinates State
    const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
        lat: 20.0,
        lng: 0.0,
    });
    const [mapZoom, setMapZoom] = useState<number>(2);

    // Save custom overlay layers to localStorage when they change
    const saveCustomOverlays = (updatedOverlays: OverlayConfig[]) => {
        try {
            const customs = updatedOverlays.filter((o) => o.isCustom);
            localStorage.setItem(
                'drip_custom_overlays',
                JSON.stringify(customs),
            );
        } catch (e) {
            console.error('Failed to save custom overlays to localStorage:', e);
        }
    };

    // Initialize Leaflet Map
    useEffect(() => {
        if (!mapContainerRef.current || mapRef.current) {
            return;
        }

        const map = L.map(mapContainerRef.current, {
            zoomControl: false, // Custom position Zoom control
        }).setView([23.685, 90.356], 7);

        mapRef.current = map;

        // Add standard zoom control at top-right
        L.control.zoom({ position: 'topright' }).addTo(map);

        // Update coordinates state when map moves/zooms
        const updateMapState = () => {
            const center = map.getCenter();
            setMapCenter({ lat: center.lat, lng: center.lng });
            setMapZoom(map.getZoom());
        };

        map.on('moveend', updateMapState);
        map.on('zoomend', updateMapState);

        // Zoom map to cover bounding boxes of raster layers if they exist
        if (rasterLayers.length > 0) {
            const group = new L.FeatureGroup();
            rasterLayers.forEach((layer) => {
                if (layer.bounding_box) {
                    try {
                        const geojsonLayer = L.geoJSON(layer.bounding_box);
                        group.addLayer(geojsonLayer);
                    } catch (err) {
                        console.error(
                            'Failed to parse bounding box for bounds group:',
                            err,
                        );
                    }
                }
            });

            if (group.getLayers().length > 0) {
                map.fitBounds(group.getBounds(), { padding: [40, 40] });
            }
        }

        return () => {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, [rasterLayers]);

    // Handle Base Map switches
    useEffect(() => {
        if (!mapRef.current) {
            return;
        }

        if (baseLayerRef.current) {
            mapRef.current.removeLayer(baseLayerRef.current);
        }

        const selectedBase = BASE_MAPS.find((m) => m.id === activeBaseMapId);

        if (selectedBase) {
            baseLayerRef.current = L.tileLayer(selectedBase.url, {
                attribution: selectedBase.attribution,
                maxZoom: 19,
                noWrap: true,
            }).addTo(mapRef.current);
        }
    }, [activeBaseMapId]);

    // Handle Overlays (Preconfigured and Custom)
    useEffect(() => {
        if (!mapRef.current) {
            return;
        }

        overlays.forEach((overlay) => {
            const layerInstance = overlayLayersRef.current[overlay.id];

            if (overlay.visible) {
                if (layerInstance) {
                    layerInstance.setOpacity(overlay.opacity);
                } else {
                    const newLayer = L.tileLayer(overlay.url, {
                        attribution: overlay.attribution,
                        opacity: overlay.opacity,
                        maxZoom: 19,
                    }).addTo(mapRef.current!);
                    overlayLayersRef.current[overlay.id] = newLayer;
                }
            } else {
                if (layerInstance) {
                    mapRef.current!.removeLayer(layerInstance);
                    delete overlayLayersRef.current[overlay.id];
                }
            }
        });
    }, [overlays]);

    // Handle Raster Layer Geometries and Tile Overlays
    useEffect(() => {
        const map = mapRef.current;

        if (!map) {
            return;
        }

        rasterLayers.forEach((layer) => {
            const isChecked = activeRasterLayerIds.includes(layer.id);
            const polygonInstance = rasterPolygonsRef.current[layer.id];
            const tileInstance = rasterTileLayersRef.current[layer.id];

            if (isChecked) {
                // 1. Draw boundary polygon outline
                // if (!polygonInstance && layer.bounding_box) {
                //     try {
                //         const geojsonLayer = L.geoJSON(layer.bounding_box, {
                //             style: {
                //                 color: '#6366f1', // Indigo 500
                //                 weight: 2.5,
                //                 fillColor: '#818cf8', // Indigo 400
                //                 fillOpacity: 0.15,
                //                 dashArray: '4, 4',
                //             },
                //         }).addTo(map);

                //         const popupHtml = `
                //             <div class="p-2 min-w-48 font-sans">
                //                 <h3 class="font-bold text-slate-900 dark:text-white text-sm border-b pb-1 mb-1.5">${layer.layer_name}</h3>
                //                 <div class="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                //                     <div><span class="font-semibold text-slate-700 dark:text-slate-200">Size:</span> ${formatBytes(layer.file_size)}</div>
                //                     <div><span class="font-semibold text-slate-700 dark:text-slate-200">Projection:</span> ${layer.projection}</div>
                //                     <div><span class="font-semibold text-slate-700 dark:text-slate-200">Uploaded:</span> ${new Date(layer.created_at).toLocaleDateString()}</div>
                //                 </div>
                //                 <div class="mt-2.5 text-right">
                //                     <a href="/raster-layers/${layer.id}/download" class="inline-flex items-center px-2 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded transition-colors" target="_blank">
                //                         Download Raster
                //                     </a>
                //                 </div>
                //             </div>
                //         `;

                //         geojsonLayer.bindPopup(popupHtml);
                //         rasterPolygonsRef.current[layer.id] = geojsonLayer;
                //     } catch (e) {
                //         console.error('Failed to render bounding box on map:', e);
                //     }
                // }

                // 2. Draw raster tile overlay
                if (!tileInstance && layer.file_path && gisServiceUrl) {
                    try {
                        const filename = layer.file_path.split('/').pop() || '';
                        const cleanUrl = gisServiceUrl.replace(/\/$/, '');
                        const tileUrl = `${cleanUrl}/raster/tiles/${filename}/{z}/{x}/{y}.png`;

                        const newTileLayer = L.tileLayer(tileUrl, {
                            maxZoom: 19,
                            opacity: 0.8,
                        }).addTo(map);

                        rasterTileLayersRef.current[layer.id] = newTileLayer;
                    } catch (e) {
                        console.error('Failed to render raster tiles:', e);
                    }
                }
            } else {
                // Remove boundary polygon
                if (polygonInstance) {
                    map.removeLayer(polygonInstance);
                    delete rasterPolygonsRef.current[layer.id];
                }

                // Remove tile layer
                if (tileInstance) {
                    map.removeLayer(tileInstance);
                    delete rasterTileLayersRef.current[layer.id];
                }
            }
        });
    }, [activeRasterLayerIds, rasterLayers, gisServiceUrl]);

    // Zoom Map to a specific Raster Layer
    const zoomToRasterLayer = (layer: RasterLayer) => {
        const map = mapRef.current;

        if (!map || !layer.bounding_box) {
            return;
        }

        try {
            const geojsonLayer = L.geoJSON(layer.bounding_box);
            map.fitBounds(geojsonLayer.getBounds(), {
                padding: [50, 50],
                maxZoom: 16,
            });

            // Automatically check and show it if not already shown
            if (!activeRasterLayerIds.includes(layer.id)) {
                setActiveRasterLayerIds((prev) => [...prev, layer.id]);
            }
        } catch (e) {
            console.error('Failed to fly map to raster layer bounds:', e);
        }
    };

    // Toggle Overlay Visibility
    const toggleOverlayVisibility = (id: string) => {
        setOverlays((prev) =>
            prev.map((o) => (o.id === id ? { ...o, visible: !o.visible } : o)),
        );
    };

    // Update Overlay Opacity
    const updateOverlayOpacity = (id: string, value: number) => {
        setOverlays((prev) =>
            prev.map((o) => (o.id === id ? { ...o, opacity: value } : o)),
        );
    };

    // Toggle Raster Layer Selection
    const toggleRasterLayer = (id: number) => {
        setActiveRasterLayerIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
    };

    // Handle Custom Layer Form Submission
    const handleAddCustomLayer = (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);

        if (!customName.trim() || !customUrl.trim()) {
            setFormError('Name and Tile URL are required.');

            return;
        }

        // Validate basic URL structure and {x} {y} {z} presence
        if (
            !customUrl.includes('{z}') ||
            !customUrl.includes('{x}') ||
            !customUrl.includes('{y}')
        ) {
            setFormError(
                'URL must contain {z}, {x}, and {y} coordinate tokens.',
            );

            return;
        }

        const newId = 'custom_' + Date.now();
        const newLayer: OverlayConfig = {
            id: newId,
            name: customName.trim(),
            url: customUrl.trim(),
            attribution: customAttribution.trim(),
            visible: true,
            opacity: 0.8,
            isCustom: true,
        };

        const updated = [...overlays, newLayer];
        setOverlays(updated);
        saveCustomOverlays(updated);

        // Reset Form
        setCustomName('');
        setCustomUrl('');
        setCustomAttribution('');
        setShowCustomForm(false);
    };

    // Remove a Custom Layer
    const removeCustomLayer = (id: string) => {
        const layerInstance = overlayLayersRef.current[id];

        if (layerInstance && mapRef.current) {
            mapRef.current.removeLayer(layerInstance);
            delete overlayLayersRef.current[id];
        }

        const updated = overlays.filter((o) => o.id !== id);
        setOverlays(updated);
        saveCustomOverlays(updated);
    };

    return (
        <div className="flex min-h-screen flex-col overflow-hidden bg-gray-50 font-sans text-gray-900">
            <Head title="Interactive Map Viewer" />
            <Navbar />

            <div className="flex h-[calc(100vh-4rem)] w-screen flex-1 overflow-hidden">
                {/* Sidebar Control Panel */}
                <aside className="relative z-20 flex w-80 shrink-0 flex-col bg-white shadow-[2px_0_10px_rgba(0,0,0,0.1)]">
                    {/* Header Tabs */}
                    <div className="flex border-b border-gray-200">
                        <div className="cursor-pointer border-b-2 border-[#00A859] px-4 py-3 text-sm font-semibold text-[#00A859]">
                            Overall Risk
                        </div>
                    </div>

                    {/* Sidebar Scrollable Body */}
                    <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
                        {/* SELECT MAP TYPE Section */}
                        <div className="space-y-2">
                            <label className="text-[11px] font-bold tracking-wider text-gray-500 uppercase">
                                Select Map Type
                            </label>
                            <div className="relative">
                                <select className="w-full appearance-none rounded-md border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-400 focus:border-[#00A859] focus:ring-1 focus:ring-[#00A859] focus:outline-none">
                                    <option value="" disabled selected>
                                        Select Map Type
                                    </option>
                                    <option value="risk">Risk Map</option>
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M19 9l-7 7-7-7"
                                        ></path>
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* Location Section */}
                        <div className="space-y-2">
                            <label className="text-[12px] font-bold tracking-wide text-gray-700">
                                Location
                            </label>

                            <div className="relative">
                                <select className="w-full appearance-none rounded-md border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-400 focus:border-[#00A859] focus:ring-1 focus:ring-[#00A859] focus:outline-none">
                                    <option value="" disabled selected>
                                        Select Division
                                    </option>
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M19 9l-7 7-7-7"
                                        ></path>
                                    </svg>
                                </div>
                            </div>

                            <div className="relative">
                                <select className="w-full appearance-none rounded-md border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-400 focus:border-[#00A859] focus:ring-1 focus:ring-[#00A859] focus:outline-none">
                                    <option value="" disabled selected>
                                        Select District
                                    </option>
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M19 9l-7 7-7-7"
                                        ></path>
                                    </svg>
                                </div>
                            </div>

                            <div className="relative">
                                <select className="w-full appearance-none rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-400 focus:outline-none">
                                    <option value="" disabled selected>
                                        Select a district first
                                    </option>
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-300">
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M19 9l-7 7-7-7"
                                        ></path>
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* Hazard Section */}
                        <div className="space-y-3">
                            <label className="text-[11px] font-bold tracking-wider text-gray-500 uppercase">
                                Hazard
                            </label>

                            <div className="relative">
                                <select className="w-full appearance-none rounded-md border border-gray-200 bg-white px-3 py-2.5 pl-8 text-sm text-gray-500 focus:border-[#00A859] focus:ring-1 focus:ring-[#00A859] focus:outline-none">
                                    <option value="" disabled selected>
                                        Add New Hazard...
                                    </option>
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                                    <span className="mb-1 text-lg leading-none font-light">
                                        +
                                    </span>
                                </div>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M19 9l-7 7-7-7"
                                        ></path>
                                    </svg>
                                </div>
                            </div>

                            <div className="space-y-3 pt-2">
                                {/* Fluvial Flood */}
                                <div className="flex flex-col space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-3 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center space-x-3">
                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                                                <svg
                                                    className="h-4 w-4"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth="2"
                                                        d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"
                                                    ></path>
                                                </svg>
                                            </div>
                                            <div>
                                                <h4 className="text-sm leading-tight font-semibold text-gray-800">
                                                    Fluvial Flood
                                                </h4>
                                                <p className="text-[11px] text-gray-400">
                                                    Active Mapping
                                                </p>
                                            </div>
                                        </div>
                                        <button className="text-red-400 hover:text-red-600">
                                            <svg
                                                className="h-4 w-4"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth="2"
                                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                ></path>
                                            </svg>
                                        </button>
                                    </div>
                                </div>

                                {/* Cyclone Intensity */}
                                <div className="flex flex-col space-y-3 rounded-xl border border-gray-100 bg-white p-3 shadow-sm shadow-gray-200">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center space-x-3">
                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-50 text-orange-500">
                                                <svg
                                                    className="h-4 w-4"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth="2"
                                                        d="M14.752 11.168l-3.197-2.132A4 4 0 002 9.259V12a4 4 0 004 4h12M14.752 11.168l-3.197 2.132M14.752 11.168V4a2 2 0 10-4 0v5.868M19 12h2"
                                                    ></path>
                                                </svg>
                                            </div>
                                            <div>
                                                <h4 className="text-sm leading-tight font-semibold text-gray-800">
                                                    Cyclone Intensity
                                                </h4>
                                                <p className="text-[11px] text-gray-400">
                                                    Wind Speed Analysis
                                                </p>
                                            </div>
                                        </div>
                                        <button className="text-red-400 hover:text-red-600">
                                            <svg
                                                className="h-4 w-4"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth="2"
                                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                ></path>
                                            </svg>
                                        </button>
                                    </div>
                                    <div className="border-t border-gray-100 pt-2">
                                        <label className="mb-1.5 block text-[10px] font-bold tracking-wider text-gray-400 uppercase">
                                            Return Period
                                        </label>
                                        <div className="relative">
                                            <select className="w-full appearance-none rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 focus:outline-none">
                                                <option value="50">
                                                    50-year period
                                                </option>
                                            </select>
                                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center space-x-1 pr-2">
                                                <span className="text-[10px] text-gray-300">
                                                    ✕
                                                </span>
                                                <svg
                                                    className="h-3 w-3 text-gray-400"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth="2"
                                                        d="M19 9l-7 7-7-7"
                                                    ></path>
                                                </svg>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Earthquake Seismic */}
                                <div className="flex flex-col space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-3 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center space-x-3">
                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                                                <svg
                                                    className="h-4 w-4"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth="2"
                                                        d="M13 10V3L4 14h7v7l9-11h-7z"
                                                    ></path>
                                                </svg>
                                            </div>
                                            <div>
                                                <h4 className="text-sm leading-tight font-semibold text-gray-800">
                                                    Earthquake Seis...
                                                </h4>
                                                <p className="text-[11px] text-gray-400">
                                                    Zone mapping active
                                                </p>
                                            </div>
                                        </div>
                                        <button className="text-red-400 hover:text-red-600">
                                            <svg
                                                className="h-4 w-4"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth="2"
                                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                ></path>
                                            </svg>
                                        </button>
                                    </div>
                                </div>

                                {/* River Bank Erosion */}
                                <div className="flex flex-col space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-3 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center space-x-3">
                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 text-teal-500">
                                                <svg
                                                    className="h-4 w-4"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth="2"
                                                        d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                                                    ></path>
                                                </svg>
                                            </div>
                                            <div>
                                                <h4 className="text-sm leading-tight font-semibold text-gray-800">
                                                    River Bank Erosi...
                                                </h4>
                                                <p className="text-[11px] text-gray-400">
                                                    Annual prediction m...
                                                </p>
                                            </div>
                                        </div>
                                        <button className="text-red-400 hover:text-red-600">
                                            <svg
                                                className="h-4 w-4"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth="2"
                                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                ></path>
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Administrative Boundary Section */}
                        <div className="space-y-3 pt-2">
                            <label className="text-[11px] font-bold tracking-wider text-gray-500 uppercase">
                                Administrative Boundary
                            </label>

                            <div className="space-y-3">
                                {rasterLayers.map((layer) => {
                                    const isActive = activeRasterLayerIds.includes(layer.id);
                                    return (
                                        <div key={layer.id} className="flex items-center justify-between">
                                            <div className="flex items-center space-x-2">
                                                <div className="h-2.5 w-2.5 rounded-sm bg-[#006A4E]"></div>
                                                <span className="text-xs text-gray-700">
                                                    {layer.layer_name}
                                                </span>
                                            </div>
                                            <div 
                                                className={`relative h-4 w-8 cursor-pointer rounded-full transition-colors ${isActive ? 'bg-[#00A859]' : 'bg-gray-200'}`}
                                                onClick={() => toggleRasterLayer(layer.id)}
                                            >
                                                <div className={`absolute top-[1px] h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-all ${isActive ? 'left-[18px]' : 'left-[2px]'}`}></div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Scrollbar decorative element to match the screenshot layout */}
                    <div className="absolute top-0 right-0 bottom-0 z-30 w-[6px] border-l border-gray-200 bg-gray-100">
                        <div className="absolute top-0 right-0 mt-1 h-0 w-0 border-r-[3px] border-b-[4px] border-l-[3px] border-r-transparent border-b-gray-400 border-l-transparent"></div>
                        <div className="absolute top-10 right-[1px] bottom-20 w-1 rounded-full bg-gray-300"></div>
                        <div className="absolute right-0 bottom-0 mb-1 h-0 w-0 border-t-[4px] border-r-[3px] border-l-[3px] border-t-gray-400 border-r-transparent border-l-transparent"></div>
                    </div>
                </aside>

                {/* Main Full-Screen Map Container */}
                <main className="relative z-10 flex-1">
                    <div
                        ref={mapContainerRef}
                        className="h-full w-full bg-gray-100"
                    />
                </main>
            </div>
        </div>
    );
}
