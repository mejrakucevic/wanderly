/**
 * Country outlines for the maps, from Natural Earth's 1:110m admin-0 countries (public domain,
 * naturalearthdata.com), reduced by scripts/build-world-shapes.mjs to ISO codes and rings rounded to
 * 0.01°. Very small countries (Andorra, Malta, Singapore, island states…) have no outline at this
 * scale; maps draw them as a dot at the country's capital instead (see `countryPosition`).
 */
import { countryPosition } from '@/constants/countries';
import shapes from '@/data/world-shapes.json';

type Ring = number[][]; // [lon, lat] points
type Polygon = Ring[]; // outer ring, then holes
export type CountryShape = { c: string; p: Polygon[] };

/** Every outline. `c` is the ISO alpha-2 code, or "" for land without a code (e.g. Somaliland). */
export const WORLD_SHAPES = (shapes as CountryShape[]).filter((s) => s.c !== 'AQ'); // no Antarctica

const byCode = new Map(WORLD_SHAPES.filter((s) => s.c).map((s) => [s.c, s]));

export function hasOutline(code: string) {
  return byCode.has(code);
}

function inRing(lon: number, lat: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The country at a point on the map, or null for sea and land without a code. */
export function countryAt(latitude: number, longitude: number): string | null {
  for (const shape of WORLD_SHAPES) {
    if (!shape.c) continue;
    for (const [outer, ...holes] of shape.p) {
      if (inRing(longitude, latitude, outer) && !holes.some((hole) => inRing(longitude, latitude, hole))) return shape.c;
    }
  }
  return null;
}

/** Corners of the box around a country, for moving the map camera to it. */
export function countryBounds(code: string): { latitude: number; longitude: number }[] | null {
  const shape = byCode.get(code);
  if (!shape) {
    const position = countryPosition(code);
    if (!position) return null;
    const pad = 1.5;
    return [
      { latitude: position.latitude - pad, longitude: position.longitude - pad },
      { latitude: position.latitude + pad, longitude: position.longitude + pad },
    ];
  }
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const [outer] of shape.p) {
    for (const [lon, lat] of outer) {
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
      minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    }
  }
  // Countries that cross the 180° line (Fiji, Russia's far east) would span the whole world.
  if (maxLon - minLon > 180) {
    const position = countryPosition(code);
    if (position) return countryBoundsAround(position);
  }
  return [{ latitude: minLat, longitude: minLon }, { latitude: maxLat, longitude: maxLon }];
}

function countryBoundsAround({ latitude, longitude }: { latitude: number; longitude: number }) {
  return [{ latitude: latitude - 8, longitude: longitude - 12 }, { latitude: latitude + 8, longitude: longitude + 12 }];
}

/** Map polygons for react-native-maps: outer ring plus holes, per polygon of the country. */
export function countryPolygons(code: string) {
  const shape = byCode.get(code);
  if (!shape) return [];
  return shape.p.map(([outer, ...holes]) => ({
    coordinates: outer.map(([lon, lat]) => ({ latitude: lat, longitude: lon })),
    holes: holes.map((hole) => hole.map(([lon, lat]) => ({ latitude: lat, longitude: lon }))),
  }));
}

/** Flat (equirectangular) projection used by the SVG maps: longitude -180…180, latitude 84…-58. */
export const FLAT_MAP = { width: 360, height: 142, top: 84 } as const;
export const flatPoint = (longitude: number, latitude: number) => [longitude + 180, FLAT_MAP.top - latitude] as const;

/** SVG path data for every outline, computed once. */
export const FLAT_PATHS = WORLD_SHAPES.map((shape) => ({
  code: shape.c,
  d: shape.p.flatMap((polygon) => polygon.map((ring) =>
    `M${ring.map(([lon, lat]) => flatPoint(lon, lat).map((n) => Math.round(n * 100) / 100).join(' ')).join('L')}Z`)).join(''),
}));
