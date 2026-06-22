import * as turf from '@turf/turf';
import SunCalc from 'suncalc';

export const updateSunlight = (map, date = new Date()) => {
    if (!map) return;

    const hours = date.getHours();

    // Determine Mapbox Standard lightPreset
    let preset = 'day';
    if (hours >= 0 && hours < 6) preset = 'night';
    else if (hours >= 6 && hours < 9) preset = 'dawn';
    else if (hours >= 9 && hours < 17) preset = 'day';
    else if (hours >= 17 && hours < 19) preset = 'dusk';
    else preset = 'night';

    if (map.getStyle()) {
        try {
            // Check if we are using the new Mapbox Standard V3 style
            if (map.getStyle().name === 'Mapbox Standard' || map.getStyle().sprite?.includes('standard')) {
                map.setConfigProperty('basemap', 'lightPreset', preset);
            } else {
                // Fallback for older styles
                const center = map.getCenter();
                const sunPos = SunCalc.getPosition(date, center.lat, center.lng);
                const sunAzimuth = 180 + (sunPos.azimuth * 180) / Math.PI;
                const sunAltitude = 90 - (sunPos.altitude * 180) / Math.PI;
                const isNight = hours < 7 || hours >= 19;
                const isTwilight = (hours >= 7 && hours < 9) || (hours >= 17 && hours < 19);

                map.setLights([
                    {
                        id: "sun",
                        type: "directional",
                        properties: {
                            direction: [sunAzimuth, Math.max(0, Math.min(89.9, sunAltitude))],
                            color: isTwilight ? "#ffedd5" : "#ffffff",
                            intensity: isNight ? 0.1 : 0.6,
                            "cast-shadows": true,
                            "shadow-intensity": isNight ? 0.2 : 0.8
                        }
                    },
                    {
                        id: "ambient",
                        type: "ambient",
                        properties: {
                            color: isNight ? "#1e293b" : "#f1f5f9",
                            intensity: isNight ? 0.2 : 0.6
                        }
                    }
                ]);
            }
        } catch (e) {
            console.error("Failed to update lighting", e);
        }
    }
};

