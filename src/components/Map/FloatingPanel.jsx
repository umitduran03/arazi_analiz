import React from 'react';
import { Target, Building2, Trees, Ruler, Loader2, Download } from 'lucide-react';

const FloatingPanel = ({ isActive, onClose, stats, drawnPolygon, onExportDXF2D, onExportDXF3D }) => {
    if (!isActive) return null;

    return (
        <div className="absolute top-24 right-6 w-80 bg-surface/80 backdrop-blur-xl border border-border/60 rounded-2xl shadow-2xl p-5 z-50 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="flex justify-between items-center mb-4 border-b border-border/50 pb-3">
                <div className="flex items-center gap-2 text-primary font-semibold">
                    <Target size={18} className="animate-pulse" />
                    <span>Alan Analizi</span>
                </div>
                <button
                    onClick={onClose}
                    className="text-muted hover:text-foreground text-xs bg-slate-100/50 hover:bg-slate-200/50 px-2 py-1 rounded-md transition-colors cursor-pointer"
                >
                    Kapat (Esc)
                </button>
            </div>

            <div className="space-y-4">
                <div className="bg-white/60 p-3 rounded-lg border border-slate-100/50 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-slate-700">
                        <Ruler size={16} className="text-blue-500" />
                        <span className="text-sm font-medium">Seçili Alan:</span>
                    </div>
                    <span className="font-bold text-slate-900">{stats?.area ? stats.area.toLocaleString() : '0'} m²</span>
                </div>

                <div className="bg-white/60 p-3 rounded-lg border border-slate-100/50 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-slate-700">
                        <Building2 size={16} className="text-rose-500" />
                        <span className="text-sm font-medium">Yapı Yoğunluğu:</span>
                    </div>
                    {stats?.isLoading ? (
                        <Loader2 size={16} className="text-rose-500 animate-spin" />
                    ) : (
                        <span className="font-bold text-slate-900">%{stats?.density ? stats.density.toFixed(1) : '0.0'}</span>
                    )}
                </div>

                <div className="bg-white/60 p-3 rounded-lg border border-slate-100/50 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-slate-700">
                        <Trees size={16} className="text-emerald-500" />
                        <span className="text-sm font-medium">Bina Sayısı:</span>
                    </div>
                    {stats?.isLoading ? (
                        <Loader2 size={16} className="text-emerald-500 animate-spin" />
                    ) : (
                        <span className="font-bold text-slate-900">{stats?.buildingCount || 0} Adet</span>
                    )}
                </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border/50 text-xs text-muted text-center flex flex-col items-center gap-3">
                {stats?.error ? (
                    <span className="text-rose-500">Veri çekilemedi, tekrar deneyin</span>
                ) : (
                    <span className="font-medium text-slate-500">Alanınızı sınırlarını belirlemek için tıklayın, kapatmak için çift tıklayın.</span>
                )}

                {/* DXF Export Buttons - shown after polygon is completed */}
                {drawnPolygon && (
                    <div className="flex gap-2 w-full">
                        <button
                            onClick={onExportDXF2D}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[12px] font-bold shadow-[0_4px_12px_rgba(16,185,129,0.35)] hover:shadow-[0_4px_18px_rgba(16,185,129,0.55)] border border-emerald-400/50 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                            title="AutoCAD / Archicad için 2D taban izi DXF indir"
                        >
                            <Download size={13} strokeWidth={2.5} />
                            2D DXF
                        </button>
                        <button
                            onClick={onExportDXF3D}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-[12px] font-bold shadow-[0_4px_12px_rgba(59,130,246,0.35)] hover:shadow-[0_4px_18px_rgba(59,130,246,0.55)] border border-blue-400/50 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                            title="AutoCAD / Archicad için 3D kütle (wireframe) DXF indir"
                        >
                            <Download size={13} strokeWidth={2.5} />
                            3D DXF Kütle
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default FloatingPanel;
