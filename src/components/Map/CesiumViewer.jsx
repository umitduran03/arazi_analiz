import React, { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { Layers } from 'lucide-react';

const CESIUM_ION_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJmZjQzNDZjOS1jYmEyLTQ2ZGItYWVjMi01OGY4NDY0YWU0ZGUiLCJpZCI6Mzk1ODQ1LCJpYXQiOjE3NzIyODYzMzN9.igL61UxIpEa-KJB_lqF8kCYKb6GbJOOsDZijNcYMvp8'; // Passed from user

const CesiumViewer = ({ mapState, setMapState, isAreaAnalysisActive, setIsAreaAnalysisActive, setAreaStats }) => {
    const cesiumContainer = useRef(null);
    const viewerRef = useRef(null);

    // Drawing references
    const handlerRef = useRef(null);
    const drawShapeRef = useRef(null);
    const drawCenterRef = useRef(null);

    // Approximate formula to translate Mapbox zoom to altitude
    const zoomToAltitude = (zoom) => {
        return 35000000 / Math.pow(2, zoom);
    };

    const altitudeToZoom = (altitude) => {
        return Math.log2(35000000 / altitude);
    };

    useEffect(() => {
        if (viewerRef.current || !cesiumContainer.current) return;

        let viewer;

        const initCesium = async () => {
            if (viewerRef.current) return;

            // Set the provided Cesium Ion Access Token
            Cesium.Ion.defaultAccessToken = CESIUM_ION_TOKEN;

            const terrainProvider = await Cesium.createWorldTerrainAsync();
            viewer = new Cesium.Viewer(cesiumContainer.current, {
                terrainProvider: terrainProvider,
                baseLayerPicker: false,
                geocoder: false,
                homeButton: false,
                infoBox: false,
                navigationHelpButton: false,
                sceneModePicker: false,
                timeline: false,
                animation: false,
                fullscreenButton: false
            });

            viewerRef.current = viewer;

            // Optional: makes 3D items rest properly on terrain
            viewer.scene.globe.depthTestAgainstTerrain = true;

            // Explicitly enable free camera navigation
            viewer.scene.screenSpaceCameraController.enableTilt = true;
            viewer.scene.screenSpaceCameraController.enableZoom = true;
            viewer.scene.screenSpaceCameraController.enableRotate = true;

            // Sync initial camera position from Mapbox state
            const targetPitch = Math.max(45, mapState.pitch || 45); // Gerçeklik hissi için en az 45 derece açı

            // 1. Get the real elevation of the terrain at the center coordinate
            const positions = [Cesium.Cartographic.fromDegrees(mapState.center[0], mapState.center[1])];
            try {
                await Cesium.sampleTerrainMostDetailed(terrainProvider, positions);
            } catch (err) {
                console.warn("Terrain sampling failed, using 0 altitude", err);
            }
            const groundHeight = positions[0].height || 0;

            // 2. Create a bounding sphere at the center coordinate ON THE GROUND
            const centerCartesian = Cesium.Cartesian3.fromDegrees(
                mapState.center[0],
                mapState.center[1],
                groundHeight
            );
            const boundingSphere = new Cesium.BoundingSphere(centerCartesian, 0);

            // 3. Calculate camera offset
            const heading = Cesium.Math.toRadians(mapState.bearing || 0);
            const pitch = Cesium.Math.toRadians(targetPitch - 90);
            const range = Math.max(zoomToAltitude(mapState.zoom), 300);

            // 4. Fly to the bounding sphere (focal point)
            viewer.camera.flyToBoundingSphere(boundingSphere, {
                offset: new Cesium.HeadingPitchRange(heading, pitch, range),
                duration: 2.5
            });

            // Update Mapbox state when Cesium camera stops moving
            viewer.camera.moveEnd.addEventListener(() => {
                const camera = viewer.camera;
                const positionCartographic = Cesium.Cartographic.fromCartesian(camera.positionWC);

                if (positionCartographic) {
                    const lng = Cesium.Math.toDegrees(positionCartographic.longitude);
                    const lat = Cesium.Math.toDegrees(positionCartographic.latitude);
                    const height = positionCartographic.height;
                    const heading = Cesium.Math.toDegrees(camera.heading);
                    const pitch = Cesium.Math.toDegrees(camera.pitch) + 90;

                    setMapState({
                        center: [lng, lat],
                        zoom: altitudeToZoom(height),
                        bearing: heading,
                        pitch: Math.max(0, Math.min(pitch, 85)), // Clamp to mapbox limits roughly
                        bounds: null
                    });
                    viewer.scene.requestRender();
                }
            });
        };

        // Fire init
        initCesium();

        return () => {
            if (viewerRef.current && !viewerRef.current.isDestroyed()) {
                viewerRef.current.destroy();
                viewerRef.current = null;
            }
        };
    }, []);

    // Cesium Dynamic Area Analysis logic
    useEffect(() => {
        const viewer = viewerRef.current;
        if (!viewer) return;

        if (isAreaAnalysisActive) {
            const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
            handlerRef.current = handler;
            let isDrawing = false;

            // Mouse icon update
            viewer.canvas.style.cursor = 'crosshair';

            handler.setInputAction((click) => {
                const ray = viewer.camera.getPickRay(click.position);
                if (!ray) return;
                const earthPosition = viewer.scene.globe.pick(ray, viewer.scene);

                if (Cesium.defined(earthPosition)) {
                    isDrawing = true;
                    drawCenterRef.current = earthPosition;
                    viewer.scene.screenSpaceCameraController.enableInputs = false; // Disable camera panning

                    if (drawShapeRef.current) {
                        viewer.entities.remove(drawShapeRef.current);
                    }

                    drawShapeRef.current = viewer.entities.add({
                        position: earthPosition,
                        ellipse: {
                            semiMajorAxis: 1.0,
                            semiMinorAxis: 1.0,
                            material: Cesium.Color.fromCssColorString('#f43f5e').withAlpha(0.2), // rose-500
                            outline: true,
                            outlineColor: Cesium.Color.fromCssColorString('#f43f5e'),
                            outlineWidth: 3.0,
                            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
                        }
                    });
                }
            }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

            handler.setInputAction((movement) => {
                if (!isDrawing || !drawCenterRef.current) return;

                const ray = viewer.camera.getPickRay(movement.endPosition);
                if (!ray) return;
                const newCartesian = viewer.scene.globe.pick(ray, viewer.scene);

                if (Cesium.defined(newCartesian) && drawShapeRef.current) {
                    const radius = Cesium.Cartesian3.distance(drawCenterRef.current, newCartesian);
                    if (radius > 1) {
                        drawShapeRef.current.ellipse.semiMajorAxis = radius;
                        drawShapeRef.current.ellipse.semiMinorAxis = radius;
                    }
                }
            }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

            handler.setInputAction((click) => {
                if (!isDrawing) return;
                isDrawing = false;
                viewer.scene.screenSpaceCameraController.enableInputs = true;

                const ray = viewer.camera.getPickRay(click.position);
                if (!ray) return;
                const newCartesian = viewer.scene.globe.pick(ray, viewer.scene);

                if (Cesium.defined(newCartesian) && drawCenterRef.current) {
                    const radius = Cesium.Cartesian3.distance(drawCenterRef.current, newCartesian);
                    const area = Math.PI * radius * radius;

                    // In true Reality Mode, we don't extract buildings as OSM buildings are heavily removed for aesthetics.
                    if (setAreaStats) {
                        setAreaStats({
                            area: Math.round(area),
                            density: 0,
                            buildingCount: 0
                        });
                    }
                }
            }, Cesium.ScreenSpaceEventType.LEFT_UP);

        } else {
            // Clean up drawing state when mode exits
            viewer.canvas.style.cursor = 'default';
            if (handlerRef.current) {
                handlerRef.current.destroy();
                handlerRef.current = null;
            }
            if (viewer.scene) {
                viewer.scene.screenSpaceCameraController.enableInputs = true;
            }
            if (drawShapeRef.current) {
                viewer.entities.remove(drawShapeRef.current);
                drawShapeRef.current = null;
                drawCenterRef.current = null;
            }
        }

        return () => {
            if (handlerRef.current && !handlerRef.current.isDestroyed()) {
                handlerRef.current.destroy();
                handlerRef.current = null;
            }
        };
    }, [isAreaAnalysisActive, setAreaStats]);

    // Handle Escape Key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isAreaAnalysisActive) {
                if (setIsAreaAnalysisActive) setIsAreaAnalysisActive(false);
                if (setAreaStats) setAreaStats({ area: 0, density: 0, buildingCount: 0 });
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isAreaAnalysisActive, setIsAreaAnalysisActive, setAreaStats]);

    return (
        <div className="absolute inset-0 w-full h-full bg-slate-900 animate-in fade-in zoom-in-95 duration-500">
            <div ref={cesiumContainer} className="absolute inset-0 w-full h-full" />

            {/* Cinematic Overlay / HUD */}
            <div className="absolute bottom-6 left-[24px] right-6 flex justify-end items-center gap-4 z-40 pointer-events-none">
                <div className="bg-emerald-500/20 backdrop-blur-md border border-emerald-500/50 px-4 py-2 rounded-lg text-emerald-300 text-xs font-semibold flex items-center gap-2 shadow-[0_0_15px_rgba(16,185,129,0.3)] pointer-events-auto">
                    <Layers size={16} />
                    Cesium Ion 3D Aktif (Dünya Topoğrafyası)
                </div>
            </div>
        </div>
    );
};

export default CesiumViewer;
