import { Head, useForm, router } from '@inertiajs/react';
import React, { useState, useRef, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import {
    download,
    destroy,
    update,
    process as processLayerRoute,
} from '@/routes/raster-layers';

interface RasterLayer {
    id: number;
    layer_name: string;
    file_path: string;
    file_size: number;
    projection: string;
    bounding_box: any;
    created_at: string;
    updated_at: string;
}

interface Props {
    layers: RasterLayer[];
    errors: {
        file?: string;
        layer_name?: string;
        process?: string;
        [key: string]: string | undefined;
    };
}

// Helper to format file size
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

// Helper to format relative date
const formatRelativeDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) {
        return 'Just now';
    }

    if (diffMins < 60) {
        return `${diffMins}m ago`;
    }

    if (diffHours < 24) {
        return `${diffHours}h ago`;
    }

    if (diffDays === 1) {
        return 'Yesterday';
    }

    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

export default function RasterLayersIndex({ layers, errors }: Props) {
    // File upload form state
    const {
        data,
        setData,
        post,
        processing,
        errors: formErrors,
        progress,
        reset,
    } = useForm<{
        file: File | null;
        layer_name: string;
    }>({
        file: null,
        layer_name: '',
    });

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [dragActive, setDragActive] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);

    // Renaming state
    const [editingLayerId, setEditingLayerId] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [isRenaming, setIsRenaming] = useState(false);

    // Deletion confirmation state
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

    // Processing state
    const [processingLayerId, setProcessingLayerId] = useState<number | null>(
        null,
    );

    // Process boundaries/metadata manually
    const handleProcess = (layerId: number) => {
        setProcessingLayerId(layerId);
        router.post(
            processLayerRoute.url({ rasterLayer: layerId }),
            {},
            {
                onFinish: () => {
                    setProcessingLayerId(null);
                },
            },
        );
    };

    // Handle drag events
    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    // Process selected file
    const processFile = (file: File) => {
        setUploadError(null);

        // Check extension
        const extension = file.name.split('.').pop()?.toLowerCase();

        if (extension !== 'tif' && extension !== 'tiff') {
            setUploadError('Only GeoTIFF (.tif, .tiff) files are supported.');

            return;
        }

        // Check file size (50MB limit)
        if (file.size > 1024 * 1024 * 1024) {
            setUploadError('File is too large. Maximum upload size is 1GB.');

            return;
        }

        setData((prev) => ({
            ...prev,
            file: file,
            layer_name: prev.layer_name || file.name.replace(/\.[^/.]+$/, ''), // default layer name to filename
        }));
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            processFile(e.dataTransfer.files[0]);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            processFile(e.target.files[0]);
        }
    };

    // Form submit
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!data.file) {
            return;
        }

        post('/raster-layers', {
            onSuccess: () => {
                reset();

                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
            },
        });
    };

    // Rename submit
    const handleRename = (layerId: number) => {
        if (!editName.trim()) {
            return;
        }

        setIsRenaming(true);
        router.put(
            update.url({ rasterLayer: layerId }),
            {
                layer_name: editName.trim(),
            },
            {
                onSuccess: () => {
                    setEditingLayerId(null);
                    setIsRenaming(false);
                },
                onError: () => {
                    setIsRenaming(false);
                },
            },
        );
    };

    // Delete submit
    const handleDelete = (layerId: number) => {
        router.delete(destroy.url({ rasterLayer: layerId }), {
            onSuccess: () => {
                setConfirmDeleteId(null);
            },
        });
    };

    // Cancel edit on Escape press
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setEditingLayerId(null);
                setConfirmDeleteId(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    return (
        <div className="flex min-h-screen flex-col bg-slate-50 transition-colors duration-300 dark:bg-[#0a0a0a] dark:text-[#EDEDEC]">
            <Head title="Raster Layers" />
            <Navbar />

            <div className="flex-1 p-6 font-sans text-slate-900 lg:p-12">
                <div className="mx-auto max-w-7xl">
                    {/* Header */}
                    <div className="mb-10 flex flex-col border-b border-slate-200 pb-6 md:flex-row md:items-center md:justify-between dark:border-[#1E1E1E]">
                        <div>
                            <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-600 uppercase dark:text-amber-500">
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={2.5}
                                    stroke="currentColor"
                                    className="h-3.5 w-3.5"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M2.25 15a4.5 4.5 0 0 0 4.5 4.5H18a3.75 3.75 0 0 0 1.333-7.294 8.25 8.25 0 0 0-14.733-4.156A4.5 4.5 0 0 0 2.25 15Z"
                                    />
                                </svg>
                                Spatial Data Manager
                            </div>
                            <h1 className="bg-linear-to-r from-slate-900 to-slate-700 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent lg:text-4xl dark:from-white dark:to-[#A1A09A]">
                                Raster Layers
                            </h1>
                            <p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-[#A1A09A]">
                                Upload and manage GeoTIFF file layers.
                                Projection alignment and boundary polygons will
                                be computed in the background after the layer is
                                added.
                            </p>
                        </div>
                        <div className="mt-4 md:mt-0">
                            <a
                                href="/"
                                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all hover:bg-slate-50 dark:border-[#3E3E3A] dark:bg-[#161615] dark:text-[#EDEDEC] dark:hover:bg-[#1E1E1D]"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={2}
                                    stroke="currentColor"
                                    className="h-4 w-4"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"
                                    />
                                </svg>
                                Back to Home
                            </a>
                        </div>
                    </div>

                    {/* Main Layout Grid */}
                    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                        {/* Left Column: Upload Dropzone Card */}
                        <div className="lg:col-span-1">
                            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-[#1e1e1e] dark:bg-[#161615]">
                                <h2 className="mb-4 text-lg font-bold text-slate-800 dark:text-white">
                                    Upload GeoTIFF File
                                </h2>

                                <form
                                    onSubmit={handleSubmit}
                                    className="space-y-4"
                                >
                                    {/* Dropzone Container */}
                                    <div
                                        onDragEnter={handleDrag}
                                        onDragOver={handleDrag}
                                        onDragLeave={handleDrag}
                                        onDrop={handleDrop}
                                        onClick={() =>
                                            fileInputRef.current?.click()
                                        }
                                        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
                                            dragActive
                                                ? 'border-amber-500 bg-amber-50/30 dark:border-amber-400 dark:bg-amber-950/10'
                                                : 'border-slate-300 hover:border-slate-400 dark:border-[#3E3E3A] dark:hover:border-[#5C5C57]'
                                        }`}
                                    >
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            className="hidden"
                                            accept=".tif,.tiff"
                                            onChange={handleFileChange}
                                            disabled={processing}
                                        />

                                        {/* Upload Icon with Pulse on Dragover */}
                                        <div
                                            className={`mb-3 rounded-full bg-slate-100 p-3 text-slate-500 transition-transform duration-200 group-hover:scale-105 dark:bg-[#1C1C1A] dark:text-[#A1A09A] ${
                                                dragActive
                                                    ? 'animate-bounce text-amber-500 dark:text-amber-400'
                                                    : ''
                                            }`}
                                        >
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={1.5}
                                                stroke="currentColor"
                                                className="h-8 w-8"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z"
                                                />
                                            </svg>
                                        </div>

                                        <p className="text-sm font-medium text-slate-700 dark:text-[#EDEDEC]">
                                            Drag & drop your file here, or{' '}
                                            <span className="text-amber-600 group-hover:underline dark:text-amber-500">
                                                browse
                                            </span>
                                        </p>
                                        <p className="mt-1 text-xs text-slate-400 dark:text-[#8E8D88]">
                                            Supports GeoTIFF (.tif, .tiff) up to
                                            1GB
                                        </p>
                                    </div>

                                    {/* Upload Error Alert */}
                                    {(uploadError || formErrors.file) && (
                                        <div className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-600 dark:border-red-900/30 dark:bg-red-950/20 dark:text-red-400">
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={2}
                                                stroke="currentColor"
                                                className="mt-0.5 h-4 w-4 shrink-0"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                                                />
                                            </svg>
                                            <div>
                                                {uploadError || formErrors.file}
                                            </div>
                                        </div>
                                    )}

                                    {/* Selected File Details */}
                                    {data.file && (
                                        <div className="space-y-4 rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-[#1C1C1A] dark:bg-[#161615]">
                                            <div className="flex items-center gap-3">
                                                <div className="rounded-lg bg-amber-100/80 p-2.5 text-amber-700 dark:bg-[#341d0b] dark:text-amber-400">
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        fill="none"
                                                        viewBox="0 0 24 24"
                                                        strokeWidth={1.5}
                                                        stroke="currentColor"
                                                        className="h-6 w-6"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
                                                        />
                                                    </svg>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-white">
                                                        {data.file.name}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400 dark:text-[#8E8D88]">
                                                        {formatBytes(
                                                            data.file.size,
                                                        )}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        reset();

                                                        if (
                                                            fileInputRef.current
                                                        ) {
                                                            fileInputRef.current.value =
                                                                '';
                                                        }
                                                    }}
                                                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-[#1E1E1D] dark:hover:text-white"
                                                    title="Remove file"
                                                >
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        fill="none"
                                                        viewBox="0 0 24 24"
                                                        strokeWidth={2}
                                                        stroke="currentColor"
                                                        className="h-4 w-4"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            d="M6 18 18 6M6 6l12 12"
                                                        />
                                                    </svg>
                                                </button>
                                            </div>

                                            {/* Layer Name Customization */}
                                            <div>
                                                <label
                                                    htmlFor="layer_name"
                                                    className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-[#8E8D88]"
                                                >
                                                    Custom Layer Name (Optional)
                                                </label>
                                                <input
                                                    type="text"
                                                    id="layer_name"
                                                    value={data.layer_name}
                                                    onChange={(e) =>
                                                        setData(
                                                            'layer_name',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Enter a custom name"
                                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 ring-offset-white transition-all outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-[#3E3E3A] dark:bg-[#121211] dark:text-white dark:focus:border-amber-500"
                                                    disabled={processing}
                                                />
                                                {formErrors.layer_name && (
                                                    <p className="mt-1 text-xs text-red-500">
                                                        {formErrors.layer_name}
                                                    </p>
                                                )}
                                            </div>

                                            {/* Progress bar */}
                                            {progress && (
                                                <div className="space-y-1">
                                                    <div className="flex justify-between text-[10px] text-slate-400">
                                                        <span>
                                                            Uploading file...
                                                        </span>
                                                        <span>
                                                            {
                                                                progress.percentage
                                                            }
                                                            %
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#282826]">
                                                        <div
                                                            className="h-full rounded-full bg-amber-500 transition-all duration-150"
                                                            style={{
                                                                width: `${progress.percentage}%`,
                                                            }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Submit Button */}
                                            <button
                                                type="submit"
                                                disabled={processing}
                                                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow transition-all hover:bg-slate-800 focus:ring-2 focus:ring-slate-900/20 focus:outline-none disabled:opacity-50 dark:bg-amber-500 dark:text-[#161615] dark:hover:bg-amber-400 dark:focus:ring-amber-500/20"
                                            >
                                                {processing ? (
                                                    <>
                                                        <svg
                                                            className="mr-2 -ml-1 h-4 w-4 animate-spin text-current"
                                                            xmlns="http://www.w3.org/2000/svg"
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
                                                            ></circle>
                                                            <path
                                                                className="opacity-75"
                                                                fill="currentColor"
                                                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                                            ></path>
                                                        </svg>
                                                        Uploading...
                                                    </>
                                                ) : (
                                                    <>
                                                        <svg
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            fill="none"
                                                            viewBox="0 0 24 24"
                                                            strokeWidth={2}
                                                            stroke="currentColor"
                                                            className="h-4 w-4"
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                d="M12 4.5v15m7.5-7.5h-15"
                                                            />
                                                        </svg>
                                                        Upload Layer
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    )}
                                </form>
                            </div>
                        </div>

                        {/* Right Column: Listing & Operations Card */}
                        <div className="lg:col-span-2">
                            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-[#1e1e1e] dark:bg-[#161615]">
                                {/* Header section of layers list */}
                                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 p-6 dark:border-[#1C1C1A] dark:bg-[#161615]/30">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-800 dark:text-white">
                                            Uploaded Layers
                                        </h2>
                                        <p className="text-xs text-slate-400 dark:text-[#8E8D88]">
                                            List of uploaded layers on the
                                            system.
                                        </p>
                                    </div>
                                    <span className="inline-flex h-6 items-center justify-center rounded-full bg-slate-100 px-2.5 text-xs font-semibold text-slate-600 dark:bg-[#282826] dark:text-[#A1A09A]">
                                        {layers.length}{' '}
                                        {layers.length === 1
                                            ? 'Layer'
                                            : 'Layers'}
                                    </span>
                                </div>

                                {/* Process Error Alert */}
                                {errors.process && (
                                    <div className="flex items-start gap-2 border-b border-red-100 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/30 dark:bg-red-950/20 dark:text-red-400">
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            strokeWidth={2}
                                            stroke="currentColor"
                                            className="mt-0.5 h-4 w-4 shrink-0"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                                            />
                                        </svg>
                                        <div>
                                            <span className="font-bold">
                                                Processing Failed:{' '}
                                            </span>
                                            {errors.process}
                                        </div>
                                    </div>
                                )}

                                {/* Body / Table list of layers */}
                                {layers.length === 0 ? (
                                    /* Beautiful Empty State */
                                    <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
                                        <div className="mb-4 rounded-full bg-slate-50 p-4 text-slate-300 dark:bg-[#1A1A18] dark:text-[#3E3E3A]">
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={1.2}
                                                stroke="currentColor"
                                                className="h-12 w-12"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Z"
                                                />
                                            </svg>
                                        </div>
                                        <h3 className="mb-1 text-sm font-bold text-slate-700 dark:text-[#EDEDEC]">
                                            No Raster Layers Yet
                                        </h3>
                                        <p className="mb-4 max-w-sm text-xs text-slate-400 dark:text-[#8E8D88]">
                                            Get started by drag-and-dropping a
                                            GeoTIFF (.tif) file in the upload
                                            zone. Bounding box processing will
                                            kick off automatically.
                                        </p>
                                    </div>
                                ) : (
                                    /* Layers List List */
                                    <div className="divide-y divide-slate-100 dark:divide-[#1C1C1A]">
                                        {layers.map((layer) => {
                                            const isEditing =
                                                editingLayerId === layer.id;
                                            const isConfirmingDelete =
                                                confirmDeleteId === layer.id;

                                            return (
                                                <div
                                                    key={layer.id}
                                                    className="flex flex-col gap-4 p-6 transition-colors duration-200 hover:bg-slate-50/50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-[#1E1E1C]/20"
                                                >
                                                    {/* Info Section */}
                                                    <div className="flex min-w-0 flex-1 items-start gap-4">
                                                        <div className="shrink-0 rounded-xl bg-slate-100 p-3 text-slate-500 dark:bg-[#282826] dark:text-[#A1A09A]">
                                                            <svg
                                                                xmlns="http://www.w3.org/2000/svg"
                                                                fill="none"
                                                                viewBox="0 0 24 24"
                                                                strokeWidth={
                                                                    1.5
                                                                }
                                                                stroke="currentColor"
                                                                className="h-6 w-6"
                                                            >
                                                                <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M8.25 5.25h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z"
                                                                />
                                                            </svg>
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            {/* Layer Name Edit/Display */}
                                                            {isEditing ? (
                                                                <div className="mt-0.5 flex max-w-md items-center gap-2">
                                                                    <input
                                                                        type="text"
                                                                        value={
                                                                            editName
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            setEditName(
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                            )
                                                                        }
                                                                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-sm text-slate-800 ring-offset-white outline-none dark:border-[#3E3E3A] dark:bg-[#121211] dark:text-white dark:focus:border-amber-500"
                                                                        autoFocus
                                                                        onKeyDown={(
                                                                            e,
                                                                        ) => {
                                                                            if (
                                                                                e.key ===
                                                                                'Enter'
                                                                            ) {
                                                                                handleRename(
                                                                                    layer.id,
                                                                                );
                                                                            }

                                                                            if (
                                                                                e.key ===
                                                                                'Escape'
                                                                            ) {
                                                                                setEditingLayerId(
                                                                                    null,
                                                                                );
                                                                            }
                                                                        }}
                                                                        disabled={
                                                                            isRenaming
                                                                        }
                                                                    />
                                                                    <button
                                                                        onClick={() =>
                                                                            handleRename(
                                                                                layer.id,
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            isRenaming
                                                                        }
                                                                        className="cursor-pointer rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#161615] hover:bg-amber-400 disabled:opacity-50"
                                                                    >
                                                                        Save
                                                                    </button>
                                                                    <button
                                                                        onClick={() =>
                                                                            setEditingLayerId(
                                                                                null,
                                                                            )
                                                                        }
                                                                        disabled={
                                                                            isRenaming
                                                                        }
                                                                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#3E3E3A] dark:bg-[#161615] dark:text-[#EDEDEC] dark:hover:bg-[#1E1E1D]"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <div className="group flex items-center gap-2">
                                                                    <h3
                                                                        onDoubleClick={() => {
                                                                            setEditingLayerId(
                                                                                layer.id,
                                                                            );
                                                                            setEditName(
                                                                                layer.layer_name,
                                                                            );
                                                                        }}
                                                                        className="cursor-pointer truncate text-base font-bold text-slate-800 transition-colors hover:text-amber-600 dark:text-white dark:hover:text-amber-500"
                                                                        title="Double click to rename"
                                                                    >
                                                                        {
                                                                            layer.layer_name
                                                                        }
                                                                    </h3>
                                                                    <button
                                                                        onClick={() => {
                                                                            setEditingLayerId(
                                                                                layer.id,
                                                                            );
                                                                            setEditName(
                                                                                layer.layer_name,
                                                                            );
                                                                        }}
                                                                        className="rounded p-1 text-slate-400 opacity-0 transition-all duration-200 group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-[#282826] dark:hover:text-white"
                                                                        title="Rename Layer"
                                                                    >
                                                                        <svg
                                                                            xmlns="http://www.w3.org/2000/svg"
                                                                            fill="none"
                                                                            viewBox="0 0 24 24"
                                                                            strokeWidth={
                                                                                2
                                                                            }
                                                                            stroke="currentColor"
                                                                            className="h-3.5 w-3.5"
                                                                        >
                                                                            <path
                                                                                strokeLinecap="round"
                                                                                strokeLinejoin="round"
                                                                                d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125"
                                                                            />
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            )}

                                                            {/* Secondary metadata row */}
                                                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 dark:text-[#8E8D88]">
                                                                <span className="font-semibold text-slate-500 dark:text-[#A1A09A]">
                                                                    {formatBytes(
                                                                        layer.file_size,
                                                                    )}
                                                                </span>
                                                                <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-[#282826]" />
                                                                <span>
                                                                    Uploaded{' '}
                                                                    {formatRelativeDate(
                                                                        layer.created_at,
                                                                    )}
                                                                </span>
                                                                <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-[#282826]" />
                                                                <span
                                                                    className="max-w-45 truncate font-mono text-[10px] select-all sm:max-w-xs"
                                                                    title={
                                                                        layer.file_path
                                                                    }
                                                                >
                                                                    {layer.file_path
                                                                        .split(
                                                                            '/',
                                                                        )
                                                                        .pop()}
                                                                </span>
                                                            </div>

                                                            {/* Bounding Box / Projection Processing Status Badges */}
                                                            <div className="mt-3 flex flex-wrap gap-2">
                                                                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#282826] dark:text-[#A1A09A]">
                                                                    <svg
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        fill="none"
                                                                        viewBox="0 0 24 24"
                                                                        strokeWidth={
                                                                            2
                                                                        }
                                                                        stroke="currentColor"
                                                                        className="h-3 w-3"
                                                                    >
                                                                        <path
                                                                            strokeLinecap="round"
                                                                            strokeLinejoin="round"
                                                                            d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.905 0-5.64-.5-8.157-1.418m15.686 0a8.959 8.959 0 0 1-1.398 5.426M3.143 8.082a8.959 8.959 0 0 0 1.398 5.426M12 10.5c0 5.148-2.185 9.083-4.857 9.083C4.47 19.583 2.25 15.648 2.25 10.5c0-5.148 2.185-9.083 4.857-9.083C9.815 1.417 12 5.352 12 10.5Zm0 0c0 5.148 2.185 9.083 4.857 9.083 2.673 0 4.857-3.935 4.857-9.083 0-5.148-2.185-9.083-4.857-9.083C14.185 1.417 12 5.352 12 10.5Z"
                                                                        />
                                                                    </svg>
                                                                    Proj:{' '}
                                                                    {
                                                                        layer.projection
                                                                    }
                                                                </span>

                                                                {layer.bounding_box ? (
                                                                    <span className="inline-flex items-center gap-1 rounded border border-green-100 bg-green-50 px-2 py-0.5 text-[10px] font-semibold text-green-700 dark:border-green-950/40 dark:bg-green-950/20 dark:text-green-400">
                                                                        <svg
                                                                            xmlns="http://www.w3.org/2000/svg"
                                                                            fill="none"
                                                                            viewBox="0 0 24 24"
                                                                            strokeWidth={
                                                                                2.5
                                                                            }
                                                                            stroke="currentColor"
                                                                            className="h-3 w-3"
                                                                        >
                                                                            <path
                                                                                strokeLinecap="round"
                                                                                strokeLinejoin="round"
                                                                                d="m4.5 12.75 6 6 9-13.5"
                                                                            />
                                                                        </svg>
                                                                        Bounding
                                                                        Box
                                                                        Configured
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1.5 rounded border border-amber-100 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-950/40 dark:bg-amber-950/20 dark:text-amber-400">
                                                                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500 dark:bg-amber-400" />
                                                                        Bounding
                                                                        Box:
                                                                        Pending
                                                                        Processing
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Actions Section */}
                                                    <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0 dark:border-[#1C1C1A]">
                                                        {isConfirmingDelete ? (
                                                            /* Delete confirmation view */
                                                            <div className="flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 p-1.5 dark:border-red-950/30 dark:bg-red-950/10">
                                                                <span className="px-2 text-[10px] font-bold text-red-600 dark:text-red-400">
                                                                    Delete
                                                                    permanently?
                                                                </span>
                                                                <button
                                                                    onClick={() =>
                                                                        handleDelete(
                                                                            layer.id,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-all hover:bg-red-500"
                                                                >
                                                                    Delete
                                                                </button>
                                                                <button
                                                                    onClick={() =>
                                                                        setConfirmDeleteId(
                                                                            null,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-50 dark:border-[#3E3E3A] dark:bg-[#161615] dark:text-[#EDEDEC] dark:hover:bg-[#1E1E1D]"
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            /* Default actions view */
                                                            <>
                                                                {/* Manual Process Button */}
                                                                <button
                                                                    onClick={() =>
                                                                        handleProcess(
                                                                            layer.id,
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        processingLayerId ===
                                                                            layer.id ||
                                                                        processingLayerId !==
                                                                            null
                                                                    }
                                                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-[#3E3E3A] dark:bg-[#161615] dark:text-[#EDEDEC] dark:hover:bg-[#1E1E1D] dark:hover:text-white"
                                                                    title="Extract boundaries and metadata"
                                                                >
                                                                    {processingLayerId ===
                                                                    layer.id ? (
                                                                        <>
                                                                            <svg
                                                                                className="h-3 w-3 animate-spin text-current"
                                                                                xmlns="http://www.w3.org/2000/svg"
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
                                                                                ></circle>
                                                                                <path
                                                                                    className="opacity-75"
                                                                                    fill="currentColor"
                                                                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                                                                ></path>
                                                                            </svg>
                                                                            Processing...
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <svg
                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                fill="none"
                                                                                viewBox="0 0 24 24"
                                                                                strokeWidth={
                                                                                    2
                                                                                }
                                                                                stroke="currentColor"
                                                                                className="h-3.5 w-3.5"
                                                                            >
                                                                                <path
                                                                                    strokeLinecap="round"
                                                                                    strokeLinejoin="round"
                                                                                    d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
                                                                                />
                                                                            </svg>
                                                                            Process
                                                                        </>
                                                                    )}
                                                                </button>

                                                                <a
                                                                    href={download.url(
                                                                        {
                                                                            rasterLayer:
                                                                                layer.id,
                                                                        },
                                                                    )}
                                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900 dark:border-[#3E3E3A] dark:bg-[#161615] dark:text-[#EDEDEC] dark:hover:bg-[#1E1E1D] dark:hover:text-white"
                                                                    title="Download GeoTIFF"
                                                                >
                                                                    <svg
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        fill="none"
                                                                        viewBox="0 0 24 24"
                                                                        strokeWidth={
                                                                            2
                                                                        }
                                                                        stroke="currentColor"
                                                                        className="h-3.5 w-3.5"
                                                                    >
                                                                        <path
                                                                            strokeLinecap="round"
                                                                            strokeLinejoin="round"
                                                                            d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
                                                                        />
                                                                    </svg>
                                                                    Download
                                                                </a>

                                                                <button
                                                                    onClick={() =>
                                                                        setConfirmDeleteId(
                                                                            layer.id,
                                                                        )
                                                                    }
                                                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 shadow-sm transition-all hover:bg-red-50 dark:border-red-950/30 dark:bg-[#161615] dark:text-red-400 dark:hover:bg-red-950/20"
                                                                    title="Delete Layer"
                                                                >
                                                                    <svg
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        fill="none"
                                                                        viewBox="0 0 24 24"
                                                                        strokeWidth={
                                                                            2
                                                                        }
                                                                        stroke="currentColor"
                                                                        className="h-3.5 w-3.5"
                                                                    >
                                                                        <path
                                                                            strokeLinecap="round"
                                                                            strokeLinejoin="round"
                                                                            d="m14.74 9-.346 9m-4.788 0L9 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                                                        />
                                                                    </svg>
                                                                    Delete
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
