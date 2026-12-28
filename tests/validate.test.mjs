import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/utils/validate.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const module = { exports: {} };
vm.runInNewContext(outputText, { module, exports: module.exports, Intl, Number });
const v = module.exports;
const plain = (value) => JSON.parse(JSON.stringify(value));

test('amounts: what people type by mistake is named, never silently changed', () => {
  const eur = { currency: 'EUR', max: 10_000_000 };
  assert.deepEqual(plain(v.parseAmount('12,50', eur)), { value: 12.5 });
  assert.deepEqual(plain(v.parseAmount(' 12.5 ', eur)), { value: 12.5 });
  assert.deepEqual(plain(v.parseAmount('', eur)), { value: null }, 'empty is allowed (optional fields)');
  assert.match(v.parseAmount('-5', eur).error, /negative/);
  assert.match(v.parseAmount('12abc', eur).error, /number/);
  assert.match(v.parseAmount('1.000,50', eur).error, /number/);
  assert.match(v.parseAmount('1e5', eur).error, /number/);
  assert.match(v.parseAmount('10.999', eur).error, /2 decimal/, 'no silent rounding');
  assert.match(v.parseAmount('1500.5', { currency: 'JPY', max: 1e7 }).error, /whole number/);
  assert.match(v.parseAmount('20000000', eur).error, /at most 10,000,000/);
  assert.match(v.parseAmount('0', { ...eur, allowZero: false }).error, /more than 0/);
  assert.deepEqual(plain(v.parseAmount('0', eur)), { value: 0 });
});

test('overlapping trips: shared days count, back-to-back trips do not', () => {
  const trips = [
    { id: 'a', title: 'A', start_date: '2027-03-10', end_date: '2027-03-20' },
    { id: 'b', title: 'B', start_date: '2027-04-01', end_date: '2027-04-01' },
  ];
  const ids = (start, end, except) => v.overlappingTrips(trips, start, end, except).map((t) => t.id).join();
  assert.equal(ids('2027-03-15', '2027-03-25'), 'a', 'starts inside');
  assert.equal(ids('2027-03-01', '2027-03-10'), 'a', 'one shared day');
  assert.equal(ids('2027-03-20', '2027-03-20'), 'a', 'starts on its last day');
  assert.equal(ids('2027-03-12', '2027-03-14'), 'a', 'fully inside');
  assert.equal(ids('2027-03-01', '2027-04-30'), 'a,b', 'covers both');
  assert.equal(ids('2027-03-21', '2027-03-31'), '', 'starts the day after: no overlap');
  assert.equal(ids('2027-03-01', '2027-03-09'), '', 'ends the day before');
  assert.equal(ids('2027-03-10', '2027-03-20', 'a'), '', 'a trip never overlaps itself while being edited');
});

test('plan items outside new trip dates, and sensible years', () => {
  const items = [
    { trip_id: 't', activity_date: '2027-07-08', end_date: '2027-07-10' },
    { trip_id: 't', activity_date: '2027-07-02', end_date: null },
    { trip_id: 'other', activity_date: '2020-01-01', end_date: null },
  ];
  assert.equal(v.planItemsOutside(items, 't', '2027-07-01', '2027-07-10'), 0);
  assert.equal(v.planItemsOutside(items, 't', '2027-07-01', '2027-07-09'), 1, 'a stay that ends after the trip');
  assert.equal(v.planItemsOutside(items, 't', '2027-07-03', '2027-07-09'), 2);
  assert.equal(v.dateInRange('2027-07-01'), true);
  assert.equal(v.dateInRange('0202-07-01'), false);
  assert.equal(v.dateInRange('2202-07-01'), false);
});