export const fetchWindDirection = async (lat, lng) => {
    try {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true`);
        if (!response.ok) throw new Error('Weather API error');
        const data = await response.json();
        return data.current_weather.winddirection;
    } catch (error) {
        console.error("Failed to fetch wind direction", error);
        return 135; // Fallback default angle
    }
};

export const generateWindVectors = async (map) => {
    if (!map) return turf.featureCollection([]);
    const center = map.getCenter();
    const liveWindDirection = await fetchWindDirection(center.lat, center.lng);

    // Instead of full map bounds, create a tight bounding box around the center
    const radiusKm = 0.4;
    const centerPt = turf.point([center.lng, center.lat]);
    const box = turf.bboxPolygon(turf.bbox(turf.circle(centerPt, radiusKm)));

    const zoom = map.getZoom();
    // Much tighter grid spacing to pack the arrows closely
    const cellSide = zoom > 14 ? 0.08 : zoom > 10 ? 0.2 : 1.0;
    const grid = turf.pointGrid(turf.bbox(box), cellSide, { units: 'kilometers' });

    const arrowFeatures = grid.features.map(pt => {
        // Calculate distance from center to fade out/scale down arrows at the edges
        const distToCenter = turf.distance(centerPt, pt, { units: 'kilometers' });
        if (distToCenter > radiusKm) return null; // Make it a circle of arrows, not a square

        const deviation = (Math.random() - 0.5) * 15; // less deviation for a more unified front
        const angle = liveWindDirection + deviation;

        // Smaller, tighter scale
        const baseScale = zoom > 14 ? 0.04 : zoom > 10 ? 0.3 : 1.0;
        // Fade scale slightly based on distance from center
        const scale = baseScale * (1 - (distToCenter / (radiusKm * 1.5)));

        const linePoints = [];
        const numSteps = 12;
        const arrowLength = scale * 1.5; // Shorter tail
        const waveAmplitude = scale * 0.15; // Tighter wavy effect

        for (let i = 0; i <= numSteps; i++) {
            const t = i / numSteps;
            const dist = t * arrowLength;

            // Generate a smooth wave (sine function)
            // t * Math.PI * 2 -> 1 full wave
            const offsetDist = Math.sin(t * Math.PI * 2) * waveAmplitude;

            // Find the point on the straight line
            const basePoint = turf.destination(pt, dist, angle, { units: 'kilometers' });

            // Offset it perpendicularly
            const wavyPoint = turf.destination(
                basePoint,
                Math.abs(offsetDist),
                offsetDist >= 0 ? angle + 90 : angle - 90,
                { units: 'kilometers' }
            );

            linePoints.push(wavyPoint.geometry.coordinates);
        }

        const pTip = linePoints[linePoints.length - 1];

        // Arrowhead size
        const headLength = scale * 0.4;

        // Calculate the tangent angle at the tip so the arrowhead aligns properly
        const pBeforeTip = linePoints[linePoints.length - 2];
        const tipAngle = turf.bearing(turf.point(pBeforeTip), turf.point(pTip));

        // Points for the "V" shape at the tip
        const pLeft = turf.destination(turf.point(pTip), headLength, tipAngle - 150, { units: 'kilometers' }).geometry.coordinates;
        const pRight = turf.destination(turf.point(pTip), headLength, tipAngle + 150, { units: 'kilometers' }).geometry.coordinates;

        // Construct the continuous line
        const arrowLine = turf.lineString([
            pLeft,
            pTip,
            pRight,
            pTip,
            ...linePoints.reverse()
        ]);

        // Magnitude controls opacity in the shader, lower magnitude for edges
        const magnitude = Math.max(0.1, 1 - (distToCenter / radiusKm));
        arrowLine.properties = { angle, magnitude: magnitude };
        return arrowLine;
    }).filter(f => f !== null);

    return turf.featureCollection(arrowFeatures);
};

export const generateTurfHeatmap = (points, bounds, mapZoom) => {
    if (!points || !points.features.length) return turf.featureCollection([]);
    const [w, s, e, n] = bounds;
    const bbox = [w, s, e, n];

    // Dynamic cell size based on zoom
    const cellSide = mapZoom > 14 ? 0.05 : mapZoom > 12 ? 0.2 : 1;
    const hexGrid = turf.hexGrid(bbox, cellSide, { units: 'kilometers' });

    hexGrid.features.forEach(hex => {
        const ptsWithin = points.features.filter(pt => turf.booleanPointInPolygon(pt, hex));
        hex.properties.density = ptsWithin.length;
    });

    const activeHexes = hexGrid.features.filter(hex => hex.properties.density > 0);
    const maxDensity = Math.max(...activeHexes.map(h => h.properties.density), 1);

    activeHexes.forEach(hex => {
        hex.properties.intensity = hex.properties.density / maxDensity;
    });

    return turf.featureCollection(activeHexes);
};

export const generateBuffers = (center) => {
    const pt = turf.point(center);
    // 100m, 300m, 500m
    const b1 = turf.buffer(pt, 0.1, { units: 'kilometers', steps: 64 });
    b1.properties = { radius: 100 };
    const b2 = turf.buffer(pt, 0.3, { units: 'kilometers', steps: 64 });
    b2.properties = { radius: 300 };
    const b3 = turf.buffer(pt, 0.5, { units: 'kilometers', steps: 64 });
    b3.properties = { radius: 500 };
    return turf.featureCollection([b3, b2, b1]); // Return largest first so small is drawn on top
};

export const generateViewCorridor = (center, direction = 'south') => {
    const pt = turf.point(center);
    const distance = 0.8; // 800m

    let baseBearing;
    switch (direction) {
        case 'north': baseBearing = 0; break;
        case 'east': baseBearing = 90; break;
        case 'south': baseBearing = 180; break;
        case 'west': baseBearing = -90; break;
        default: baseBearing = 180;
    }

    const bearingStart = baseBearing - 35;
    const bearingEnd = baseBearing + 35;

    // Create an arc for the cone
    const arc = turf.lineArc(pt, distance, bearingStart, bearingEnd, { units: 'kilometers' });
    const coordinates = [center, ...arc.geometry.coordinates, center];

    const poly = turf.polygon([coordinates]);
    return turf.featureCollection([poly]);
};

export const generateSensoryVectors = (center) => {
    const pt = turf.point(center);
    const vectors = [];

    // Generate 6 distinct noise sources around the perimeter
    for (let i = 0; i < 6; i++) {
        // Source point of the sound
        const angle = i * 60 + (Math.random() * 20 - 10); // Spread evenly but add slight randomness
        const maxDist = 0.15 + Math.random() * 0.1; // Very close to center: 150m - 250m away
        const start = turf.destination(pt, maxDist, angle, { units: 'kilometers' });

        const bearingToStart = turf.bearing(pt, start); // angle from center to source

        // Create numerous tightly packed concentric arcs (radar ripples)
        const arcCount = 5 + Math.floor(Math.random() * 3); // 5 to 7 ripples per source
        const spacing = 0.015; // very tight distance between ripples: 15m
        const baseArcSpan = 30; // degrees

        for (let j = 0; j < arcCount; j++) {
            // Further arcs are slightly wider to simulate spreading, but kept tight
            const arcSpan = baseArcSpan + (j * 8);
            const radius = 0.02 + (j * spacing); // inner to outer ripples

            // The arc faces the center. Bearing from source to center is bearingToStart - 180
            const faceAngle = bearingToStart - 180;
            const b1 = faceAngle - (arcSpan / 2);
            const b2 = faceAngle + (arcSpan / 2);

            const arc = turf.lineArc(start, radius, b1, b2, { units: 'kilometers', steps: 16 });

            // Opacity/strength weakens as it gets further from the source
            arc.properties = {
                type: 'noise',
                magnitude: 1 - (j / (arcCount + 1)) // keeps even the furthest line slightly visible
            };
            vectors.push(arc);
        }
    }
    return turf.featureCollection(vectors);
};

export const fetchIsochrone = async (lng, lat, profile = 'walking', minutes = '5,10,15') => {
    // Shared mapbox token
    const token = import.meta.env.VITE_MAPBOX_TOKEN;
    const url = `https://api.mapbox.com/isochrone/v1/mapbox/${profile}/${lng},${lat}?contours_minutes=${minutes}&polygons=true&access_token=${token}`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Isochrone API fetching failed');
        const data = await response.json();
        return data; // Returns a FeatureCollection of polygons
    } catch (error) {
        console.error("Isochrone Error:", error);
        return turf.featureCollection([]);
    }
};
