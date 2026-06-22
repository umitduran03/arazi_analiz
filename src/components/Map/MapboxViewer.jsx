import React, { useRef, useEffect, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import MapboxGeocoder from '@mapbox/mapbox-gl-geocoder';
import '@mapbox/mapbox-gl-geocoder/dist/mapbox-gl-geocoder.css';
import { Video, Loader2, Compass, Box } from 'lucide-react';
import * as turf from '@turf/turf';
import SunCalc from 'suncalc';
import * as THREE from 'three';
import { updateSunlight } from '../../utils/spatial';

// Using the provided Mapbox API Key
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

const MapboxViewer = ({
    mapState, setMapState, setMapInstance,
    isAreaAnalysisActive, setIsAreaAnalysisActive, setAreaStats,
    isSunDiagramActive, sunTime, sunCenter, setSunCenter, sunRadius, setSunRadius, setSuncalcData,
    shadowsEnabled, setDrawnPolygon, setDrawnBuildings, setDrawnRoads,
    isStudioModeOpen
}) => {
    const mapContainer = useRef(null);
    const mapRef = useRef(null);
    const [isCinematic, setIsCinematic] = useState(false);
    const rafRef = useRef(null);

    // Drawing State Refs
    const isDrawing = useRef(false);
    const drawCenter = useRef(null);
    const [isCalculating, setIsCalculating] = useState(false);
    const hourMarkersRef = useRef([]); // Track sun floating text markers globally to prevent zombies

    // ─── Shift map optical center and controls when Studio Mode is open ───
    useEffect(() => {
        if (!mapRef.current) return;
        
        // When studio is open, add 35vw padding to the right so map center and controls shift left
        const rightPadding = isStudioModeOpen ? window.innerWidth * 0.35 : 0;
        
        mapRef.current.easeTo({
            padding: { right: rightPadding, left: 0, top: 0, bottom: 0 },
            duration: 600
        });
    }, [isStudioModeOpen]);

    // ThreeJS configuration ref so the WebGL rendering loop has synchronous access without closure hell
    const sunConfigRef = useRef({ time: sunTime, center: sunCenter, radius: sunRadius, active: isSunDiagramActive });
    useEffect(() => {
        sunConfigRef.current = { time: sunTime, center: sunCenter, radius: sunRadius, active: isSunDiagramActive };
    }, [sunTime, sunCenter, sunRadius, isSunDiagramActive]);

    useEffect(() => {
        if (mapRef.current) return; // initialize map only once

        const map = new mapboxgl.Map({
            container: mapContainer.current,
            style: 'mapbox://styles/mapbox/standard', // Mapbox Standard for premium volumetric lighting & HD trees
            center: mapState.center,
            zoom: mapState.zoom,
            pitch: mapState.pitch,
            bearing: mapState.bearing,
            antialias: true,
            preserveDrawingBuffer: true // Required for canvas.toDataURL() screenshot export
        });

        map.on('style.load', () => {
            // Standard style configuration
            map.setConfigProperty('basemap', 'lightPreset', 'day');
            map.setConfigProperty('basemap', 'showPointOfInterestLabels', true);
            map.setConfigProperty('basemap', 'showPlaceLabels', true);
            map.setConfigProperty('basemap', 'showRoadLabels', true);
            map.setConfigProperty('basemap', 'show3dObjects', true); // Enables landmarks and HD 3D trees
        });

        mapRef.current = map;
        if (setMapInstance) setMapInstance(map);

        const geocoder = new MapboxGeocoder({
            accessToken: mapboxgl.accessToken,
            mapboxgl: mapboxgl,
            marker: false,
            flyTo: {
                duration: 3000,
                pitch: 0
            }
        });

        map.addControl(geocoder, 'top-left');

        // Add Navigation Control
        map.addControl(new mapboxgl.NavigationControl({
            visualizePitch: true
        }), 'top-right');

        const updateMapState = () => {
            setMapState({
                center: map.getCenter().toArray(),
                zoom: map.getZoom(),
                pitch: map.getPitch(),
                bearing: map.getBearing(),
                bounds: map.getBounds().toArray()
            });
        };

        map.on('moveend', updateMapState);
        map.on('zoomend', updateMapState);

        map.on('load', () => {
            // Force map to fill its container precisely to avoid 0x0 canvas bug
            map.resize();

            // Set the terrain globally (we can toggle this later)
            map.addSource('mapbox-dem', {
                'type': 'raster-dem',
                'url': 'mapbox://mapbox.mapbox-terrain-dem-v1',
                'tileSize': 512,
                'maxzoom': 14
            });
            map.setTerrain({ 'source': 'mapbox-dem', 'exaggeration': 1.5 });

            // The new Mapbox Standard theme includes built-in 3D buildings and trees.
            // No need to manually extrude composite layers anymore.

            updateMapState();
        });

        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            map.remove();
        };
    }, []);

    // Cinematic Rotation Loop
    useEffect(() => {
        if (!mapRef.current) return;
        let timeoutId = null;

        const rotateCamera = (timestamp) => {
            if (mapRef.current) {
                mapRef.current.rotateTo((timestamp / 150) % 360, { duration: 0 });
                rafRef.current = requestAnimationFrame(rotateCamera);
            }
        };

        if (isCinematic) {
            // Smoothly ease into 3D pitch before starting rotation
            mapRef.current.easeTo({ pitch: 60, duration: 1500 });
            timeoutId = setTimeout(() => {
                if (rafRef.current) cancelAnimationFrame(rafRef.current);
                rafRef.current = requestAnimationFrame(rotateCamera);
            }, 1500);
        } else {
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            if (mapRef.current) mapRef.current.stop(); // Stop any ongoing rotation
        }

        return () => {
            if (timeoutId) clearTimeout(timeoutId);
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, [isCinematic]);

    // Handle Escape Key for Interactive Modes
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (isAreaAnalysisActive) {
                    if (setIsAreaAnalysisActive) setIsAreaAnalysisActive(false);
                    if (setAreaStats) setAreaStats({ area: 0, density: 0, buildingCount: 0 });
                }
                if (isCinematic) {
                    setIsCinematic(false);
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isAreaAnalysisActive, isCinematic, setIsAreaAnalysisActive, setAreaStats]);


    // Dynamic Area Analysis (Freeform Polygon Drawing)
    useEffect(() => {
        if (!mapRef.current) return;
        const map = mapRef.current;
        let drawnPoints = [];
        let isDrawingPolygon = false;

        const updatePolygonSource = (points, isClosed = false) => {
            if (!map.getSource('site-analysis')) return;

            const features = [];

            // Add lines connecting points
            if (points.length > 1) {
                if (isClosed && points.length >= 3) {
                    const closedPoints = [...points, points[0]];
                    features.push(turf.polygon([closedPoints], { type: 'filled', color: '#f43f5e' }));
                    // Also add outline
                    features.push(turf.lineString(closedPoints, { type: 'outline', color: '#e11d48' }));
                } else {
                    features.push(turf.lineString(points, { type: 'outline', color: '#e11d48' }));
                }
            }

            // Add points as small circles
            points.forEach(pt => {
                features.push(turf.circle(pt, 0.008, { steps: 16, properties: { type: 'node', color: '#ffffff' } })); // Outer node background
                features.push(turf.circle(pt, 0.003, { steps: 16, properties: { type: 'node-inner' } })); // Inner red dot
            });

            map.getSource('site-analysis').setData(turf.featureCollection(features));
        };

        const initPolygonLayers = () => {
            if (!map.getSource('site-analysis')) {
                map.addSource('site-analysis', { type: 'geojson', data: turf.featureCollection([]) });

                map.addLayer({
                    id: 'sa-polygon-fill',
                    type: 'fill',
                    source: 'site-analysis',
                    filter: ['==', 'type', 'filled'],
                    paint: { 'fill-color': '#f43f5e', 'fill-opacity': 0.2 }
                });

                map.addLayer({
                    id: 'sa-polygon-outline',
                    type: 'line',
                    source: 'site-analysis',
                    filter: ['==', 'type', 'outline'],
                    paint: { 'line-color': '#e11d48', 'line-width': 3, 'line-dasharray': [2, 2] }
                });

                map.addLayer({
                    id: 'sa-polygon-nodes',
                    type: 'fill',
                    source: 'site-analysis',
                    filter: ['==', 'type', 'node'],
                    paint: { 'fill-color': '#ffffff', 'fill-outline-color': '#f43f5e' } // White dots
                });

                map.addLayer({
                    id: 'sa-polygon-nodes-inner',
                    type: 'fill',
                    source: 'site-analysis',
                    filter: ['==', 'type', 'node-inner'],
                    paint: { 'fill-color': '#f43f5e', 'fill-opacity': 0.9 } // Red inner dots
                });
            }
        };

        const onClick = (e) => {
            if (!isAreaAnalysisActive) return;
            isDrawingPolygon = true;
            map.dragPan.disable(); // Prevent dragging map by mistake

            const pt = [e.lngLat.lng, e.lngLat.lat];

            if (drawnPoints.length === 0) {
                initPolygonLayers();
            }

            // Check if clicking near the first point to close
            if (drawnPoints.length > 2) {
                const distanceToFirst = turf.distance(turf.point(drawnPoints[0]), turf.point(pt), { units: 'kilometers' });
                if (distanceToFirst < 0.05) { // 50 meters snap to close
                    completeDrawing();
                    return;
                }
            }

            drawnPoints.push(pt);
            updatePolygonSource(drawnPoints);
        };

        const onMouseMove = (e) => {
            if (!isAreaAnalysisActive || !isDrawingPolygon || drawnPoints.length === 0) return;

            const pt = [e.lngLat.lng, e.lngLat.lat];
            const tempPoints = [...drawnPoints, pt];
            updatePolygonSource(tempPoints);
        };

        const onDblClick = (e) => {
            if (!isAreaAnalysisActive || !isDrawingPolygon) return;
            e.preventDefault(); // Stop Mapbox from zooming!
            completeDrawing();
        };

        const completeDrawing = async () => {
            if (drawnPoints.length < 3) return; // Cannot form a polygon

            isDrawingPolygon = false;
            map.dragPan.enable();
            map.doubleClickZoom.enable();

            const closedPoints = [...drawnPoints, drawnPoints[0]];
            const polygonFeature = turf.polygon([closedPoints]);
            const polyAreaSqm = turf.area(polygonFeature);

            updatePolygonSource(drawnPoints, true);

            // Expose the completed polygon coordinates to the parent for DXF export
            if (setDrawnPolygon) {
                setDrawnPolygon([...drawnPoints]);
            }

            setIsCalculating(true);
            if (setAreaStats) {
                setAreaStats({ area: Math.round(polyAreaSqm), density: 0, buildingCount: 0, isLoading: true });
            }

            try {
                // Fetch buildings using Overpass API
                const bbox = turf.bbox(polygonFeature);
                const overpassBbox = `${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]}`;

                const query = `
                    [out:json][timeout:30];
                    (
                      way["building"](${overpassBbox});
                      relation["building"](${overpassBbox});
                      way["highway"](${overpassBbox});
                    );
                    out body;
                    >;
                    out skel qt;
                `;

                const endpoints = [
                    'https://overpass-api.de/api/interpreter',
                    'https://overpass.kumi.systems/api/interpreter',
                    'https://lz4.overpass-api.de/api/interpreter'
                ];

                let data = null;
                for (const endpoint of endpoints) {
                    try {
                        const response = await fetch(endpoint, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                            body: new URLSearchParams({ data: query })
                        });
                        if (response.ok) {
                            const result = await response.json();
                            if (result && result.elements) {
                                data = result;
                                break;
                            }
                        }
                    } catch (e) {
                        console.warn(`Overpass fetch failed for ${endpoint}:`, e);
                    }
                }

                if (!data || !data.elements) throw new Error("All Overpass APIs failed or returned empty data");

                const nodes = new Map();
                data.elements.forEach(el => {
                    if (el.type === 'node') nodes.set(el.id, [el.lon, el.lat]);
                });

                let totalBuildingAreaSqm = 0;
                let buildingCount = 0;
                const intersectingBuildingCoords = []; // collect {coords, height} for DXF export

                data.elements.forEach(el => {
                    if (el.type === 'way' && el.tags && el.tags.building) {
                        const coords = el.nodes.map(nodeId => nodes.get(nodeId)).filter(Boolean);
                        if (coords.length >= 3) {
                            if (coords[0][0] !== coords[coords.length - 1][0] || coords[0][1] !== coords[coords.length - 1][1]) {
                                coords.push(coords[0]);
                            }
                            try {
                                const bldgPoly = turf.polygon([coords]);
                                const center = turf.centroid(bldgPoly);
                                if (turf.booleanPointInPolygon(center, polygonFeature)) {
                                    totalBuildingAreaSqm += turf.area(bldgPoly);
                                    buildingCount++;
                                    // Read height from OSM tags; fallback to levels*3 or default 12m
                                    const rawHeight = el.tags['height'] || el.tags['building:height'];
                                    const levels = el.tags['building:levels'] ? parseFloat(el.tags['building:levels']) : null;
                                    let height = rawHeight ? parseFloat(rawHeight) : (levels ? levels * 3 : 12);
                                    if (isNaN(height) || height <= 0) height = 12;
                                    intersectingBuildingCoords.push({ coords, height });
                                }
                            } catch (err) { }
                        }
                    }
                });

                // Expose building geometry to parent for DXF export
                if (setDrawnBuildings) {
                    setDrawnBuildings(intersectingBuildingCoords);
                }

                // --- Collect road (highway) polylines ---
                const roadPolylines = [];
                data.elements.forEach(el => {
                    if (el.type === 'way' && el.tags && el.tags.highway) {
                        const coords = el.nodes.map(nodeId => nodes.get(nodeId)).filter(Boolean);
                        if (coords.length >= 2) {
                            roadPolylines.push({
                                coords,
                                highway: el.tags.highway,
                                width: el.tags.width ? parseFloat(el.tags.width) : null
                            });
                        }
                    }
                });
                if (setDrawnRoads) {
                    setDrawnRoads(roadPolylines);
                }


                const density = polyAreaSqm > 0 ? (totalBuildingAreaSqm / polyAreaSqm) * 100 : 0;

                if (setAreaStats) {
                    setAreaStats({
                        area: Math.round(polyAreaSqm),
                        density: Math.min(density, 100),
                        buildingCount: buildingCount,
                        isLoading: false
                    });
                }
            } catch (error) {
                console.error("Overpass API error:", error);
                if (setAreaStats) {
                    setAreaStats({
                        area: Math.round(polyAreaSqm),
                        density: 0,
                        buildingCount: 0,
                        isLoading: false,
                        error: true
                    });
                }
            } finally {
                setIsCalculating(false);
            }
        };

        if (isAreaAnalysisActive) {
            map.getCanvas().style.cursor = 'crosshair';
            map.doubleClickZoom.disable();
            map.on('click', onClick);
            map.on('mousemove', onMouseMove);
            map.on('dblclick', onDblClick);
        } else {
            map.getCanvas().style.cursor = '';
            map.doubleClickZoom.enable();
            map.dragPan.enable();
            map.off('click', onClick);
            map.off('mousemove', onMouseMove);
            map.off('dblclick', onDblClick);
            drawnPoints = [];
            isDrawingPolygon = false;

            if (map.getSource('site-analysis')) {
                map.getSource('site-analysis').setData(turf.featureCollection([]));
            }
        }

        return () => {
            map.off('click', onClick);
            map.off('mousemove', onMouseMove);
            map.off('dblclick', onDblClick);
        };
    }, [isAreaAnalysisActive, setAreaStats]);

    // ==========================================
    // Interactive Sun Diagram (Click & Drag Radius)
    // ==========================================
    useEffect(() => {
        if (!mapRef.current) return;
        const map = mapRef.current;
        let isDraggingRadius = false;
        let dragCenter = null;

        const updateSunSelectionOverlay = (center, radiusKm) => {
            if (!map.getSource('sun-diagram-selection')) return;

            const features = [];
            if (center) {
                // Add the center point
                features.push(turf.circle(center, 0.015, { steps: 16, properties: { type: 'center' } }));

                // Add the radius ring if radius is valid
                if (radiusKm > 0.05) {
                    features.push(turf.circle(center, radiusKm, { steps: 64, properties: { type: 'area' } }));

                    // Add a visual line connecting center to cursor (just for feedback)
                    // (Optional: we skip the line for cleaner look, just the expanding dashed circle)
                }
            }
            map.getSource('sun-diagram-selection').setData(turf.featureCollection(features));
        };

        const initSunSelectionLayers = () => {
            if (!map.getSource('sun-diagram-selection')) {
                map.addSource('sun-diagram-selection', { type: 'geojson', data: turf.featureCollection([]) });

                map.addLayer({
                    id: 'sds-area-fill',
                    type: 'fill',
                    source: 'sun-diagram-selection',
                    filter: ['==', 'type', 'area'],
                    paint: { 'fill-color': '#fbbf24', 'fill-opacity': 0.15 } // Brighter amber, more opaque
                });

                map.addLayer({
                    id: 'sds-area-line',
                    type: 'line',
                    source: 'sun-diagram-selection',
                    filter: ['==', 'type', 'area'],
                    paint: { 'line-color': '#f59e0b', 'line-width': 4, 'line-dasharray': [2, 2] }
                });

                map.addLayer({
                    id: 'sds-center-node',
                    type: 'fill',
                    source: 'sun-diagram-selection',
                    filter: ['==', 'type', 'center'],
                    paint: { 'fill-color': '#ffffff', 'fill-outline-color': '#f59e0b' }
                });
            }
        };

        const onMouseDown = (e) => {
            if (!isSunDiagramActive || isAreaAnalysisActive) return;
            // Only initiate on left click
            if (e.originalEvent.button !== 0) return;

            isDraggingRadius = true;
            map.dragPan.disable(); // Prevent map pan
            initSunSelectionLayers();

            dragCenter = [e.lngLat.lng, e.lngLat.lat];

            // Immediately render a tiny circle to show interaction started
            updateSunSelectionOverlay(dragCenter, 0.05);
        };

        const onMouseMove = (e) => {
            if (!isDraggingRadius || !dragCenter) return;
            const currentPt = [e.lngLat.lng, e.lngLat.lat];
            const distKm = turf.distance(turf.point(dragCenter), turf.point(currentPt), { units: 'kilometers' });

            // Limit max radius to say, 5km so it doesn't get crazy
            const clampedRadius = Math.min(Math.max(distKm, 0.05), 5.0);
            updateSunSelectionOverlay(dragCenter, clampedRadius);
        };

        const onMouseUp = (e) => {
            if (!isDraggingRadius || !dragCenter) return;
            isDraggingRadius = false;
            map.dragPan.enable();

            const currentPt = [e.lngLat.lng, e.lngLat.lat];
            const distKm = turf.distance(turf.point(dragCenter), turf.point(currentPt), { units: 'kilometers' });
            const finalRadius = Math.min(Math.max(distKm, 0.05), 5.0);

            // Save to state to trigger 3D rendering in the other effect
            setSunCenter(dragCenter);
            setSunRadius(finalRadius);
        };

        if (isSunDiagramActive && !isAreaAnalysisActive) {
            map.getCanvas().style.cursor = 'crosshair';
            map.on('mousedown', onMouseDown);
            map.on('mousemove', onMouseMove);
            map.on('mouseup', onMouseUp);
        } else {
            // Cleanup
            if (!isAreaAnalysisActive) map.getCanvas().style.cursor = '';
            map.off('mousedown', onMouseDown);
            map.off('mousemove', onMouseMove);
            map.off('mouseup', onMouseUp);
            isDraggingRadius = false;
            map.dragPan.enable();

            if (!isSunDiagramActive) {
                if (map.getSource('sun-diagram-selection')) {
                    map.getSource('sun-diagram-selection').setData(turf.featureCollection([]));
                }
            }
        }

        return () => {
            map.off('mousedown', onMouseDown);
            map.off('mousemove', onMouseMove);
            map.off('mouseup', onMouseUp);
        };
    }, [isSunDiagramActive, isAreaAnalysisActive, setSunCenter, setSunRadius]);
    useEffect(() => {
        if (!mapRef.current) return;
        const map = mapRef.current;

        const cleanupSunLayers = () => {
            if (map.getLayer('3d-sun-path')) map.removeLayer('3d-sun-path');
            if (map.getLayer('sun-active-marker')) map.removeLayer('sun-active-marker');
            if (map.getLayer('sun-shadow-tracer')) map.removeLayer('sun-shadow-tracer');
            if (map.getLayer('sun-arcs-3d')) map.removeLayer('sun-arcs-3d');
            if (map.getLayer('sun-diagram-buildings')) map.removeLayer('sun-diagram-buildings');

            if (map.getSource('sun-active')) map.removeSource('sun-active');
            if (map.getSource('sun-arcs')) map.removeSource('sun-arcs');

            // Force DOM removal of any remaining HTML hour markers
            hourMarkersRef.current.forEach(m => m.remove());
            hourMarkersRef.current = [];
        };

        if (!isSunDiagramActive || !sunCenter) {
            cleanupSunLayers();
            if (setSuncalcData) setSuncalcData(null);

            // Restore default lighting if standard style
            try {
                if (map.getStyle()?.name === 'Mapbox Standard' || map.getStyle()?.sprite?.includes('standard')) {
                    map.setConfigProperty('basemap', 'show3dObjects', true);
                    map.setConfigProperty('basemap', 'lightPreset', 'day');
                }
            } catch (e) { }
            return;
        }

        // Make sure layer doesn't exist already to avoid errors
        if (!map.getLayer('3d-sun-path')) {
            const customLayer = {
                id: '3d-sun-path',
                type: 'custom',
                renderingMode: '3d',
                onAdd: function (mapInstance, gl) {
                    this.camera = new THREE.Camera();
                    this.scene = new THREE.Scene();

                    // Architectural lighting
                    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
                    this.scene.add(ambientLight);
                    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
                    dirLight.position.set(0, 100, 100);
                    this.scene.add(dirLight);

                    this.sunGroup = new THREE.Group();
                    this.scene.add(this.sunGroup);

                    // A group specifically for the "active" sun sphere that updates with the time slider
                    this.activeSunGroup = new THREE.Group();
                    this.scene.add(this.activeSunGroup);

                    this.map = mapInstance;
                    this.renderer = new THREE.WebGLRenderer({
                        canvas: mapInstance.getCanvas(),
                        context: gl,
                        antialias: true
                    });
                    this.renderer.autoClear = false;

                    this.lastCenter = null;
                    this.lastRadius = null;
                },
                render: function (gl, matrix) {
                    const cfg = sunConfigRef.current;
                    if (!cfg.active || !cfg.center) return;

                    // Calculate translation and scale
                    const mercatorCoordinate = mapboxgl.MercatorCoordinate.fromLngLat(cfg.center, 0);
                    const scale = mercatorCoordinate.meterInMercatorCoordinateUnits();

                    // Matrix: scale(meter, -meter, meter) makes: X=East, Y=North, Z=Up
                    const l = new THREE.Matrix4()
                        .makeTranslation(mercatorCoordinate.x, mercatorCoordinate.y, mercatorCoordinate.z)
                        .scale(new THREE.Vector3(scale, -scale, scale));

                    const m = new THREE.Matrix4().fromArray(matrix);
                    this.camera.projectionMatrix = m.multiply(l);

                    // If center or radius changed, rebuild the static vault
                    if (!this.lastCenter || this.lastCenter[0] !== cfg.center[0] || this.lastCenter[1] !== cfg.center[1] || this.lastRadius !== cfg.radius) {
                        this.buildSunVault(cfg.center, cfg.radius);
                        this.lastCenter = cfg.center;
                        this.lastRadius = cfg.radius;
                    }

                    // Always update the active sun position based on the time slider
                    this.updateActiveSun(cfg.center, cfg.radius, cfg.time);

                    this.renderer.resetState();
                    this.renderer.render(this.scene, this.camera);

                    // We need to continuously repaint to animate markers and if the time is moving.
                    // Doing triggerRepaint here can cause high CPU bounds if constantly called.
                },
                updateActiveSun: function (center, radiusKm, sunTimeMin) {
                    // Clear previous active elements
                    for (let i = this.activeSunGroup.children.length - 1; i >= 0; i--) {
                        this.activeSunGroup.remove(this.activeSunGroup.children[i]);
                    }

                    // Calculate position for current slider time
                    const date = new Date();
                    date.setHours(Math.floor(sunTimeMin / 60), sunTimeMin % 60, 0, 0);
                    const pos = SunCalc.getPosition(date, center[1], center[0]);

                    if (pos.altitude > 0) {
                        const radiusM = radiusKm * 1000;
                        const v3 = this.getVector3(pos.altitude, pos.azimuth, radiusM);

                        // Active Sun Glowing Sphere
                        const sphereMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });
                        const sphereGeo = new THREE.SphereGeometry(Math.max(15, radiusM * 0.025), 32, 32);
                        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
                        sphere.position.copy(v3);
                        this.activeSunGroup.add(sphere);

                        // Thick ray to center
                        const rayMat = new THREE.LineBasicMaterial({ color: 0xff4500, linewidth: 3 });
                        const rayGeom = new THREE.BufferGeometry().setFromPoints([v3, new THREE.Vector3(0, 0, 0)]);
                        const rayLine = new THREE.Line(rayGeom, rayMat);
                        this.activeSunGroup.add(rayLine);
                    }
                },
                onRemove: function (map, gl) {
                    hourMarkersRef.current.forEach(m => m.remove());
                    hourMarkersRef.current = [];
                    if (this.renderer) {
                        this.renderer.dispose();
                    }
                    if (this.scene) {
                        this.scene.clear();
                    }
                },

                getVector3: function (alt, azi, radiusMeters) {
                    const hDist = radiusMeters * Math.cos(alt);
                    const z = radiusMeters * Math.sin(alt); // UP is Z

                    // Azimuth format: 0 is South, positive is West.
                    // Mapbox Local Y is North (because of our -scale). Local X is East.
                    // Bearing from North:
                    const bearing = azi + Math.PI;
                    const x = hDist * Math.sin(bearing); // East
                    const y = hDist * Math.cos(bearing); // North

                    return new THREE.Vector3(x, y, z);
                },

                buildSunVault: function (center, radiusKm) {
                    // Clear existing
                    while (this.sunGroup.children.length > 0) {
                        this.sunGroup.remove(this.sunGroup.children[0]);
                    }
                    hourMarkersRef.current.forEach(m => m.remove());
                    hourMarkersRef.current = [];

                    const radiusM = radiusKm * 1000;
                    const date = new Date();

                    // Materials (Ladybug Style)
                    const arcMat = new THREE.LineBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.3, depthTest: false });
                    const sphereMat = new THREE.MeshPhongMaterial({ color: 0xfacc15, shininess: 100 });
                    const rayMat = new THREE.LineDashedMaterial({ color: 0xfacc15, dashSize: 0.5 * (radiusM / 100), gapSize: 0.5 * (radiusM / 100), transparent: true, opacity: 0.6 });

                    const sphereGeo = new THREE.SphereGeometry(Math.max(10, radiusM * 0.015), 32, 32);

                    // 1. Draw Main Arc (Today) and the Shaded Surface Curtain
                    // We sample times from sunrise to sunset in roughly 2-minute increments to make a smooth arc
                    const times = SunCalc.getTimes(date, center[1], center[0]);
                    const sunriseMin = times.sunrise.getHours() * 60 + times.sunrise.getMinutes();
                    const sunsetMin = times.sunset.getHours() * 60 + times.sunset.getMinutes();

                    const arcPoints = [];
                    const arcData = []; // To store alt and azi for generating the dome surface grid
                    for (let m = sunriseMin; m <= sunsetMin; m += 2) {
                        const d = new Date(date);
                        d.setHours(Math.floor(m / 60), m % 60, 0, 0);
                        const pos = SunCalc.getPosition(d, center[1], center[0]);
                        if (pos.altitude >= 0) {
                            arcPoints.push(this.getVector3(pos.altitude, pos.azimuth, radiusM));
                            arcData.push({ alt: pos.altitude, azi: pos.azimuth });
                        }
                    }

                    // Add the line arc
                    const arcGeometry = new THREE.BufferGeometry().setFromPoints(arcPoints);
                    const arcLine = new THREE.Line(arcGeometry, arcMat);
                    this.sunGroup.add(arcLine);

                    // Build the semi-transparent yellow dome (shaded volume) dropping to the perimeter
                    const surfaceVertices = [];
                    const N = 12; // Resolution of the curve (number of vertical segments)

                    for (let i = 0; i < arcData.length - 1; i++) {
                        const d1 = arcData[i];
                        const d2 = arcData[i + 1];

                        for (let j = 0; j < N; j++) {
                            // Altitude interpolation for the current azimuth
                            const alt1_a = d1.alt * (j / N);
                            const alt1_b = d1.alt * ((j + 1) / N);

                            // Altitude interpolation for the next azimuth
                            const alt2_a = d2.alt * (j / N);
                            const alt2_b = d2.alt * ((j + 1) / N);

                            // Construct a small quad surface patch using two triangles
                            const p1 = this.getVector3(alt1_a, d1.azi, radiusM);
                            const p2 = this.getVector3(alt2_a, d2.azi, radiusM);
                            const p3 = this.getVector3(alt1_b, d1.azi, radiusM);
                            const p4 = this.getVector3(alt2_b, d2.azi, radiusM);

                            // Triangle 1: p1 -> p2 -> p3
                            surfaceVertices.push(p1.x, p1.y, p1.z);
                            surfaceVertices.push(p2.x, p2.y, p2.z);
                            surfaceVertices.push(p3.x, p3.y, p3.z);

                            // Triangle 2: p2 -> p4 -> p3
                            surfaceVertices.push(p2.x, p2.y, p2.z);
                            surfaceVertices.push(p4.x, p4.y, p4.z);
                            surfaceVertices.push(p3.x, p3.y, p3.z);
                        }
                    }

                    const surfaceGeo = new THREE.BufferGeometry();
                    surfaceGeo.setAttribute('position', new THREE.Float32BufferAttribute(surfaceVertices, 3));
                    // Light yellow surface with DoubleSide to be visible from inside and outside
                    const surfaceMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.15, side: THREE.DoubleSide });
                    const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
                    this.sunGroup.add(surfaceMesh);

                    // 2. Draw Hourly Spheres, Rays, and Labels
                    for (let hour = 5; hour <= 20; hour++) {
                        const d = new Date(date);
                        d.setHours(hour, 0, 0, 0);
                        const pos = SunCalc.getPosition(d, center[1], center[0]);

                        if (pos.altitude < 0) continue; // Skip if below horizon

                        const v3 = this.getVector3(pos.altitude, pos.azimuth, radiusM);

                        // Sphere
                        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
                        sphere.position.copy(v3);
                        this.sunGroup.add(sphere);

                        // Ray to Center
                        const rayGeom = new THREE.BufferGeometry().setFromPoints([v3, new THREE.Vector3(0, 0, 0)]);
                        const rayLine = new THREE.Line(rayGeom, rayMat);
                        rayLine.computeLineDistances(); // Required for dashed lines
                        this.sunGroup.add(rayLine);

                        // HTML Label Maker (Only for Milestones 8, 12, 16)
                        const isMilestone = [8, 12, 16].includes(hour);
                        if (isMilestone) {
                            const el = document.createElement('div');
                            el.className = 'w-14 h-14 flex items-center justify-center text-[15px] font-extrabold text-slate-800 transform -translate-y-5 select-none opacity-100 pointer-events-none drop-shadow-[0_2px_4px_rgba(255,255,255,0.8)]';
                            el.innerText = `${hour}h`;

                            // Convert local 3d Cartesian offset to turf destination
                            const hDistKm = Math.sqrt(v3.x * v3.x + v3.y * v3.y) / 1000;
                            const bearing = Math.atan2(v3.x, v3.y) * 180 / Math.PI; // from North
                            const markerPt = turf.destination(turf.point(center), hDistKm, bearing, { units: 'kilometers' });

                            const marker = new mapboxgl.Marker(el)
                                .setLngLat(markerPt.geometry.coordinates)
                                .addTo(this.map);

                            hourMarkersRef.current.push(marker);
                        }
                    }
                }
            };

            map.addLayer(customLayer);
        }

        // Trigger repaint when sun time slider moves so the three.js layer updates
        map.triggerRepaint();

        // --- Extracted Data for UI ---
        if (setSuncalcData) {
            const activeDate = new Date();
            activeDate.setHours(Math.floor(sunTime / 60), sunTime % 60, 0, 0);
            const activePos = SunCalc.getPosition(activeDate, sunCenter[1], sunCenter[0]);
            const times = SunCalc.getTimes(new Date(), sunCenter[1], sunCenter[0]);
            const formatTime = (d) => `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;

            setSuncalcData({
                sunriseStr: formatTime(times.sunrise),
                sunsetStr: formatTime(times.sunset),
                altitude: activePos.altitude,
                azimuth: activePos.azimuth
            });
        }

        try {
            const hours = sunTime / 60;
            const isNight = hours < 6 || hours > 19;
            const isTwilight = (hours >= 6 && hours < 8) || (hours >= 17 && hours < 19);

            // Re-implement the old 2D Shadow Tracer Polygon for the active sun
            if (activePos && activePos.altitude > 0) {
                const shadowLength = Math.max(0.1, Math.min(sunRadius * 2, (1 / Math.tan(activePos.altitude)) * 0.05)); // Limit length
                const shadowBearing = (activePos.azimuth * 180) / Math.PI + 180;

                // End point of the shadow directed away from the sun
                const shadowEndPos = turf.destination(turf.point(sunCenter), shadowLength, shadowBearing, { units: 'kilometers' });

                // Create a wedge/polygon for the shadow volume
                const spreadPoint1 = turf.destination(turf.point(sunCenter), shadowLength * 1.1, shadowBearing - 10, { units: 'kilometers' });
                const spreadPoint2 = turf.destination(turf.point(sunCenter), shadowLength * 1.1, shadowBearing + 10, { units: 'kilometers' });

                const shadowPoly = turf.polygon([[
                    sunCenter,
                    spreadPoint1.geometry.coordinates,
                    shadowEndPos.geometry.coordinates,
                    spreadPoint2.geometry.coordinates,
                    sunCenter
                ]]);

                if (!map.getSource('sun-active')) {
                    map.addSource('sun-active', { type: 'geojson', data: turf.featureCollection([shadowPoly]) });
                } else {
                    map.getSource('sun-active').setData(turf.featureCollection([shadowPoly]));
                }

                if (!map.getLayer('sun-shadow-tracer')) {
                    map.addLayer({
                        id: 'sun-shadow-tracer',
                        type: 'fill',
                        source: 'sun-active',
                        paint: {
                            'fill-color': '#000000',
                            'fill-opacity': 0.25,
                            'fill-outline-color': '#000000'
                        }
                    }, '3d-sun-path'); // behind the 3d layer
                }
            } else {
                if (map.getSource('sun-active')) map.getSource('sun-active').setData(turf.featureCollection([]));
            }

            // If shadows are enabled, hide Mapbox Standard's global 3D buildings 
            // to emphasize our custom dynamic local buildings inside the circle.
            if (map.getStyle()?.name === 'Mapbox Standard' || map.getStyle()?.sprite?.includes('standard')) {
                map.setConfigProperty('basemap', 'show3dObjects', !shadowsEnabled);
            }

            // Inject dynamic sun-casting building layer constrained to the circle
            if (!map.getSource('mapbox-buildings-src')) {
                map.addSource('mapbox-buildings-src', {
                    type: 'vector',
                    url: 'mapbox://mapbox.mapbox-streets-v8'
                });
            }

            const searchArea = turf.circle(sunCenter, sunRadius, { units: 'kilometers', steps: 64 });
            const targetSource = map.getSource('mapbox-buildings-src') ? 'mapbox-buildings-src' : 'composite';

            if (!map.getLayer('sun-diagram-buildings')) {
                map.addLayer({
                    'id': 'sun-diagram-buildings',
                    'source': targetSource,
                    'source-layer': 'building',
                    'filter': [
                        'all',
                        ['==', 'extrude', 'true'],
                        ['within', searchArea.geometry]
                    ],
                    'type': 'fill-extrusion',
                    'minzoom': 14,
                    'paint': {
                        'fill-extrusion-color': '#f2eeea',
                        'fill-extrusion-height': ['get', 'height'],
                        'fill-extrusion-base': ['get', 'min_height'],
                        'fill-extrusion-opacity': 0.9,
                        'fill-extrusion-ambient-occlusion-intensity': 0.5
                    }
                }, 'sun-arcs-3d');
            } else {
                // Update the circle filter continuously if center/radius changes
                map.setFilter('sun-diagram-buildings', [
                    'all',
                    ['==', 'extrude', 'true'],
                    ['within', searchArea.geometry]
                ]);
            }

            // Explicitly show or hide the layer based on the User toggle
            map.setLayoutProperty('sun-diagram-buildings', 'visibility', shadowsEnabled ? 'visible' : 'none');

            // GÖLGE MOTORU İPTAL EDİLDİ
            // Kullanıcının talebi üzerine: Sun Diagram artık sadece görsel 3D bir analiz katmanıdır.
            // Işık ve gölge (Mapbox setLighting) işlemleri tamamen sol paneldeki Çevresel (Environmental) sekmesindeki ana motora devredilmiştir.


        } catch (e) {
            console.error("Shadow setup failed", e);
        }

        return () => {
            // We don't cleanup layers on unmount here because we want them to persist between re-renders
            // Cleanup is handled when isSunDiagramActive turns false
        };

    }, [isSunDiagramActive, sunTime, sunCenter, sunRadius, setSuncalcData, shadowsEnabled]);

    // ==========================================
    // SketchUp Visual Style (Building Edges / High Contrast)
    // ==========================================
    useEffect(() => {
        if (!mapRef.current) return;
        const map = mapRef.current;

        // Since Mapbox Standard V3 uses internally managed 3D models for buildings, 
        // we can't easily draw custom lines on their edges without raw tile data.
        // Instead, we manipulate the lighting/theme to increase contrast and simulate a technical render.
        try {
            if (isSunDiagramActive) {
                // If the user wants a technical SketchUp look, 
                // we can turn off extraneous POI labels to focus on massing.
                map.setConfigProperty('basemap', 'showPointOfInterestLabels', false);
                map.setConfigProperty('basemap', 'showPlaceLabels', false);
                // We disabled basemap 3D objects in the sun rendering block so our custom buildings can cast shadows.
            } else {
                // Restore regular view
                map.setConfigProperty('basemap', 'showPointOfInterestLabels', true);
                map.setConfigProperty('basemap', 'showPlaceLabels', true);
            }
        } catch (e) {
            console.error(e);
        }
    }, [isSunDiagramActive]);

    return (
        <div className="relative w-full h-full">
            {/* Inject CSS to hide Mapbox Geocoder when Studio is open */}
            {/* Inject CSS to hide Mapbox Geocoder and shift native controls when Studio is open */}
            {isStudioModeOpen && (
                <style>{`
                    .mapboxgl-ctrl-geocoder {
                        display: none !important;
                    }
                    .mapboxgl-ctrl-top-right {
                        right: calc(35vw + 10px) !important;
                        transition: right 0.6s cubic-bezier(0.4, 0, 0.2, 1);
                    }
                `}</style>
            )}
            <div ref={mapContainer} className="absolute inset-0 w-full h-full" />

            {/* HUD overlay for current coordinates */}
            <div className={`absolute bottom-6 left-[24px] right-6 flex justify-end items-center gap-4 z-40 pointer-events-none transition-all duration-600 ${isStudioModeOpen ? 'mr-[35vw]' : ''}`}>
                {!isStudioModeOpen && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsCinematic(!isCinematic);
                        }}
                        className={`px-4 py-2.5 rounded-full text-[13px] font-bold flex items-center gap-2.5 pointer-events-auto transition-transform hover:scale-105 active:scale-95 duration-300 shadow-[0_4px_16px_rgba(0,0,0,0.15)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.4)] cursor-pointer backdrop-blur-xl border ${isCinematic
                            ? 'bg-rose-500 hover:bg-rose-600 text-white border-rose-400 shadow-[0_4px_16px_rgba(244,63,94,0.4)]'
                            : 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-white border-white/50 dark:border-slate-700/50'
                            }`}
                        title="Otomatik sinematik kamera dönüşünü başlat/durdur"
                    >
                        <Video size={16} className={isCinematic ? "animate-pulse" : "text-rose-500"} />
                        {isCinematic ? 'Sinematiği Durdur' : 'Sinematik Mod'}
                    </button>
                )}
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        if (mapRef.current) {
                            setIsCinematic(false); // Stop cinematic if running
                            const is3D = mapState.pitch > 10;
                            // If currently 3D, go flat (2D). If flat, go 3D (pitch 45)
                            mapRef.current.easeTo({
                                pitch: is3D ? 0 : 45,
                                bearing: 0,
                                duration: 1500
                            });
                        }
                    }}
                    className="bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-white px-4 py-2.5 rounded-full border border-white/50 dark:border-slate-700/50 text-[13px] font-bold flex items-center gap-2.5 pointer-events-auto transition-transform hover:scale-105 active:scale-95 duration-300 shadow-[0_4px_16px_rgba(0,0,0,0.15)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.4)] backdrop-blur-xl cursor-pointer"
                    title="2D ve 3D kamera açısı arasında geçiş yap"
                >
                    {mapState.pitch && mapState.pitch > 10 ? (
                        <>
                            <Compass size={16} className="text-blue-500" />
                            Kamerayı Sıfırla (2D)
                        </>
                    ) : (
                        <>
                            <Box size={16} className="text-blue-500" />
                            3D Görünüme Geç
                        </>
                    )}
                </button>
                {!isStudioModeOpen && (
                    <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl px-4 py-2 rounded-lg border border-slate-200/50 dark:border-slate-700/50 text-xs text-slate-600 dark:text-slate-400 flex gap-4 shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] pointer-events-auto transition-colors">
                        <div><span className="font-semibold text-slate-800 dark:text-slate-200">Lng:</span> {mapState.center[0]?.toFixed(4)}</div>
                        <div><span className="font-semibold text-slate-800 dark:text-slate-200">Lat:</span> {mapState.center[1]?.toFixed(4)}</div>
                        <div><span className="font-semibold text-slate-800 dark:text-slate-200">Zoom:</span> {mapState.zoom?.toFixed(1)}</div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MapboxViewer;
