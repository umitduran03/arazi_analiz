import React, { useState } from 'react';
import { Target, Eye, Maximize, Trash2 } from 'lucide-react';
import { generateBuffers, generateViewCorridor, generateSensoryVectors } from '../../utils/spatial';

const ConceptualTab = ({ mapInstance }) => {
    const [buffersActive, setBuffersActive] = useState(false);
    const [viewActive, setViewActive] = useState(false);
    const [viewDirection, setViewDirection] = useState('south');
    const [sensoryActive, setSensoryActive] = useState(false);

    // Use current map center dynamically
    const getCenter = () => mapInstance ? [mapInstance.getCenter().lng, mapInstance.getCenter().lat] : [0, 0];

    const handleBuffers = () => {
        if (!mapInstance) return;
        const data = generateBuffers(getCenter());

        if (mapInstance.getSource('custom-buffers')) {
            mapInstance.getSource('custom-buffers').setData(data);
        } else {
            mapInstance.addSource('custom-buffers', { type: 'geojson', data });
            mapInstance.addLayer({
                id: 'custom-buffers-fill',
                type: 'fill',
                source: 'custom-buffers',
                slot: 'middle',
                paint: {
                    'fill-color': '#f59e0b', // amber-500 (warm gold instead of cold cyan)
                    'fill-opacity': 0.1
                }
            });
            mapInstance.addLayer({
                id: 'custom-buffers-line',
                type: 'line',
                source: 'custom-buffers',
                slot: 'middle',
                paint: {
                    'line-color': '#f59e0b', // amber-500
                    'line-width': 1.5,
                    'line-dasharray': [2, 2]
                }
            });
        }
        setBuffersActive(true);
    };

    const removeBuffers = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('custom-buffers-fill')) mapInstance.removeLayer('custom-buffers-fill');
        if (mapInstance.getLayer('custom-buffers-line')) mapInstance.removeLayer('custom-buffers-line');
        if (mapInstance.getSource('custom-buffers')) mapInstance.removeSource('custom-buffers');
        setBuffersActive(false);
    };

    const handleViewCorridor = (direction = viewDirection) => {
        if (!mapInstance) return;
        const data = generateViewCorridor(getCenter(), direction);

        if (mapInstance.getSource('custom-viewshed')) {
            mapInstance.getSource('custom-viewshed').setData(data);
        } else {
            mapInstance.addSource('custom-viewshed', { type: 'geojson', data });
            mapInstance.addLayer({
                id: 'custom-viewshed-fill',
                type: 'fill',
                source: 'custom-viewshed',
                slot: 'middle',
                paint: {
                    'fill-color': '#6366f1', // indigo-500 (more professional, slightly muted purple)
                    'fill-opacity': 0.2
                }
            });
        }
        setViewActive(true);
    };

    const handleDirectionChange = (dir) => {
        setViewDirection(dir);
        if (viewActive) {
            handleViewCorridor(dir);
        }
    };

    const removeViewCorridor = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('custom-viewshed-fill')) mapInstance.removeLayer('custom-viewshed-fill');
        if (mapInstance.getSource('custom-viewshed')) mapInstance.removeSource('custom-viewshed');
        setViewActive(false);
    };

    const handleSensory = () => {
        if (!mapInstance) return;
        const data = generateSensoryVectors(getCenter());

        if (mapInstance.getSource('custom-sensory')) {
            mapInstance.getSource('custom-sensory').setData(data);
        } else {
            mapInstance.addSource('custom-sensory', { type: 'geojson', data });
            mapInstance.addLayer({
                id: 'custom-sensory-line',
                type: 'line',
                source: 'custom-sensory',
                slot: 'middle',
                paint: {
                    'line-color': '#f97316', // orange-500
                    'line-width': 2,
                    'line-opacity': 0.8
                }
            });
        }
        setSensoryActive(true);
    };

    const removeSensory = () => {
        if (!mapInstance) return;
        if (mapInstance.getLayer('custom-sensory-line')) mapInstance.removeLayer('custom-sensory-line');
        if (mapInstance.getSource('custom-sensory')) mapInstance.removeSource('custom-sensory');
        setSensoryActive(false);
    };

    return (
        <div className="flex flex-col gap-6 animate-in fade-in duration-300">
            <div className="bg-blue-50/50 dark:bg-blue-900/20 backdrop-blur-md border border-blue-100/50 dark:border-blue-800/50 rounded-[14px] p-4 text-[12px] leading-relaxed text-blue-800/80 dark:text-blue-300/80 shadow-[0_2px_8px_rgba(59,130,246,0.02)] transition-colors">
                Analizler haritanın o anki "Merkez" koordinatına ({getCenter()[0].toFixed(3)}, {getCenter()[1].toFixed(3)}) göre hesaplanır. Gezindikçe güncellenir.
            </div>

            {/* Buffers Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Target size={18} className="text-amber-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Kentsel Boşluk & Hub Potansiyeli</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">Merkez noktadan dışa doğru 100m, 300m ve 500m etki alanları.</p>
                <div className="flex gap-2">
                    <button
                        onClick={handleBuffers}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        Buffer Çemberlerini Çiz
                    </button>
                    {buffersActive && (
                        <button onClick={removeBuffers} className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm">
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Viewshed Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Eye size={18} className="text-indigo-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Görüş Analizi (Viewshed)</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">
                    Merkezden {viewDirection === 'north' ? 'kuzeye' : viewDirection === 'south' ? 'güneye' : viewDirection === 'east' ? 'doğuya' : 'batıya'} açılan View Corridor poligonu.
                </p>

                {/* Direction Selector Overlay */}
                <div className="flex gap-1.5 mb-3 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl" role="group">
                    {[
                        { id: 'north', label: 'Kuzey' },
                        { id: 'south', label: 'Güney' },
                        { id: 'east', label: 'Doğu' },
                        { id: 'west', label: 'Batı' }
                    ].map(dir => (
                        <button
                            key={dir.id}
                            onClick={() => handleDirectionChange(dir.id)}
                            className={`flex-1 py-1.5 text-[12px] font-bold rounded-lg transition-all duration-300 ${viewDirection === dir.id
                                ? 'bg-white dark:bg-slate-600 text-indigo-600 dark:text-indigo-300 shadow-[0_2px_8px_rgba(0,0,0,0.06)] scale-[1.02]'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                                }`}
                        >
                            {dir.label}
                        </button>
                    ))}
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={handleViewCorridor}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        Görüş Konisini Oluştur
                    </button>
                    {viewActive && (
                        <button onClick={removeViewCorridor} className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm">
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Sensory Section */}
            <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                    <Maximize size={18} className="text-orange-500" />
                    <h2 className="text-[15px] font-bold text-slate-800 dark:text-white transition-colors">Duyusal Harita</h2>
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-3 transition-colors">Ana arterlerden merkeze yönelen gürültü/duyusal vektörler.</p>
                <div className="flex gap-2">
                    <button
                        onClick={handleSensory}
                        className="flex-1 py-3 px-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl hover:bg-white dark:hover:bg-slate-700 border border-slate-200/60 dark:border-slate-700/60 rounded-[14px] text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                        Ses Vektörlerini Ekle
                    </button>
                    {sensoryActive && (
                        <button onClick={removeSensory} className="p-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 border border-rose-100 dark:border-rose-500/20 rounded-[14px] transition-colors shadow-sm">
                            <Trash2 size={16} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ConceptualTab;
