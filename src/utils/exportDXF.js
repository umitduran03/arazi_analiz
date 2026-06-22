import * as turf from '@turf/turf';
import Drawing from 'dxf-writer';

/**
 * Koordinatları [lng, lat] formatından [x, y] metre cinsine çevirir.
 */
const lngLatToMetres = (coord, origin) => {
    const xRef = turf.point([coord[0], origin[1]]);
    const xDist = turf.distance(turf.point(origin), xRef, { units: 'meters' });
    const x = coord[0] >= origin[0] ? xDist : -xDist;

    const yRef = turf.point([origin[0], coord[1]]);
    const yDist = turf.distance(turf.point(origin), yRef, { units: 'meters' });
    const y = coord[1] >= origin[1] ? yDist : -yDist;

    return [x, y];
};

/**
 * HAYAT KURTARAN FONKSİYON: GeoJSON array derinliklerini çözer.
 * Polygon, MultiPolygon veya LineString fark etmez, hepsini düz [[x,y], [x,y]] formatına indirger.
 * Ajanın kodu tam olarak burada çöküyordu, bu fonksiyon o hatayı yok eder.
 */
const getFlatRings = (coords) => {
    if (!coords || !coords.length) return [];
    if (typeof coords[0] === 'number') return [];
    if (typeof coords[0][0] === 'number') return [coords];
    if (typeof coords[0][0][0] === 'number') return coords;
    if (typeof coords[0][0][0][0] === 'number') {
        let rings = [];
        coords.forEach(poly => rings.push(...poly));
        return rings;
    }
    return [];
};

/**
 * Ana DXF Çıktı Fonksiyonu (Tamamen Stabilize Edildi)
 */
export const exportPolygonAsDXF = (siteLngLat, filename = 'arazi_siniri.dxf', buildings = [], is3D = false, roads = []) => {
    if (!siteLngLat || siteLngLat.length < 3) {
        console.error('DXF Export Patladı: Geçerli arazi sınırı (origin) yok.');
        return;
    }

    const origin = siteLngLat[0];
    const d = new Drawing();
    d.setUnits('Meters');

    // ----------------------------------------------------
    // 1. KATMAN: ARAZI_SINIRI (Kırmızı)
    // ----------------------------------------------------
    d.addLayer('ARAZI_SINIRI', Drawing.ACI.RED, 'CONTINUOUS');
    d.setActiveLayer('ARAZI_SINIRI');
    const sitePts = siteLngLat.map(c => lngLatToMetres(c, origin));
    d.drawPolyline(sitePts, true);

    // ----------------------------------------------------
    // 2. KATMAN: BİNALAR (Sarı)
    // ----------------------------------------------------
    if (buildings && buildings.length > 0) {
        d.addLayer('BINALAR', Drawing.ACI.YELLOW, 'CONTINUOUS');
        d.setActiveLayer('BINALAR');

        buildings.forEach(bldg => {
            const coords = Array.isArray(bldg) ? bldg : bldg.coords;
            const height = bldg.height || 12;
            if (!coords) return;

            const rings = getFlatRings(coords);
            rings.forEach(ring => {
                if (ring.length < 3) return;
                const pts = ring.map(c => lngLatToMetres(c, origin));

                // Taban poligonunu çiz (2D için jilet gibi kapalı alan oluşturur)
                d.drawPolyline(pts, true);

                if (is3D) {
                    // Hack'siz, risksiz 3D Wireframe (Tel Kafes) Hacimlendirme
                    for (let i = 0; i < pts.length; i++) {
                        const next = (i + 1) % pts.length;
                        // Dikme (Kolonlar)
                        d.drawLine3d(pts[i][0], pts[i][1], 0, pts[i][0], pts[i][1], height);
                        // Çatı Çizgisi (Kirişler)
                        d.drawLine3d(pts[i][0], pts[i][1], height, pts[next][0], pts[next][1], height);
                    }
                }
            });
        });
    }

    // ----------------------------------------------------
    // 3. KATMAN: YOLLAR (Turkuaz)
    // ----------------------------------------------------
    if (roads && roads.length > 0) {
        d.addLayer('YOLLAR', Drawing.ACI.CYAN, 'CONTINUOUS');
        d.setActiveLayer('YOLLAR');

        roads.forEach(roadObj => {
            if (!roadObj) return;
            const coords = Array.isArray(roadObj) ? roadObj : roadObj.coords;

            // Eğer objede özel bir genişlik varsa onu al, yoksa standart 6 metre yap
            let widthMeters = (roadObj.width && roadObj.width > 0) ? roadObj.width : 6;
            if (!coords || coords.length < 2) return;

            try {
                // Turf ile yola et (kalınlık) veriyoruz
                const line = turf.lineString(coords);
                const buffered = turf.buffer(line, widthMeters / 2, { units: 'meters' });

                if (buffered && buffered.geometry) {
                    const rings = getFlatRings(buffered.geometry.geometry ? buffered.geometry.coordinates : buffered.geometry.coordinates);
                    rings.forEach(ring => {
                        if (ring.length < 3) return;
                        const pts = ring.map(c => lngLatToMetres(c, origin));
                        // Yol poligonlarını kapalı çizgi olarak bas
                        d.drawPolyline(pts, true);
                    });
                }
            } catch (err) {
                // Matematik çökerse kodu durdurma, düz çizgi (ip) olarak yolları paftaya bas
                console.warn("Turf yolda takıldı, düz çizgi olarak atılıyor:", err);
                const pts = coords.map(c => lngLatToMetres(c, origin));
                d.drawPolyline(pts, false);
            }
        });
    }

    // ----------------------------------------------------
    // İNDİRME İŞLEMİ
    // ----------------------------------------------------
    try {
        const dxfString = d.toDxfString();
        const blob = new Blob([dxfString], { type: 'application/dxf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    } catch (e) {
        console.error("Dosya derleme hatası:", e);
    }
};