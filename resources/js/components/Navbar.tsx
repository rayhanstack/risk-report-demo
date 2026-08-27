import { Link, usePage } from '@inertiajs/react';
import React, { useState } from 'react';
import { home } from '@/routes';
import { index as mapViewsIndex } from '@/routes/map-views';
import { index as projectLayersIndex } from '@/routes/project-layers';
import { index as rasterLayersIndex } from '@/routes/raster-layers';

export default function Navbar() {
    const { url } = usePage();
    const [isOpen, setIsOpen] = useState(false);

    // Helpers to determine active routes
    const isHomeActive = url === '/' || url === '';
    const isRasterActive = url.startsWith('/raster-layers');
    const isMapActive = url.startsWith('/map-views');
    const isProjectActive = url.startsWith('/project-layers');

    const navItems = [
        {
            name: 'Home',
            url: home.url(),
            active: isHomeActive,
        },
        {
            name: 'Raster Layers',
            url: rasterLayersIndex.url(),
            active: isRasterActive,
        },
        {
            name: 'Map Viewer',
            url: mapViewsIndex.url(),
            active: isMapActive,
        },
        {
            name: 'Generate Report',
            url: projectLayersIndex.url(),
            active: isProjectActive,
        },
    ];

    return (
        <nav className="sticky top-0 z-50 w-full border-b border-emerald-700 bg-emerald-600/95 backdrop-blur-md text-white">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between">
                    {/* Brand Logo */}
                    <div className="flex items-center">
                        <Link
                            href={home.url()}
                            className="group flex items-center gap-2"
                        >
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-linear-to-br from-indigo-500 to-emerald-500 shadow-lg shadow-indigo-500/20 transition-transform duration-200 group-hover:scale-105">
                                <svg
                                    className="h-5 w-5 font-bold text-slate-950"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2.5}
                                        d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 01.553-.894L9 2l6 3 5.447-2.724A1 1 0 0121 3.176v10.764a1 1 0 01-.553.894L15 18l-6 2z"
                                    />
                                </svg>
                            </span>
                            <span className="text-md bg-linear-to-r from-slate-100 to-slate-300 bg-clip-text font-sans font-bold tracking-tight text-transparent transition-colors duration-200 group-hover:text-indigo-400">
                                DRIP GIS
                            </span>
                            <span className="text-3xs rounded-sm border border-indigo-500/20 bg-indigo-500/10 px-1.5 py-0.5 font-semibold tracking-wider text-indigo-400 uppercase">
                                Demo
                            </span>
                        </Link>
                    </div>

                    {/* Desktop Navigation Links */}
                    <div className="hidden md:block">
                        <div className="flex items-center gap-1.5">
                            {navItems.map((item) => (
                                <Link
                                    key={item.name}
                                    href={item.url}
                                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold tracking-wide transition-all duration-200 ${
                                        item.active
                                            ? 'border-indigo-500/30 bg-indigo-600/10 text-indigo-400 shadow-inner'
                                            : 'border-transparent bg-transparent text-slate-400 hover:border-slate-800/80 hover:bg-slate-800/40 hover:text-slate-200'
                                    }`}
                                >
                                    {item.name}
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* Mobile Menu Button */}
                    <div className="md:hidden">
                        <button
                            onClick={() => setIsOpen(!isOpen)}
                            className="inline-flex items-center justify-center rounded-lg border border-transparent p-2 text-slate-400 transition-all duration-200 hover:border-slate-800 hover:bg-slate-800/50 hover:text-white"
                        >
                            <span className="sr-only">Open main menu</span>
                            <svg
                                className="h-5 w-5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                {isOpen ? (
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                ) : (
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                )}
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile Navigation Drawer */}
            {isOpen && (
                <div className="animate-in fade-in slide-in-from-top-2 border-t border-slate-900 bg-slate-950/95 backdrop-blur-lg duration-200 md:hidden">
                    <div className="space-y-1.5 px-3 py-4">
                        {navItems.map((item) => (
                            <Link
                                key={item.name}
                                href={item.url}
                                onClick={() => setIsOpen(false)}
                                className={`block rounded-lg border px-4 py-2.5 text-sm font-semibold tracking-wide transition-all duration-200 ${
                                    item.active
                                        ? 'border-indigo-500/30 bg-indigo-600/15 text-indigo-400 shadow-inner'
                                        : 'border-transparent bg-transparent text-slate-400 hover:border-slate-800/80 hover:bg-slate-800/40 hover:text-slate-200'
                                }`}
                            >
                                {item.name}
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </nav>
    );
}
