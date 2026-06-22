import React, { useState } from 'react';
import { Route, Search, Loader2, Trash2 } from 'lucide-react';
import { fetchRoads } from '../../utils/overpass';

const MorphologyTab = ({ mapInstance }) => {
    const [loadingRoads, setLoadingRoads] = useState(false);
    const [roadsActive, setRoadsActive] = useState(false);

    const handleFetchRoads = async () => {
        if (!mapInstance) return;
        setLoadingRoads(true);

        try {
            const bounds = mapInstance.getBounds();
            const bbox = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];

            const geojson = await fetchRoads(bbox);

            if (mapInstance.getSource('custom-roads')) {
                mapInstance.getSource('custom-roads').setData(geojson);
            } else {
                mapInstance.addSource('custom-roads', {
                    type: 'geojson',
                    data: geojson
                });

                mapInstance.addLayer({
                    id: 'custom-roads-line',
                    type: 'line',
                    source: 'custom-roads',
                    slot: 'middle', // Places lines behind 3D buildings
                    paint: {
                        'line-color': [
                            'match',
                            ['get', 'category'],
                            'arterial', '#e11d48', // rose-600 for prominent main roads
                            'pedestrian', '#10b981', // emerald-500 for paths/pedestrian
                            '#475569' // slate-600 for minor streets (darker for contrast)
                        ],
                        'line-width': [
                            'match',
                            ['get', 'category'],
                            'arterial', 4,
                            'pedestrian', 2,
                            2 // default minor
                        ]
                    }
                });
            }
            setRoadsActive(true);
        } catch (err) {
            console.error(err);
            alert("Sunucu şu an yoğun (Timeout) veya alan çok büyük. Lütfen haritada biraz daha yaklaşıp tekrar deneyin.");
        } finally {
            setLoadingRoads(false);
        }
    };

    const removeRoads = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('custom-roads-line')) mapInstance.removeLayer('custom-roads-line');
        if (mapInstance.getSource('custom-roads')) mapInstance.removeSource('custom-roads');
        setRoadsActive(false);
    };

    return (
        <div className="flex flex-col gap-6 animate-in fade-in duration-300">
            <div className="bg-blue-50/50 dark:bg-blue-900/20 backdrop-blur-md border border-blue-100/50 dark:border-blue-800/50 rounded-[14px] p-4 text-[12px] leading-relaxed text-blue-800/80 dark:text-blue-300/80 shadow-[0_2px_8px_rgba(59,130,246,0.02)] transition-colors">
                Analizler haritanın o anki sınırları (Bounding Box) baz alınarak <strong className="font-semibold text-blue-900 dark:text-blue-200 transition-colors">Overpass API</strong> üzerinden yapılır. Büyük alanlarda sorgu süresi uzayabilir.
            </div>

            <div className="space-y-3">
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Route size={18} className="text-rose-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Ulaşım Ağı</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">Yol hiyerarşisine göre vektörel ağ analizi.</p>

                <div className="flex gap-2">
                    <button
                        onClick={handleFetchRoads}
                        disabled={loadingRoads}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 disabled:bg-slate-50 disabled:cursor-not-allowed border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition-all flex items-center justify-center gap-2 shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        {loadingRoads ? (
                            <div className="flex items-center justify-center w-full gap-1.5 animate-pulse">
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce"></div>
                                <span className="ml-1 opacity-70">Çiziliyor...</span>
                            </div>
                        ) : "Yol Ağını Çiz (Overpass)"}
                    </button>
                    {roadsActive && (
                        <button
                            onClick={removeRoads}
                            className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm"
                            title="Temizle"
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>

                <div className="mt-4 flex flex-col gap-3 p-4 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl border border-slate-200/50 dark:border-slate-700/50 rounded-[16px] shadow-[0_4px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] transition-colors">
                    <div className="flex items-center justify-between text-[12px] font-semibold text-slate-700 dark:text-slate-300 transition-colors">
                        <span>Ana Arterler</span>
                        <div className="w-12 h-1.5 bg-rose-500 rounded-full shadow-[0_0_8px_rgba(244,63,94,0.3)]"></div>
                    </div>
                    <div className="flex items-center justify-between text-[12px] font-semibold text-slate-700 dark:text-slate-300 transition-colors">
                        <span>Ara Sokaklar</span>
                        <div className="w-12 h-1 bg-slate-500 dark:bg-slate-400 rounded-full transition-colors"></div>
                    </div>
                    <div className="flex items-center justify-between text-[12px] font-semibold text-slate-700 dark:text-slate-300 transition-colors">
                        <span>Yaya Yolları</span>
                        <div className="w-12 h-[2.5px] border-t-2 border-dashed border-emerald-500"></div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MorphologyTab;
