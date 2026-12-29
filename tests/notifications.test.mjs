import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

/** Loads a source file with its imports replaced by small stand-ins. */
async function load(path, stubs) {
  const source = await readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  vm.runInNewContext(outputText, { module, exports: module.exports, Date, require: (name) => stubs[name] ?? {} });
  return module.exports;
}

const notifications = await load('lib/notifications.ts', {
  'expo-notifications': { setNotificationHandler() {}, AndroidImportance: {}, SchedulableTriggerInputTypes: {} },
  'react-native': { Platform: { OS: 'web' } },
  'expo-constants': { default: { executionEnvironment: 'storeClient' }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
});
const updates = await load('services/updates.ts', { '@/lib/api': {} });

test('reminders come 30, 10 and 1 day before a trip, in the morning, and only in the future', () => {
  const now = new Date(2027, 0, 1, 12);
  const times = notifications.reminderTimes('2027-03-01', now);
  assert.deepEqual([...times].map((reminder) => reminder.days), [30, 10, 1]);
  assert.deepEqual([...times].map((reminder) => [reminder.at.getMonth(), reminder.at.getDate(), reminder.at.getHours()]), [[0, 30, 9], [1, 19, 9], [1, 28, 9]]);
  assert.deepEqual([...notifications.reminderTimes('2027-01-08', now)].map((reminder) => reminder.days), [1]);
  assert.equal(notifications.reminderTimes('2026-12-01', now).length, 0, 'past trips get none');
});

test('an update reads as a short sentence', () => {
  const base = { trip_id: 't', trip_title: 'Rome', item_id: 'i', created_at: '2027-01-01T00:00:00Z', actor: { id: 'u', name: 'Bob' } };
  assert.equal(updates.describeUpdate({ ...base, kind: 'entry', title: 'Day one' }), 'Bob wrote “Day one” in Rome');
  assert.equal(updates.describeUpdate({ ...base, kind: 'entry', title: null }), 'Bob wrote in Rome');
  assert.equal(updates.describeUpdate({ ...base, kind: 'member', title: null }), 'Bob joined Rome');
});
