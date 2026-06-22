import React, { useState, useCallback } from 'react';
import { Camera, X, Download, Image, FileImage, Loader2, CheckCircle2, Sparkles } from 'lucide-react';

/**
 * High-resolution Mapbox canvas export modal.
 * - Format: PNG or JPG
 * - Quality: 1x (screen), 2x (A2), 4x (A0 ultra)
 * - Hides all UI overlays before capture, waits for Mapbox idle, captures toDataURL, restores UI.
 */
const MapExportModal = ({ mapInstance, onSetExportMode, onSendToStudio }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [format, setFormat] = useState('png');
    const [quality, setQuality] = useState('2');
    const [status, setStatus] = useState('idle'); // 'idle' | 'capturing' | 'done' | 'error'

    const qualityOptions = [
        { value: '1', label: '1× Ekran', sub: 'Düşük Çözünürlük', icon: '🖥️' },
        { value: '2', label: '2× A2 Kağıt', sub: '~300 DPI baskı kalitesi', icon: '🖨️' },
        { value: '4', label: '4× A0 Ultra', sub: '~600 DPI pafta kalitesi', icon: '🗺️' },
    ];

    const handleExport = useCallback(() => {
        if (!mapInstance) return;

        const scale = parseInt(quality, 10);
        const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
        const ext = format === 'jpg' ? 'jpg' : 'png';
        const canvas = mapInstance.getCanvas();
        const container = mapInstance.getContainer();
        
        // Store original states for restoration
        const origWidth  = container.offsetWidth;
        const origHeight = container.offsetHeight;
        const origZoom   = mapInstance.getZoom();

        setStatus('capturing');

        // --- Step 1: Hide all UI overlays ---
        if (onSetExportMode) onSetExportMode(true);

        // Wait for React to hide UI elements
        setTimeout(() => {
            const zoomOffset = scale > 1 ? Math.log2(scale) : 0;
            
            try {
                if (scale > 1) {
                    // --- Step 2: Scale up for resolution ---
                    container.style.width  = `${origWidth  * scale}px`;
                    container.style.height = `${origHeight * scale}px`;
                    
                    // --- Step 3: Compensation Zoom (Crucial for Framing) ---
                    // Increasing container size makes Mapbox think viewport is huge, 
                    // which causes it to show more area (zoom out effect). 
                    // We counteract this by zooming in.
                    mapInstance.setZoom(origZoom + zoomOffset);
                    mapInstance.resize();
                }

                // Wait for Mapbox to finish rendering everything (tiles, 3D, shadows)
                mapInstance.once('idle', () => {
                    try {
                        // --- Step 4: Capture ---
                        const dataUrl = canvas.toDataURL(mimeType, 0.95);
                        triggerDownload(dataUrl, ext);
                        setStatus('done');
                    } catch (e) {
                        console.error('Capture error:', e);
                        setStatus('error');
                    } finally {
                        // --- Step 5: Absolute Cleanup ---
                        // Re-wrap in a tiny delay to ensure download event finishes
                        setTimeout(() => {
                            container.style.width  = `${origWidth}px`;
                            container.style.height = `${origHeight}px`;
                            mapInstance.setZoom(origZoom);
                            mapInstance.resize();
                            
                            if (onSetExportMode) onSetExportMode(false);
                            setTimeout(() => setStatus(s => s === 'capturing' ? 'idle' : s), 2500);
                        }, 500);
                    }
                });

                // Force a repaint to ensure idle event eventually fires
                mapInstance.triggerRepaint();

            } catch (err) {
                console.error('Export setup error:', err);
                // Restoration in case of immediate failure
                container.style.width  = `${origWidth}px`;
                container.style.height = `${origHeight}px`;
                mapInstance.setZoom(origZoom);
                mapInstance.resize();
                if (onSetExportMode) onSetExportMode(false);
                setStatus('error');
                setTimeout(() => setStatus('idle'), 2500);
            }
        }, 400); 
    }, [mapInstance, format, quality, onSetExportMode]);

    /**
     * BRIDGE: Capture map at chosen quality then send dataURL to Studio instead of downloading.
     * Reuses the exact same capture pipeline (zoom compensation, resize, idle wait, cleanup)
     * but replaces triggerDownload with onSendToStudio callback.
     */
    const handleSendToStudio = useCallback(() => {
        if (!mapInstance || !onSendToStudio) return;

        const scale = parseInt(quality, 10);
        const canvas = mapInstance.getCanvas();
        const container = mapInstance.getContainer();
        const origWidth  = container.offsetWidth;
        const origHeight = container.offsetHeight;
        const origZoom   = mapInstance.getZoom();

        setStatus('capturing');
        setIsOpen(false); // Close the modal immediately
        if (onSetExportMode) onSetExportMode(true);

        setTimeout(() => {
            const zoomOffset = scale > 1 ? Math.log2(scale) : 0;
            try {
                if (scale > 1) {
                    container.style.width  = `${origWidth  * scale}px`;
                    container.style.height = `${origHeight * scale}px`;
                    mapInstance.setZoom(origZoom + zoomOffset);
                    mapInstance.resize();
                }

                mapInstance.once('idle', () => {
                    try {
                        const dataUrl = canvas.toDataURL('image/png', 0.95);
                        // Send to Studio instead of downloading
                        onSendToStudio(dataUrl);
                        setStatus('done');
                    } catch (e) {
                        console.error('Studio capture error:', e);
                        setStatus('error');
                    } finally {
                        setTimeout(() => {
                            container.style.width  = `${origWidth}px`;
                            container.style.height = `${origHeight}px`;
                            mapInstance.setZoom(origZoom);
                            mapInstance.resize();
                            if (onSetExportMode) onSetExportMode(false);
                            setTimeout(() => setStatus(s => s === 'capturing' ? 'idle' : s), 2500);
                        }, 500);
                    }
                });

                mapInstance.triggerRepaint();
            } catch (err) {
                container.style.width  = `${origWidth}px`;
                container.style.height = `${origHeight}px`;
                mapInstance.setZoom(origZoom);
                mapInstance.resize();
                if (onSetExportMode) onSetExportMode(false);
                setStatus('error');
                setTimeout(() => setStatus('idle'), 2500);
            }
        }, 400);
    }, [mapInstance, quality, onSetExportMode, onSendToStudio]);

    const triggerDownload = (dataUrl, ext) => {
        const now = new Date();
        const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `pafta_${stamp}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <>
            {/* Trigger button — always visible in top-right corner */}
            <button
                onClick={() => setIsOpen(true)}
                className="relative flex items-center justify-center p-[2px] rounded-full overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.15)] transition-transform hover:scale-105 active:scale-95 group"
                title="Haritayı yüksek çözünürlüklü pafta olarak indir"
            >
                {/* Animated LED Glow Ring (Violet-themed) */}
                <div className="absolute -inset-[200%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_75%,#8b5cf6_100%)]"></div>

                {/* Inner Button Pill */}
                <div className="relative z-10 flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-white backdrop-blur-xl transition-all duration-300 shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
                    <Camera size={15} className="text-violet-500" />
                    <span className="text-[13px] font-bold tracking-wide whitespace-nowrap">Pafta İndir</span>
                </div>
            </button>

            {/* Modal overlay */}
            {isOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
                     onClick={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}>
                    {/* Backdrop */}
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

                    {/* Modal card */}
                    <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-[0_32px_80px_rgba(0,0,0,0.25)] border border-slate-200/60 dark:border-slate-700/50 overflow-hidden animate-in zoom-in-95 duration-200">

                        {/* Header */}
                        <div className="px-6 pt-6 pb-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
                                    <Camera size={18} className="text-violet-600 dark:text-violet-400" />
                                </div>
                                <div>
                                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-tight">Pafta İndir</h3>
                                    <p className="text-[11px] text-slate-400 dark:text-slate-500">Yüksek çözünürlüklü harita çıktısı</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="px-6 py-5 space-y-5">
                            {/* Format Selection */}
                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2.5">Dosya Formatı</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        { id: 'png', label: 'PNG', sub: 'Şeffaf arka plan', icon: <Image size={18} /> },
                                        { id: 'jpg', label: 'JPG', sub: 'Küçük dosya boyutu', icon: <FileImage size={18} /> },
                                    ].map(opt => (
                                        <button
                                            key={opt.id}
                                            onClick={() => setFormat(opt.id)}
                                            className={`flex flex-col items-center gap-1.5 py-3.5 px-3 rounded-2xl border-2 transition-all duration-200 cursor-pointer ${
                                                format === opt.id
                                                    ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/25 text-violet-700 dark:text-violet-300'
                                                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 hover:border-violet-300 hover:bg-violet-50/50'
                                            }`}
                                        >
                                            {opt.icon}
                                            <span className="text-[13px] font-bold">{opt.label}</span>
                                            <span className="text-[10px] opacity-60">{opt.sub}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Quality Selection */}
                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2.5">Baskı Kalitesi</label>
                                <div className="space-y-2">
                                    {qualityOptions.map(opt => (
                                        <button
                                            key={opt.value}
                                            onClick={() => setQuality(opt.value)}
                                            className={`w-full flex items-center gap-4 py-3 px-4 rounded-2xl border-2 transition-all duration-200 cursor-pointer text-left ${
                                                quality === opt.value
                                                    ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/25'
                                                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-violet-300'
                                            }`}
                                        >
                                            <span className="text-2xl leading-none">{opt.icon}</span>
                                            <div className="flex-1 min-w-0">
                                                <div className={`text-[13px] font-bold ${quality === opt.value ? 'text-violet-700 dark:text-violet-300' : 'text-slate-700 dark:text-slate-300'}`}>{opt.label}</div>
                                                <div className="text-[11px] text-slate-400 dark:text-slate-500">{opt.sub}</div>
                                            </div>
                                            <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all ${
                                                quality === opt.value
                                                    ? 'border-violet-500 bg-violet-500'
                                                    : 'border-slate-300 dark:border-slate-600'
                                            }`}>
                                                {quality === opt.value && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Footer — Download button */}
                        <div className="px-6 pb-6">
                            <button
                                onClick={handleExport}
                                disabled={status === 'capturing'}
                                className={`w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl text-[14px] font-bold transition-all duration-200 cursor-pointer ${
                                    status === 'capturing'
                                        ? 'bg-violet-300 dark:bg-violet-700/50 text-white cursor-not-allowed'
                                        : status === 'done'
                                        ? 'bg-emerald-500 text-white shadow-[0_4px_16px_rgba(16,185,129,0.4)]'
                                        : status === 'error'
                                        ? 'bg-rose-500 text-white'
                                        : 'bg-violet-600 hover:bg-violet-700 text-white shadow-[0_4px_16px_rgba(139,92,246,0.4)] hover:shadow-[0_6px_20px_rgba(139,92,246,0.5)] hover:scale-[1.02] active:scale-[0.98]'
                                }`}
                            >
                                {status === 'capturing' ? (
                                    <><Loader2 size={17} className="animate-spin" /> Render ediliyor…</>
                                ) : status === 'done' ? (
                                    <><CheckCircle2 size={17} /> İndirildi! ✓</>
                                ) : status === 'error' ? (
                                    <>Hata — Tekrar dene</>
                                ) : (
                                    <><Download size={17} /> Paftayı İndir ({format.toUpperCase()})</>
                                )}
                            </button>
                            {status === 'capturing' && (
                                <p className="text-center text-[11px] text-slate-400 mt-2.5">
                                    Harita {quality}× çözünürlüğe ölçekleniyor, lütfen bekleyin…
                                </p>
                            )}

                            {/* Bridge: Send to AI Studio */}
                            {onSendToStudio && (
                                <button
                                    onClick={handleSendToStudio}
                                    disabled={status === 'capturing'}
                                    className="w-full flex items-center justify-center gap-2.5 py-3 mt-2.5 rounded-2xl text-[13px] font-bold transition-all duration-200 cursor-pointer border-2 border-fuchsia-500/30 bg-fuchsia-500/[0.06] hover:bg-fuchsia-500/15 text-fuchsia-400 hover:text-fuchsia-300 hover:border-fuchsia-400/50 hover:scale-[1.02] active:scale-[0.98]"
                                >
                                    <Sparkles size={15} />
                                    🪄 AI Stüdyo'da Düzenle
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default MapExportModal;
