import * as turf from '@turf/turf';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

const fetchOverpass = async (query) => {
    const response = await fetch(OVERPASS_URL, {
        method: 'POST',
        body: query,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    if (!response.ok) throw new Error('Overpass API error');
    return await response.json();
};
export const fetchRoads = async (bounds) => {
    const [w, s, e, n] = bounds;
    const bbox = `${s},${w},${n},${e}`;

    const query = `
    [out:json][timeout:25];
    way["highway"](${bbox});
    out geom;
  `;

    const data = await fetchOverpass(query);
    const features = [];

    for (const el of data.elements) {
        if (!el.geometry || el.geometry.length < 2) continue;

        const coordinates = el.geometry.map(pt => [pt.lon, pt.lat]);

        try {
            const line = turf.lineString(coordinates);
            let roadCategory = 'minor';
            if (el.tags) {
                const hw = el.tags.highway;
                if (['motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link'].includes(hw)) {
                    roadCategory = 'arterial';
                } else if (['pedestrian', 'footway', 'path', 'steps', 'cycleway'].includes(hw)) {
                    roadCategory = 'pedestrian';
                }
            }

            line.properties = { id: el.id, category: roadCategory };
            features.push(line);
        } catch (e) { }
    }
    return turf.featureCollection(features);
};

export const fetchLandUse = async (bounds) => {
    const [w, s, e, n] = bounds;
    const bbox = `${s},${w},${n},${e}`;

    const query = `
    [out:json][timeout:25];
    (
      way["landuse"](${bbox});
      relation["landuse"](${bbox});
      way["leisure"="park"](${bbox});
      way["amenity"="school"](${bbox});
      way["amenity"="university"](${bbox});
    );
    out geom;
  `;

    const data = await fetchOverpass(query);
    const features = [];

    for (const el of data.elements) {
        if (!el.geometry || el.geometry.length < 3) continue;

        const coordinates = [el.geometry.map(pt => [pt.lon, pt.lat])];
        const first = coordinates[0][0];
        const last = coordinates[0][coordinates[0].length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
            coordinates[0].push([first[0], first[1]]);
        }

        try {
            const poly = turf.polygon(coordinates);
            let category = 'other';

            if (el.tags) {
                if (el.tags.landuse === 'commercial' || el.tags.landuse === 'retail') category = 'commercial';
                else if (el.tags.landuse === 'education' || el.tags.amenity === 'school' || el.tags.amenity === 'university') category = 'education';
                else if (el.tags.leisure === 'park' || el.tags.landuse === 'grass' || el.tags.landuse === 'forest') category = 'park';
            }

            if (category === 'other') continue;

            poly.properties = { id: el.id, category };
            features.push(poly);
        } catch (e) { }
    }
    return turf.featureCollection(features);
};

export const fetchPOIs = async (bounds) => {
    const [w, s, e, n] = bounds;
    const bbox = `${s},${w},${n},${e}`;

    const query = `
    [out:json][timeout:25];
    (
      node["shop"](${bbox});
      node["amenity"="cafe"](${bbox});
      node["amenity"="restaurant"](${bbox});
      node["tourism"](${bbox});
      node["leisure"](${bbox});
    );
    out body;
  `;

    const data = await fetchOverpass(query);
    const features = [];

    for (const el of data.elements) {
        if (el.lat && el.lon) {
            features.push(turf.point([el.lon, el.lat], { id: el.id, weight: 1 }));
        }
    }

    return turf.featureCollection(features);
};
