import React, { useState, useEffect } from 'react';
import { Sun, Wind, Mountain, Trash2, Loader2 } from 'lucide-react';
import { updateSunlight, generateWindVectors } from '../../utils/spatial';

const EnvironmentalTab = ({ mapInstance, sunTime, shadowsEnabled, setShadowsEnabled }) => {
    const [terrainEnabled, setTerrainEnabled] = useState(true);
    const [windActive, setWindActive] = useState(false);

    const [timeHours, setTimeHours] = useState(12);

    // Handle Sunlight & Shadows Reset
    useEffect(() => {
        if (!mapInstance || !mapInstance.isStyleLoaded()) return;

        if (shadowsEnabled) {
            // Actively drive the shadows from this slider
            const date = new Date();
            date.setHours(timeHours, 0, 0, 0);
            updateSunlight(mapInstance, date);
        } else {
            try {
                if (mapInstance.getStyle()?.name === 'Mapbox Standard' || mapInstance.getStyle()?.sprite?.includes('standard')) {
                    mapInstance.setConfigProperty('basemap', 'lightPreset', 'day');
                } else {
                    // Reset custom lights to default bright ambient for light-v11
                    mapInstance.setLights([
                        {
                            id: "sun",
                            type: "directional",
                            properties: {
                                direction: [210, 45],
                                color: "#ffffff",
                                intensity: 0.5,
                                "cast-shadows": false
                            }
                        },
                        {
                            id: "ambient",
                            type: "ambient",
                            properties: {
                                color: "#f1f5f9",
                                intensity: 0.5
                            }
                        }
                    ]);
                }
            } catch (e) {
                console.error("Failed to reset standard lighting", e);
            }
        }
    }, [shadowsEnabled, timeHours, mapInstance]);

    // Handle Terrain Toggle
    useEffect(() => {
        if (!mapInstance || !mapInstance.isStyleLoaded()) return;

        if (terrainEnabled) {
            mapInstance.setTerrain({ 'source': 'mapbox-dem', 'exaggeration': 1.5 });
        } else {
            mapInstance.setTerrain(null);
        }
    }, [terrainEnabled, mapInstance]);

    // Handle Wind Vectors
    const [windLoading, setWindLoading] = useState(false);

    const handleWindVectors = async () => {
        if (!mapInstance) return;
        setWindLoading(true);

        try {
            const windData = await generateWindVectors(mapInstance);

            if (mapInstance.getSource('wind-vectors')) {
                mapInstance.getSource('wind-vectors').setData(windData);
            } else {
                mapInstance.addSource('wind-vectors', {
                    type: 'geojson',
                    data: windData
                });

                mapInstance.addLayer({
                    id: 'wind-lines',
                    type: 'line',
                    source: 'wind-vectors',
                    slot: 'top', // Forces lines to render above Mapbox Standard 3D buildings
                    paint: {
                        'line-color': '#0ea5e9', // bright sky blue for wind
                        'line-width': 3,
                        'line-opacity': 0.8
                    },
                    layout: {
                        'line-cap': 'round',
                        'line-join': 'round'
                    }
                });
            }
            setWindActive(true);
        } catch (error) {
            console.error(error);
            alert("Rüzgar verisi çekilirken hata oluştu.");
        } finally {
            setWindLoading(false);
        }
    };

    const removeWindVectors = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('wind-lines')) mapInstance.removeLayer('wind-lines');
        if (mapInstance.getSource('wind-vectors')) mapInstance.removeSource('wind-vectors');
        setWindActive(false);
    };

    return (
        <div className="flex flex-col gap-6 animate-in fade-in duration-300">
            {/* Sunlight & Shadows Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Sun size={18} className="text-amber-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Güneş & Gölge Analizi</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">Mevsimsel güneş açıları ve gölge düşümleri.</p>
                <div className="p-4 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl border border-slate-200/50 dark:border-slate-700/50 rounded-[16px] shadow-[0_4px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] flex flex-col gap-4 transition-colors">
                    <label className="flex items-center gap-3 cursor-pointer group">
                        <div className="relative flex items-center justify-center">
                            <input
                                type="checkbox"
                                checked={shadowsEnabled}
                                onChange={(e) => setShadowsEnabled(e.target.checked)}
                                className="peer appearance-none w-5 h-5 rounded-[6px] border border-slate-300 dark:border-slate-600 bg-white/50 dark:bg-slate-700/50 checked:bg-blue-500 checked:border-blue-500 transition-all cursor-pointer"
                            />
                            {shadowsEnabled && <div className="absolute inset-x-0 w-2 h-2 m-auto bg-white rounded-[2px] pointer-events-none" />}
                        </div>
                        <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Gölge Simülasyonunu Aç</span>
                    </label>

                    {shadowsEnabled && (
                        <div className="animate-in fade-in slide-in-from-top-1 duration-300 pt-2">
                            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 font-medium mb-3 px-1">
                                <span>06:00</span>
                                <span className="text-blue-600 dark:text-blue-400 font-bold px-3 py-1 bg-blue-50 dark:bg-blue-500/10 rounded-full">{timeHours}:00</span>
                                <span>20:00</span>
                            </div>
                            <input
                                type="range"
                                min="6"
                                max="20"
                                step="1"
                                value={timeHours}
                                onChange={(e) => setTimeHours(parseInt(e.target.value))}
                                className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-600 transition-all"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Wind Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Wind size={18} className="text-blue-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Rüzgar & Hava Akımı</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">Gerçek zamanlı hava durumu (Open-Meteo) vektörel analizi.</p>
                <div className="flex gap-2">
                    <button
                        onClick={handleWindVectors}
                        disabled={windLoading}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 disabled:bg-slate-50 border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition-all flex items-center justify-center gap-2 shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        {windLoading ? (
                            <div className="flex items-center justify-center w-full gap-1.5 animate-pulse">
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                <div className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce"></div>
                                <span className="ml-1 opacity-70">Hesaplanıyor...</span>
                            </div>
                        ) : "Vektörleri Hesapla"}
                    </button>
                    {windActive && (
                        <button
                            onClick={removeWindVectors}
                            className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm"
                        >
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Terrain Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Mountain size={18} className="text-emerald-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Topoğrafya</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">3D arazi yükseltilerini belirginleştirme.</p>
                <label className="flex items-center justify-between cursor-pointer p-4 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl rounded-[16px] border border-slate-200/50 dark:border-slate-700/50 shadow-[0_4px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] group transition-colors">
                    <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Terrain RGB</span>
                    <div className={`relative w-11 h-6 rounded-full transition-colors duration-300 ease-in-out ${terrainEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}>
                        <div className={`absolute top-[2px] left-[2px] w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-300 ease-in-out ${terrainEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                    </div>
                    <input
                        type="checkbox"
                        checked={terrainEnabled}
                        onChange={(e) => setTerrainEnabled(e.target.checked)}
                        className="sr-only"
                    />
                </label>
            </div>
        </div>
    );
};

export default EnvironmentalTab;
