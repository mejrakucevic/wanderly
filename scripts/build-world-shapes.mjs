// Turns Natural Earth admin-0 countries (GeoJSON) into a compact list for the app:
// [{ c: ISO alpha-2 or "" for land without a code, p: [polygon: [ring: [[lon, lat], ...]]] }]
// Usage: node scripts/build-world-shapes.mjs ne_110m_admin_0_countries.geojson src/data/world-shapes.json
// Source: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson
import { readFileSync, writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
const data = JSON.parse(readFileSync(input, 'utf8'));
const round = (n) => Math.round(n * 100) / 100;

const shapes = data.features.map((f) => {
  const props = f.properties;
  const code = [props.ISO_A2_EH, props.ISO_A2].find((v) => typeof v === 'string' && /^[A-Z]{2}$/.test(v)) ?? '';
  const g = f.geometry;
  const polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return {
    c: code,
    p: polygons.map((poly) => poly.map((ring) => {
      const out = [];
      for (const [lon, lat] of ring) {
        const point = [round(lon), round(lat)];
        const last = out[out.length - 1];
        if (!last || last[0] !== point[0] || last[1] !== point[1]) out.push(point);
      }
      return out;
    }).filter((ring) => ring.length >= 4)).filter((poly) => poly.length > 0),
  };
}).filter((s) => s.p.length > 0);

writeFileSync(output, JSON.stringify(shapes));
const codes = shapes.map((s) => s.c).filter(Boolean);
console.log(`${shapes.length} shapes, ${codes.length} with codes, ${new Set(codes).size} unique`);
console.log('without code:', data.features.filter((f) => !/^[A-Z]{2}$/.test(f.properties.ISO_A2_EH ?? '') && !/^[A-Z]{2}$/.test(f.properties.ISO_A2 ?? '')).map((f) => f.properties.ADMIN).join(', '));
