import React from 'react';
import { Target } from 'lucide-react';

const SiteAnalysisLegend = ({ isActive }) => {
    if (!isActive) return null;

    return (
        <div className="absolute bottom-24 right-6 w-[22rem] bg-white/90 backdrop-blur-xl border border-slate-200/80 rounded-2xl shadow-2xl p-5 z-50 animate-in fade-in slide-in-from-right-4 duration-300 pointer-events-auto">
            <div className="flex justify-between items-start mb-4 border-b border-slate-200/80 pb-3">
                <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 text-slate-900 font-black tracking-widest text-base">
                        <Target size={18} className="text-slate-400" />
                        <span>SITE ANALYSIS</span>
                    </div>
                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest pl-6">Shadow Analysis & Wind Direction</span>
                </div>
            </div>

            <div className="space-y-4">
                <div className="space-y-3 mt-2">
                    {/* Wind Legends */}
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-2.5 bg-[#86efac] border border-[#4ade80] rounded-[2px] opacity-70"></div>
                        <span className="text-[11px] text-slate-600 font-medium">Prevailing breezes (Spring - Summer)</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-2.5 bg-[#fef08a] border border-[#facc15] rounded-[2px] opacity-70"></div>
                        <span className="text-[11px] text-slate-600 font-medium">Prevailing breezes (Spring - Summer)</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-2.5 bg-[#bae6fd] border border-[#7dd3fc] rounded-[2px] opacity-70"></div>
                        <span className="text-[11px] text-slate-600 font-medium">Prevailing breezes (Autumn - Winter)</span>
                    </div>

                    {/* Sun Legends */}
                    <div className="flex items-center gap-3 mt-4 pt-3 border-t border-slate-100">
                        <div className="w-3 h-3 rounded-full bg-rose-500 border-2 border-rose-400 ml-2 shadow-sm shadow-rose-500/30"></div>
                        <span className="text-[11px] text-slate-600 font-medium">Sun (Time)</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full bg-yellow-300 border-2 border-yellow-400 ml-2 shadow-sm shadow-yellow-400/30"></div>
                        <span className="text-[11px] text-slate-600 font-medium">Sun path</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SiteAnalysisLegend;
