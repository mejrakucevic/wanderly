import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/utils/globe.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const module = { exports: {} };
vm.runInNewContext(outputText, { module, exports: module.exports, Math });
const globe = module.exports;
const close = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, `${a} ≈ ${b}`);

test('a tap finds the point that was drawn there, and space is nothing', () => {
  for (const [lon, lat, centerLon, centerLat] of [[14.4, 50.1, 15, 25], [-74, 40.7, -60, 10], [151.2, -33.9, 140, -20], [179, 10, -175, 0]]) {
    const point = globe.globePoint(lon, lat, centerLon, centerLat, 150, 200, 300);
    assert.ok(point, 'the point faces us');
    const back = globe.globeInvert(point.x, point.y, centerLon, centerLat, 150, 200, 300);
    close(back.lat, lat, 1e-6);
    close(globe.wrapLon(back.lon - lon), 0, 1e-6);
  }
  assert.equal(globe.globeInvert(10, 10, 0, 0, 100, 200, 200), null);
  assert.equal(globe.globePoint(180, 0, 0, 0, 100, 200, 200), null, 'the far side is hidden');
});

test('the far side is pulled onto the edge, and hidden shapes are left out', () => {
  const ring = globe.prepareRings([[[0, 0], [90, 0], [180, 0], [-90, 0]]]);
  const d = globe.globePath(ring, 0, 0, 100, 0, 0);
  const numbers = d.match(/-?\d+(\.\d+)?/g).map(Number);
  for (let i = 0; i < numbers.length; i += 2) assert.ok(Math.hypot(numbers[i], numbers[i + 1]) <= 100.05);
  assert.equal(globe.globePath(globe.prepareRings([[[170, 0], [175, 5], [178, -5]]]), 0, 0, 100, 0, 0), '');
  // Lines stop at the horizon instead of running along it.
  assert.doesNotMatch(globe.globePath(globe.prepareRings([[[60, 0], [120, 0], [160, 0]]]), 0, 0, 100, 0, 0, false), /L/);
});

test('the globe takes the short way round, and a country is centred on its biggest part', () => {
  assert.equal(globe.nearestLon(170, -170), 190);
  assert.equal(globe.nearestLon(-500, 10), -350); // the same place as 10°, a little to the east
  const france = [[[[-5, 43], [8, 43], [8, 51], [-5, 51]]], [[[-54, 2], [-51, 2], [-51, 5], [-54, 5]]]];
  assert.deepEqual({ ...globe.shapeCenter(france) }, { lon: 1.5, lat: 47 });
  assert.equal(globe.shapeCenter([]), null);
});

test('zooming to a country: only its nearby parts count, and it fills the room', () => {
  const france = [[[[-5, 43], [8, 43], [8, 51], [-5, 51]]], [[[-54, 2], [-51, 2], [-51, 5], [-54, 5]]]];
  const reach = globe.countryReach(france, { lon: 1.5, lat: 47 });
  assert.ok(reach > 6 && reach < 9, `mainland only, not French Guiana (${reach})`);
  assert.equal(globe.countryReach([[[[14, 35.9], [14.1, 36]]]], { lon: 14.05, lat: 35.95 }), 1.5, 'tiny places get a minimum');
  const r = globe.radiusToFit(reach, 150);
  close(r * Math.sin((reach * Math.PI) / 180), 150);
});
