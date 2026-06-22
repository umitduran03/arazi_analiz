import { useState, useEffect } from 'react';
import { Target, X, Moon, Sun, Info, Download, Loader2, Sparkles } from 'lucide-react';
import Sidebar from './components/Sidebar/Sidebar';
import MapboxViewer from './components/Map/MapboxViewer';
import CesiumViewer from './components/Map/CesiumViewer';
import FloatingPanel from './components/Map/FloatingPanel';
import MapExportModal from './components/Map/MapExportModal';
import StudioPanel from './components/Studio/StudioPanel';
import { exportPolygonAsDXF } from './utils/exportDXF';

function App() {
  const [activeTab, setActiveTab] = useState('environmental');
  const [engineMode, setEngineMode] = useState('mapbox'); // 'mapbox' or 'cesium'

  // Global state to pass between sidebar and map
  const [mapInstance, setMapInstance] = useState(null);
  const [mapState, setMapState] = useState({
    center: [35.2433, 38.9637], // Center of Turkey
    zoom: 5,
    pitch: 45,
    bearing: 0,
    bounds: null
  });

  // Dynamic Area Analysis State
  const [isAreaAnalysisActive, setIsAreaAnalysisActive] = useState(false);
  const [areaStats, setAreaStats] = useState({ area: 0, density: 0, buildingCount: 0 });
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [drawnPolygon, setDrawnPolygon] = useState(null); // Stores completed polygon [lng,lat][] for DXF export
  const [drawnBuildings, setDrawnBuildings] = useState([]); // Stores intersecting building coord arrays for DXF
  const [drawnRoads, setDrawnRoads] = useState([]); // Stores road polylines from Overpass API for DXF
  const [isExportMode, setIsExportMode] = useState(false); // hides UI during high-res map capture

  // Studio Mode State
  const [isStudioModeOpen, setIsStudioModeOpen] = useState(false);
  const [studioImage, setStudioImage] = useState(null); // dataURL from map capture or file upload

  // Interactive Sun Diagram State
  const [isSunDiagramActive, setIsSunDiagramActive] = useState(false);
  const [sunTime, setSunTime] = useState(12 * 60); // Default to noon (minutes from midnight 0-1440)
  const [sunCenter, setSunCenter] = useState(null); // The selected [lng, lat]
  const [sunRadius, setSunRadius] = useState(0.5); // Selection radius in km

  const [suncalcData, setSuncalcData] = useState(null); // Store active sunrise/set data for the UI cards
  const [shadowsEnabled, setShadowsEnabled] = useState(false); // Prop drilled down to MapboxViewer and EnvironmentalTab


  // Global Dark Mode Sync
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Handle ESC key for exiting interactive modes
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isStudioModeOpen) {
          setIsStudioModeOpen(false);
        } else if (isSunDiagramActive) {
          setIsSunDiagramActive(false);
          setSunCenter(null);
          setSuncalcData(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSunDiagramActive, isStudioModeOpen]);

  // Clear area analysis when switching to Cesium
  const handleEngineModeChange = (mode) => {
    setEngineMode(mode);
    if (mode === 'cesium') {
      setIsAreaAnalysisActive(false);
      setDrawnPolygon(null);
      setDrawnBuildings([]);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      {/* Hide sidebar and all UI overlays during export capture or Studio Mode */}
      {!isExportMode && !isStudioModeOpen && (
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mapInstance={mapInstance}
        engineMode={engineMode}
        setEngineMode={handleEngineModeChange}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        isSunDiagramActive={isSunDiagramActive}
        setIsSunDiagramActive={setIsSunDiagramActive}
        sunTime={sunTime}
        shadowsEnabled={shadowsEnabled}
        setShadowsEnabled={setShadowsEnabled}
      />)}
      <div className="flex-1 w-full h-full relative p-0 m-0">
        {engineMode === 'mapbox' ? (
          <MapboxViewer
            mapState={mapState}
            setMapState={setMapState}
            setMapInstance={setMapInstance}
            isAreaAnalysisActive={isAreaAnalysisActive}
            setIsAreaAnalysisActive={setIsAreaAnalysisActive}
            setAreaStats={setAreaStats}
            isSunDiagramActive={isSunDiagramActive}
            sunTime={sunTime}
            sunCenter={sunCenter}
            setSunCenter={setSunCenter}
            sunRadius={sunRadius}
            setSunRadius={setSunRadius}
            setSuncalcData={setSuncalcData}
            shadowsEnabled={shadowsEnabled}
            setDrawnPolygon={setDrawnPolygon}
            setDrawnBuildings={setDrawnBuildings}
            setDrawnRoads={setDrawnRoads}
            isStudioModeOpen={isStudioModeOpen}
          />
        ) : (
          <CesiumViewer
            mapState={mapState}
            setMapState={setMapState}
            isAreaAnalysisActive={isAreaAnalysisActive}
            setIsAreaAnalysisActive={setIsAreaAnalysisActive}
            setAreaStats={setAreaStats}
          />
        )}

        {/* Interactive Sun Diagram Global Time Slider UI */}
        {!isExportMode && !isStudioModeOpen && isSunDiagramActive && engineMode === 'mapbox' && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-50 pointer-events-auto flex justify-center w-[400px] max-w-[90vw] animate-in slide-in-from-bottom-8 duration-500">
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-3xl rounded-[20px] p-4 shadow-[0_12px_48px_rgba(0,0,0,0.15)] dark:shadow-[0_12px_48px_rgba(0,0,0,0.4)] border border-white/50 dark:border-slate-700/50 flex flex-col gap-3 w-full transition-all">

              {/* Top Glass Panel: Suncalc Data or Instruction */}
              <div className="flex justify-between items-center px-2 py-1 bg-slate-50/50 dark:bg-slate-800/50 rounded-xl border border-slate-100/50 dark:border-slate-700/50 relative">
                {/* X Button */}
                <button
                  onClick={() => {
                    setIsSunDiagramActive(false);
                    setSunCenter(null);
                    setSuncalcData(null);
                  }}
                  className="absolute -top-3 -right-3 bg-rose-500 hover:bg-rose-600 text-white rounded-full p-1 shadow-lg transition-transform hover:scale-110 active:scale-95"
                  title="Kapat (ESC)"
                >
                  <X size={16} strokeWidth={3} />
                </button>

                {!sunCenter ? (
                  <div className="w-full flex items-center justify-center gap-1.5 text-slate-600 dark:text-slate-300 py-1.5 animate-pulse">
                    <Info size={14} className="text-amber-500" />
                    <span className="text-[12px] font-semibold tracking-wide">Merkezi belirleyin</span>
                  </div>
                ) : suncalcData ? (
                  <>
                    <div className="flex flex-col items-center flex-1">
                      <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Gün Doğumu</span>
                      <span className="text-[13px] font-extrabold text-slate-700 dark:text-slate-200">{suncalcData.sunriseStr}</span>
                    </div>
                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700/50"></div>
                    <div className="flex flex-col items-center flex-1">
                      <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Azimut/Yüks.</span>
                      <span className="text-[12px] font-bold text-amber-500">{Math.round((suncalcData.azimuth * 180) / Math.PI + 180)}° / {Math.round((suncalcData.altitude * 180) / Math.PI)}°</span>
                    </div>
                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700/50"></div>
                    <div className="flex flex-col items-center flex-1">
                      <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Gün Batımı</span>
                      <span className="text-[13px] font-extrabold text-slate-700 dark:text-slate-200">{suncalcData.sunsetStr}</span>
                    </div>
                  </>
                ) : null}
              </div>

              {/* Slider Area */}
              <div className={`flex justify-between items-center px-1 transition-opacity ${!sunCenter ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
                <span className="text-slate-500 dark:text-slate-400 font-bold text-[12px] flex items-center gap-1">
                  <Moon size={14} className="text-indigo-500 dark:text-indigo-400" /> 00:00
                </span>
                <div className="flex flex-col items-center">
                  <span className="text-2xl font-black text-amber-500 tracking-tight drop-shadow-sm leading-none">
                    {Math.floor(sunTime / 60).toString().padStart(2, '0')}:{(sunTime % 60).toString().padStart(2, '0')}
                  </span>
                  <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Yerel Zaman</span>
                </div>
                <span className="text-slate-500 dark:text-slate-400 font-bold text-[12px] flex items-center gap-1">
                  23:59 <Moon size={14} className="text-indigo-500 dark:text-indigo-400" />
                </span>
              </div>
              <div className={`relative w-full h-8 flex items-center group/slider transition-opacity ${!sunCenter ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
                <input
                  type="range"
                  min="0"
                  max="1439"
                  value={sunTime}
                  onChange={(e) => setSunTime(parseInt(e.target.value))}
                  className="w-full h-2.5 bg-slate-200/60 dark:bg-slate-800/60 rounded-full appearance-none outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:bg-gradient-to-tr [&::-webkit-slider-thumb]:from-amber-400 [&::-webkit-slider-thumb]:to-amber-300 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(251,191,36,0.6)] [&::-webkit-slider-thumb]:border-[2px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:cursor-grab active:[&::-webkit-slider-thumb]:cursor-grabbing [&::-webkit-slider-thumb]:transition-transform hover:[&::-webkit-slider-thumb]:scale-110 active:[&::-webkit-slider-thumb]:scale-95 cursor-pointer transition-all shadow-inner"
                  title="Güneş Saatini Ayarla"
                />
              </div>
            </div>
          </div>
        )}
        {/* Top-Right Action Buttons Group (Shifted left to avoid Mapbox Controls) */}
        {!isExportMode && !isStudioModeOpen && engineMode === 'mapbox' && (
          <div className="absolute top-6 right-[85px] z-50 pointer-events-auto flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
            
            {/* ALAN ANALİZİ button */}
            <button
              onClick={() => {
                setIsAreaAnalysisActive(!isAreaAnalysisActive);
                if (isAreaAnalysisActive) {
                  setAreaStats({ area: 0, density: 0, buildingCount: 0 });
                  setDrawnPolygon(null);
                  setDrawnBuildings([]);
                  setDrawnRoads([]);
                }
              }}
              className="relative flex items-center justify-center p-[2px] rounded-full overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.15)] transition-transform hover:scale-105 active:scale-95 group"
              title="Dinamik Alan Analizi"
            >
              {/* Animated LED Glow Ring */}
              <div className={`absolute -inset-[200%] animate-[spin_3s_linear_infinite] ${isAreaAnalysisActive
                ? 'bg-[conic-gradient(from_0deg,transparent_75%,#f43f5e_100%)]'
                : 'bg-[conic-gradient(from_0deg,transparent_75%,#3b82f6_100%)]'
                }`}></div>

              {/* Inner Button Pill */}
              <div className={`relative z-10 flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-full transition-all duration-300 ${isAreaAnalysisActive
                ? 'bg-rose-500 text-white backdrop-blur-xl shadow-[inset_0_0_12px_rgba(255,255,255,0.2)]'
                : 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-white backdrop-blur-xl shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)]'
                }`}>
                {isAreaAnalysisActive ? <X size={16} /> : <Target size={16} className="text-blue-600 drop-shadow-sm" />}
                <span className="text-[13px] font-bold tracking-wide whitespace-nowrap">
                  {isAreaAnalysisActive ? 'İPTAL ET' : 'ALAN ANALİZİ'}
                </span>
              </div>
            </button>

            {/* Pafta (Map Export) Button */}
            <MapExportModal
              mapInstance={mapInstance}
              onSetExportMode={setIsExportMode}
              onSendToStudio={(dataUrl) => {
                setStudioImage(dataUrl);
                setIsStudioModeOpen(true);
              }}
            />

            {/* AI Stüdyo Button */}
            <button
              onClick={() => setIsStudioModeOpen(true)}
              className="relative flex items-center justify-center p-[2px] rounded-full overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.15)] transition-transform hover:scale-105 active:scale-95 group"
              title="AI Mimari Stüdyo"
            >
              {/* Animated LED Glow Ring (Fuchsia-themed) */}
              <div className="absolute -inset-[200%] animate-[spin_5s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_75%,#d946ef_100%)]"></div>
              {/* Inner Button Pill */}
              <div className="relative z-10 flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-white backdrop-blur-xl transition-all duration-300 shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
                <Sparkles size={15} className="text-fuchsia-500" />
                <span className="text-[13px] font-bold tracking-wide whitespace-nowrap">AI Stüdyo</span>
              </div>
            </button>

          </div>
        )}

        {!isExportMode && !isStudioModeOpen && (
        <FloatingPanel
          isActive={isAreaAnalysisActive}
          onClose={() => setIsAreaAnalysisActive(false)}
          stats={areaStats}
          drawnPolygon={drawnPolygon}
          onExportDXF2D={() => exportPolygonAsDXF(drawnPolygon, 'arazi_siniri_2D.dxf', drawnBuildings, false, drawnRoads)}
          onExportDXF3D={() => exportPolygonAsDXF(drawnPolygon, 'arazi_siniri_3D.dxf', drawnBuildings, true, drawnRoads)}
        />
        )}

        {isExportMode && (
          <div className="absolute inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
            <div className="flex flex-col items-center gap-6 text-white text-center">
              <div className="relative">
                <Loader2 className="animate-spin text-violet-400" size={60} strokeWidth={2.5} />
                <div className="absolute inset-0 blur-xl bg-violet-500/30 animate-pulse rounded-full"></div>
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black tracking-tight">Yüksek Çözünürlüklü Pafta Hazırlanıyor</h2>
                <p className="text-white/60 text-sm font-medium">Lütfen bekleyin, harita ölçekleniyor ve render ediliyor...</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Studio Panel — Full-Screen Overlay */}
      <StudioPanel
        isOpen={isStudioModeOpen}
        onClose={() => setIsStudioModeOpen(false)}
        studioImage={studioImage}
        setStudioImage={setStudioImage}
        mapInstance={mapInstance}
      />
    </div>
  );
}

export default App;
