import React from 'react';
import { CloudSun, Building2, Layers, Eye, Map as MapIcon, Globe, Sun, Moon } from 'lucide-react';
import EnvironmentalTab from '../Tabs/EnvironmentalTab';
import MorphologyTab from '../Tabs/MorphologyTab';
import FunctionalTab from '../Tabs/FunctionalTab';
import ConceptualTab from '../Tabs/ConceptualTab';

const tabs = [
    { id: 'environmental', label: 'Çevresel', icon: CloudSun },
    { id: 'morphology', label: 'Morfoloji', icon: Building2 },
    { id: 'functional', label: 'İşlevsel', icon: Layers },
    { id: 'conceptual', label: 'Kavramsal', icon: Eye }
];

const Sidebar = ({ activeTab, setActiveTab, mapInstance, engineMode, setEngineMode, isDarkMode, setIsDarkMode, isSunDiagramActive, setIsSunDiagramActive, sunTime, shadowsEnabled, setShadowsEnabled }) => {
    return (
        <div className="w-[420px] flex flex-col h-full bg-white/70 dark:bg-slate-900/70 backdrop-blur-3xl border-r border-slate-200/50 dark:border-slate-800/50 shadow-[4px_0_32px_rgba(0,0,0,0.03)] dark:shadow-[4px_0_32px_rgba(0,0,0,0.3)] z-10 flex-shrink-0 relative overflow-hidden">
            {/* Top Header Area */}
            <div className="p-6 pb-4">
                <div className="flex justify-between items-start">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-[28px] font-extrabold tracking-tight text-slate-800 dark:text-white leading-none transition-colors">
                            Saha Analizi
                        </h1>
                        <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300 tracking-wide mt-1 transition-colors">
                            Kentsel Veri Analiz Platformu
                        </p>
                    </div>
                    <button
                        onClick={() => setIsDarkMode(!isDarkMode)}
                        className="p-2.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 transition-colors shadow-sm"
                        title={isDarkMode ? "Aydınlık Moda Geç" : "Karanlık Moda Geç"}
                    >
                        {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
                    </button>
                </div>

                {/* Apple-style Segmented Control */}
                <div className="mt-8 bg-slate-100/80 dark:bg-slate-800/80 p-1 rounded-[14px] flex items-center relative isolation-auto shadow-inner border border-black/[0.03] dark:border-white/[0.02] transition-colors">
                    <div
                        className={`absolute inset-y-1 w-[calc(50%-4px)] flex-1 rounded-[10px] bg-white dark:bg-slate-700 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 dark:ring-white/5 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] z-0 ${engineMode === 'mapbox' ? 'translate-x-0' : 'translate-x-[calc(100%+8px)]'}`}
                    />
                    <button
                        onClick={() => setEngineMode('mapbox')}
                        className={`relative z-10 flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-[10px] text-[13px] font-semibold transition-colors duration-200 ${engineMode === 'mapbox'
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                            }`}
                    >
                        <MapIcon size={16} className={engineMode === 'mapbox' ? 'stroke-[2.5]' : 'stroke-2'} />
                        Analiz Modu
                    </button>
                    <button
                        onClick={() => setEngineMode('cesium')}
                        className={`relative z-10 flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-[10px] text-[13px] font-semibold transition-colors duration-200 ${engineMode === 'cesium'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                            }`}
                    >
                        <Globe size={16} className={engineMode === 'cesium' ? 'stroke-[2.5]' : 'stroke-2'} />
                        Gerçeklik Modu
                    </button>
                </div>

                {/* Sun Diagram Premium Toggle */}
                {engineMode === 'mapbox' && (
                    <button
                        onClick={() => setIsSunDiagramActive(!isSunDiagramActive)}
                        className={`mt-4 w-full relative flex items-center justify-between p-3 rounded-2xl border transition-all duration-300 overflow-hidden group ${isSunDiagramActive
                            ? 'bg-amber-500/10 border-amber-500/30 dark:bg-amber-500/20 dark:border-amber-400/30 shadow-[0_4px_20px_rgba(245,158,11,0.15)] dark:shadow-[0_4px_20px_rgba(245,158,11,0.25)]'
                            : 'bg-white/50 hover:bg-white dark:bg-slate-800/50 dark:hover:bg-slate-800 border-slate-200/50 dark:border-slate-700/50 shadow-sm'
                            }`}
                    >
                        <div className="flex items-center gap-3 relative z-10">
                            <div className={`p-2 rounded-xl transition-colors duration-300 ${isSunDiagramActive ? 'bg-amber-500 text-white shadow-md' : 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'}`}>
                                <Sun size={18} className={isSunDiagramActive ? 'animate-[spin_10s_linear_infinite]' : ''} />
                            </div>
                            <div className="flex flex-col items-start gap-0.5">
                                <span className={`text-[14px] font-bold tracking-tight transition-colors ${isSunDiagramActive ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'}`}>Sun Diagram</span>
                                <span className="text-[11px] font-semibold text-slate-500/80 dark:text-slate-400">İnteraktif Güneş & Gölge Analizi</span>
                            </div>
                        </div>
                        <div className={`relative w-10 h-5.5 rounded-full transition-colors duration-300 ease-in-out z-10 ${isSunDiagramActive ? 'bg-amber-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
                            <div className={`absolute top-[2px] left-[2px] w-4.5 h-4.5 bg-white rounded-full shadow-sm transition-transform duration-300 ease-in-out ${isSunDiagramActive ? 'translate-x-[18px]' : 'translate-x-0'}`} />
                        </div>
                    </button>
                )}
            </div>

            {engineMode === 'mapbox' ? (
                <>
                    {/* Modern Floating Tabs */}
                    <div className="px-4 pb-2">
                        <div className="flex items-center justify-between bg-slate-50/80 dark:bg-slate-800/50 p-1.5 rounded-2xl border border-slate-100/50 dark:border-slate-700/50 transition-colors">
                            {tabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`relative flex-1 py-3 flex flex-col items-center gap-1.5 rounded-xl transition-all duration-300
                                    ${activeTab === tab.id
                                            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-[0_4px_12px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.3)] ring-1 ring-black/[0.02] dark:ring-white/[0.05] scale-[1.02]'
                                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-300 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-700/50'}`}
                                >
                                    <tab.icon size={20} className={`transition-transform duration-300 ${activeTab === tab.id ? 'stroke-[2.5]' : 'stroke-2'}`} />
                                    <span className={`text-[10px] font-bold tracking-wider uppercase transition-opacity duration-300 ${activeTab === tab.id ? 'opacity-100' : 'opacity-70'}`}>
                                        {tab.label}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto px-6 pt-4 pb-6 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                        {activeTab === 'environmental' && <EnvironmentalTab mapInstance={mapInstance} sunTime={sunTime} shadowsEnabled={shadowsEnabled} setShadowsEnabled={setShadowsEnabled} />}
                        {activeTab === 'morphology' && <MorphologyTab mapInstance={mapInstance} />}
                        {activeTab === 'functional' && <FunctionalTab mapInstance={mapInstance} />}
                        {activeTab === 'conceptual' && <ConceptualTab mapInstance={mapInstance} />}
                    </div>
                </>
            ) : (
                <div className="flex-1 p-8 flex items-center justify-center flex-col text-center transition-colors">
                    <div className="w-24 h-24 mb-6 rounded-full bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800/50 flex items-center justify-center transition-colors">
                        <Globe size={40} className="text-emerald-500 dark:text-emerald-400" />
                    </div>
                    <h3 className="text-[19px] font-bold text-slate-800 dark:text-white tracking-tight transition-colors">Cesium ion 3D Gerçeklik Modu</h3>
                    <p className="text-[14px] font-medium leading-relaxed text-slate-600 dark:text-slate-300 mt-3 max-w-[280px] transition-colors">
                        Cesium altyapısı ile sunulan 3 boyutlu dünya topoğrafyası ve yüksek çözünürlüklü uydu verisidir.
                    </p>
                </div>
            )}
        </div>
    );
};

export default Sidebar;
