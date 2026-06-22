import React, { useState } from 'react';
import { MapPin, Activity, Loader2, Trash2, Milestone } from 'lucide-react';
import { fetchLandUse, fetchPOIs } from '../../utils/overpass';
import { generateTurfHeatmap, fetchIsochrone } from '../../utils/spatial';

const FunctionalTab = ({ mapInstance }) => {
    const [loadingLand, setLoadingLand] = useState(false);
    const [loadingHeatmap, setLoadingHeatmap] = useState(false);
    const [loadingIsochrone, setLoadingIsochrone] = useState(false);
    const [landActive, setLandActive] = useState(false);
    const [heatmapActive, setHeatmapActive] = useState(false);
    const [isochroneActive, setIsochroneActive] = useState(false);

    const handleFetchLandUse = async () => {
        if (!mapInstance) return;
        setLoadingLand(true);

        try {
            const bounds = mapInstance.getBounds();
            const bbox = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];

            const geojson = await fetchLandUse(bbox);

            if (mapInstance.getSource('custom-landuse')) {
                mapInstance.getSource('custom-landuse').setData(geojson);
            } else {
                mapInstance.addSource('custom-landuse', {
                    type: 'geojson',
                    data: geojson
                });

                mapInstance.addLayer({
                    id: 'custom-landuse-fill',
                    type: 'fill',
                    source: 'custom-landuse',
                    slot: 'middle', // Below 3d objects
                    paint: {
                        'fill-color': [
                            'match',
                            ['get', 'category'],
                            'commercial', '#fbbf24', // amber-400
                            'education', '#c084fc', // purple-400
                            'park', '#34d399', // emerald-400
                            '#e2e8f0' // slate-200 for unmatched 
                        ],
                        'fill-opacity': 0.5
                    }
                });
            }
            setLandActive(true);
        } catch (err) {
            console.error(err);
            alert("Sunucu şu an yoğun (Timeout) veya alan çok büyük. Lütfen haritada biraz daha yaklaşıp tekrar deneyin.");
        } finally {
            setLoadingLand(false);
        }
    };

    const removeLandUse = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('custom-landuse-fill')) mapInstance.removeLayer('custom-landuse-fill');
        if (mapInstance.getSource('custom-landuse')) mapInstance.removeSource('custom-landuse');
        setLandActive(false);
    };

    const handleFetchHeatmap = async () => {
        if (!mapInstance) return;
        setLoadingHeatmap(true);

        try {
            const bounds = mapInstance.getBounds();
            const bbox = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];

            const pois = await fetchPOIs(bbox);
            const heatmapGeojson = generateTurfHeatmap(pois, bbox, mapInstance.getZoom());

            if (mapInstance.getSource('custom-heatmap')) {
                mapInstance.getSource('custom-heatmap').setData(heatmapGeojson);
            } else {
                mapInstance.addSource('custom-heatmap', {
                    type: 'geojson',
                    data: heatmapGeojson
                });

                mapInstance.addLayer({
                    id: 'custom-heatmap-fill',
                    type: 'fill',
                    source: 'custom-heatmap',
                    slot: 'middle',
                    paint: {
                        'fill-color': [
                            'interpolate',
                            ['linear'],
                            ['get', 'intensity'],
                            0, 'rgba(255, 237, 213, 0)', // orange-50 (transparent)
                            0.2, 'rgba(253, 186, 116, 0.4)', // orange-300
                            0.4, 'rgba(249, 115, 22, 0.5)', // orange-500
                            0.6, 'rgba(225, 29, 72, 0.6)', // rose-600
                            0.8, 'rgba(190, 18, 60, 0.7)', // rose-700
                            1, 'rgba(159, 18, 57, 0.8)' // rose-800
                        ],
                        'fill-opacity': 0.7,
                        'fill-outline-color': 'rgba(255,255,255,0.2)'
                    }
                });
            }
            setHeatmapActive(true);
        } catch (err) {
            console.error(err);
            alert("Isı haritası oluşturulurken hata oluştu.");
        } finally {
            setLoadingHeatmap(false);
        }
    };

    const removeHeatmap = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('custom-heatmap-fill')) mapInstance.removeLayer('custom-heatmap-fill');
        if (mapInstance.getSource('custom-heatmap')) mapInstance.removeSource('custom-heatmap');
        setHeatmapActive(false);
    };

    const handleFetchIsochrone = async () => {
        if (!mapInstance) return;
        setLoadingIsochrone(true);

        try {
            const center = mapInstance.getCenter();
            // Fetch 5, 10, 15 minute walking radiuses
            const geojson = await fetchIsochrone(center.lng, center.lat, 'walking', '5,10,15');

            if (mapInstance.getSource('custom-isochrone')) {
                mapInstance.getSource('custom-isochrone').setData(geojson);
            } else {
                mapInstance.addSource('custom-isochrone', {
                    type: 'geojson',
                    data: geojson
                });

                mapInstance.addLayer({
                    id: 'custom-isochrone-fill',
                    type: 'fill',
                    source: 'custom-isochrone',
                    slot: 'middle',
                    paint: {
                        'fill-color': [
                            'match',
                            ['get', 'contour'],
                            15, 'rgba(59, 130, 246, 0.15)', // Lightest blue for 15 min outer edge
                            10, 'rgba(59, 130, 246, 0.3)',  // Medium blue for 10 min
                            5, 'rgba(59, 130, 246, 0.5)',   // Darker blue for 5 min inner core
                            'rgba(59, 130, 246, 0.2)'
                        ],
                        'fill-outline-color': 'rgba(29, 78, 216, 0.5)'
                    }
                });
            }
            setIsochroneActive(true);
        } catch (err) {
            console.error(err);
            alert("Isochrone verisi oluşturulurken hata oluştu.");
        } finally {
            setLoadingIsochrone(false);
        }
    };

    const removeIsochrone = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('custom-isochrone-fill')) mapInstance.removeLayer('custom-isochrone-fill');
        if (mapInstance.getSource('custom-isochrone')) mapInstance.removeSource('custom-isochrone');
        setIsochroneActive(false);
    };

    return (
        <div className="flex flex-col gap-6 animate-in fade-in duration-300">
            <div className="bg-blue-50/50 dark:bg-blue-900/20 backdrop-blur-md border border-blue-100/50 dark:border-blue-800/50 rounded-[14px] p-4 text-[12px] leading-relaxed text-blue-800/80 dark:text-blue-300/80 shadow-[0_2px_8px_rgba(59,130,246,0.02)] transition-colors">
                Overpass verisi üzerinden mekansal kullanım ve yoğunluk haritaları.
            </div>

            {/* Land Use Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <MapPin size={18} className="text-orange-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Arazi Kullanımı</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">Ticari, eğitim ve donatı alanlarının overpass analizi.</p>

                <div className="flex flex-col gap-2 p-4 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl border border-slate-200/50 dark:border-slate-700/50 rounded-[16px] shadow-[0_4px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] transition-colors">
                    <div className="flex items-center gap-2.5">
                        <div className="w-2.5 h-2.5 rounded-[4px] bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.5)]"></div>
                        <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-300 transition-colors">Ticari Alanlar</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <div className="w-2.5 h-2.5 rounded-[4px] bg-purple-400 shadow-[0_0_10px_rgba(192,132,252,0.5)]"></div>
                        <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-300 transition-colors">Eğitim Tesisleri</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <div className="w-2.5 h-2.5 rounded-[4px] bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]"></div>
                        <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-300 transition-colors">Park & Rekreasyon</span>
                    </div>
                </div>

                <div className="flex gap-2 mt-3">
                    <button
                        onClick={handleFetchLandUse}
                        disabled={loadingLand}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 disabled:bg-slate-50 border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition-all flex items-center justify-center gap-2 shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        {loadingLand ? (
                            <div className="flex items-center justify-center w-full gap-1.5 animate-pulse">
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce"></div>
                                <span className="ml-1 opacity-70">Yükleniyor...</span>
                            </div>
                        ) : "Sınıfları Yükle"}
                    </button>
                    {landActive && (
                        <button
                            onClick={removeLandUse}
                            className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm"
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Heatmap Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Activity size={18} className="text-pink-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Isı Haritası</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">POI yoğunluğuna dayalı yaya potansiyeli analizi.</p>
                <div className="flex gap-2">
                    <button
                        onClick={handleFetchHeatmap}
                        disabled={loadingHeatmap}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 disabled:bg-slate-50 border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-pink-600 dark:text-pink-400 transition-all flex items-center justify-center gap-2 shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        {loadingHeatmap ? (
                            <div className="flex items-center justify-center w-full gap-1.5 animate-pulse">
                                <div className="w-1.5 h-1.5 bg-pink-500/60 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                <div className="w-1.5 h-1.5 bg-pink-500/60 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                <div className="w-1.5 h-1.5 bg-pink-500/60 rounded-full animate-bounce"></div>
                                <span className="ml-1 opacity-80">Hesaplanıyor...</span>
                            </div>
                        ) : "Yoğunluğu Hesapla"}
                    </button>
                    {heatmapActive && (
                        <button
                            onClick={removeHeatmap}
                            className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm"
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Isochrone Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Milestone size={18} className="text-cyan-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Erişilebilirlik</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">Harita merkezinden 5, 10, 15 dk yürüme alanı.</p>
                <div className="flex gap-2">
                    <button
                        onClick={handleFetchIsochrone}
                        disabled={loadingIsochrone}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 disabled:bg-slate-50 border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-cyan-600 dark:text-cyan-400 transition-all flex items-center justify-center gap-2 shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        {loadingIsochrone ? (
                            <div className="flex items-center justify-center w-full gap-1.5 animate-pulse">
                                <div className="w-1.5 h-1.5 bg-cyan-600/60 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                <div className="w-1.5 h-1.5 bg-cyan-600/60 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                <div className="w-1.5 h-1.5 bg-cyan-600/60 rounded-full animate-bounce"></div>
                                <span className="ml-1 opacity-80">Çiziliyor...</span>
                            </div>
                        ) : "İzohron Çiz"}
                    </button>
                    {isochroneActive && (
                        <button
                            onClick={removeIsochrone}
                            className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm"
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default FunctionalTab;
