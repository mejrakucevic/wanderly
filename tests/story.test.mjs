import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

async function load(file) {
  const source = await readFile(new URL(`../src/utils/${file}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  vm.runInNewContext(outputText, { module, exports: module.exports });
  return module.exports;
}
const { storyRoute, routeKm, uniquePlaces, projectRoute, mainCountry, formatKm } = await load('story');
const { addMonths } = await load('format');
const hotel = { name: 'Hotel', lat: 50.0875, lng: 14.4213, country_code: 'CZ' };
const castle = { name: 'Castle', lat: 50.0911, lng: 14.4016, country_code: 'CZ' };
const dresden = { name: 'Dresden', lat: 51.0504, lng: 13.7373, country_code: 'DE' };

test('the route follows dates and times and skips repeats', () => {
  const route = storyRoute([
    { date: '2026-12-03', place: dresden },
    { date: '2026-12-01', time: '15:00', place: castle },
    { date: '2026-12-01', time: '09:00', place: hotel },
    { date: '2026-12-01', time: '10:00', place: hotel },
    { date: '2026-12-02', place: hotel },
    { date: '2026-12-02', place: null },
  ]);
  assert.deepEqual([...route].map((p) => p.name), ['Hotel', 'Castle', 'Hotel', 'Dresden']);
  assert.equal(uniquePlaces(route).length, 3);
  assert.equal(mainCountry(route), 'CZ');
  assert.equal(mainCountry([]), null);
  const km = routeKm(route);
  assert.ok(km > 115 && km < 130, String(km)); // Prague to Dresden is about 118 km
  assert.equal(routeKm([hotel]), 0);
  assert.equal(formatKm(0.42), '400 m');
});

test('the drawn route stays in its box, also for one place or across the date line', () => {
  const inside = (points) => points.every((p) => p.x >= 19.9 && p.x <= 280.1 && p.y >= 19.9 && p.y <= 180.1);
  assert.ok(inside(projectRoute([hotel, castle, dresden], 300, 200, 20)));
  assert.equal(JSON.stringify(projectRoute([hotel], 300, 200, 20)), '[{"x":150,"y":100}]');
  assert.ok(inside(projectRoute([{ ...hotel, lat: 10 }, { ...castle, lat: 10 }], 300, 200, 20)));
  const [fiji, samoa] = projectRoute([{ name: 'Fiji', lat: -18, lng: 178 }, { name: 'Samoa', lat: -14, lng: -172 }], 300, 200, 20);
  assert.ok(samoa.x > fiji.x && samoa.x - fiji.x <= 260.1);
});

test('addMonths keeps the day, or uses the last day of a shorter month', () => {
  assert.equal(addMonths('2026-12-12', 12), '2027-12-12');
  assert.equal(addMonths('2026-08-31', 6), '2027-02-28');
  assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
});
