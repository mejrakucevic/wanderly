/**
 * Math for the 3D globe: an orthographic projection (the Earth as seen from far away) drawn as SVG
 * paths. Functions marked 'worklet' run on the UI thread every frame while the globe turns. No app
 * imports, so tests can load this file on its own.
 */

/** A ring prepared for fast drawing: [longitude (rad), sin(latitude), cos(latitude), …]. */
export type GlobeRing = number[];

const RAD = Math.PI / 180;

// Worklets become constants when compiled, so a function must come before the ones that use it.
/** Longitude in -180…180. */
export function wrapLon(lon: number) {
  'worklet';
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Turns [lon°, lat°] rings into the form `globePath` draws quickly. */
export function prepareRings(rings: number[][][]): GlobeRing[] {
  return rings.map((ring) => ring.flatMap(([lon, lat]) => [lon * RAD, Math.sin(lat * RAD), Math.cos(lat * RAD)]));
}

/**
 * SVG path of rings on a globe of radius `r` centred on (`cx`, `cy`), turned so that
 * (`centerLon`, `centerLat`) faces you. Points on the far side are pulled onto the edge of the
 * globe, so a country that is half hidden ends neatly at the horizon. Closed shapes get "Z";
 * lines (`closed` false) are broken where they go behind the globe.
 */
export function globePath(rings: GlobeRing[], centerLon: number, centerLat: number, r: number, cx: number, cy: number, closed = true) {
  'worklet';
  const lon0 = centerLon * RAD;
  const sin0 = Math.sin(centerLat * RAD);
  const cos0 = Math.cos(centerLat * RAD);
  let d = '';
  for (let k = 0; k < rings.length; k++) {
    const ring = rings[k];
    let part = '';
    let seen = false;
    let started = false;
    let lastX = 0;
    let lastY = 0;
    for (let i = 0; i < ring.length; i += 3) {
      const dLon = ring[i] - lon0;
      const sinLat = ring[i + 1];
      const cosLat = ring[i + 2];
      const cosDLon = Math.cos(dLon);
      let x = cosLat * Math.sin(dLon);
      let y = cos0 * sinLat - sin0 * cosLat * cosDLon;
      const front = sin0 * sinLat + cos0 * cosLat * cosDLon >= 0;
      if (!front) {
        if (!closed) {
          started = false;
          continue;
        }
        const length = Math.sqrt(x * x + y * y) || 1;
        x /= length;
        y /= length;
      } else {
        seen = true;
      }
      const sx = cx + r * x;
      const sy = cy - r * y;
      // Points closer than half a pixel add nothing but work.
      if (started && Math.abs(sx - lastX) < 0.5 && Math.abs(sy - lastY) < 0.5 && i + 3 < ring.length) continue;
      part += `${started ? 'L' : 'M'}${Math.round(sx * 10) / 10} ${Math.round(sy * 10) / 10}`;
      started = true;
      lastX = sx;
      lastY = sy;
    }
    if (seen && part) d += closed ? `${part}Z` : part;
  }
  return d;
}

/** SVG path of a round dot of radius `size` at (`x`, `y`). */
export function dotPath(x: number, y: number, size: number) {
  'worklet';
  return `M${x - size} ${y}a${size} ${size} 0 1 0 ${size * 2} 0a${size} ${size} 0 1 0 ${-size * 2} 0`;
}

/** Where a point lands on screen, or null when it is on the far side. */
export function globePoint(lon: number, lat: number, centerLon: number, centerLat: number, r: number, cx: number, cy: number) {
  'worklet';
  const dLon = (lon - centerLon) * RAD;
  const sin0 = Math.sin(centerLat * RAD);
  const cos0 = Math.cos(centerLat * RAD);
  const sinLat = Math.sin(lat * RAD);
  const cosLat = Math.cos(lat * RAD);
  if (sin0 * sinLat + cos0 * cosLat * Math.cos(dLon) < 0) return null;
  return { x: cx + r * cosLat * Math.sin(dLon), y: cy - r * (cos0 * sinLat - sin0 * cosLat * Math.cos(dLon)) };
}

/** The longitude and latitude under a point on screen, or null for space around the globe. */
export function globeInvert(x: number, y: number, centerLon: number, centerLat: number, r: number, cx: number, cy: number) {
  'worklet';
  const px = (x - cx) / r;
  const py = (cy - y) / r;
  const rho = Math.sqrt(px * px + py * py);
  if (rho > 1) return null;
  if (rho < 1e-9) return { lon: centerLon, lat: centerLat };
  const c = Math.asin(rho);
  const sinC = Math.sin(c);
  const cosC = Math.cos(c);
  const sin0 = Math.sin(centerLat * RAD);
  const cos0 = Math.cos(centerLat * RAD);
  const lat = Math.asin(cosC * sin0 + (py * sinC * cos0) / rho) / RAD;
  const lon = centerLon + Math.atan2(px * sinC, rho * cosC * cos0 - py * sinC * sin0) / RAD;
  return { lon: wrapLon(lon), lat };
}

/** `to` moved by whole turns so the globe takes the short way round from `from`. */
export function nearestLon(from: number, to: number) {
  'worklet';
  return from + wrapLon(to - from);
}

/** Meridians every 30° and parallels every 30°, as [lon°, lat°] lines for `prepareRings`. */
export function graticule(): number[][][] {
  const lines: number[][][] = [];
  for (let lon = -180; lon < 180; lon += 30) {
    const line: number[][] = [];
    for (let lat = -80; lat <= 80; lat += 4) line.push([lon, lat]);
    lines.push(line);
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const line: number[][] = [];
    for (let lon = -180; lon <= 180; lon += 4) line.push([lon, lat]);
    lines.push(line);
  }
  return lines;
}

/**
 * Where to turn the globe to show a country: the middle of its largest outline (so France means
 * mainland France, not French Guiana), or null when it has no outline.
 */
export function shapeCenter(polygons: number[][][][]) {
  let best: number[][] | null = null;
  let bestArea = -1;
  for (const [outer] of polygons) {
    let area = 0;
    for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) area += outer[j][0] * outer[i][1] - outer[i][0] * outer[j][1];
    if (Math.abs(area) > bestArea) {
      bestArea = Math.abs(area);
      best = outer;
    }
  }
  if (!best?.length) return null;
  let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
  for (const [lon, lat] of best) {
    minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
  }
  return { lon: (minLon + maxLon) / 2, lat: (minLat + maxLat) / 2 };
}

/** Angle between two points on the globe, in degrees. */
export function angleBetween(lon1: number, lat1: number, lon2: number, lat2: number) {
  const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(a)))) / RAD;
}

/**
 * How far a country reaches from `center`, in degrees, counting only the parts near it (France's
 * mainland and Corsica, not French Guiana). At least 1.5°, so tiny countries are not zoomed in on
 * endlessly.
 */
export function countryReach(polygons: number[][][][], center: { lon: number; lat: number }) {
  let reach = 1.5;
  for (const [outer] of polygons) {
    if (!outer.some(([lon, lat]) => angleBetween(center.lon, center.lat, lon, lat) < 12)) continue;
    for (const [lon, lat] of outer) reach = Math.max(reach, angleBetween(center.lon, center.lat, lon, lat));
  }
  return Math.min(reach, 70);
}

/** The globe radius that makes a country `reach` degrees wide fill `room` pixels from its middle. */
export function radiusToFit(reach: number, room: number) {
  return room / Math.sin(reach * RAD);
}

/** Stars for the sky behind the globe: the same ones every time. */
export function starField(count: number, width: number, height: number) {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, () => ({ x: random() * width, y: random() * height, r: 0.4 + random() * 1.1, o: 0.15 + random() * 0.55 }));
}
