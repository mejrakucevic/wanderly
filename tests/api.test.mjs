import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

async function loadApi({ session = { access_token: 'test-token' }, fetch, url = 'http://localhost:3000', hostUri }) {
  const source = await readFile(new URL('../src/lib/api.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  const supabase = { getSupabase: () => ({ auth: { getSession: async () => ({ data: { session }, error: null }) } }) };
  const constants = { __esModule: true, default: { expoConfig: hostUri ? { hostUri } : null } };
  vm.runInNewContext(outputText, {
    module, exports: module.exports, process: { env: { EXPO_PUBLIC_API_URL: url } },
    Error, Promise, AbortController, setTimeout, clearTimeout, fetch,
    require: (name) => (name === 'expo-constants' ? constants : supabase),
  });
  return module.exports;
}

test('in development the API host follows the Expo dev server, so a new Wi-Fi address needs no .env change', async () => {
  const { resolveApiUrl } = await loadApi({ fetch: () => assert.fail('No request') });
  // Old address in .env.local, computer now on another network: the dev server's host wins, the port stays.
  assert.equal(resolveApiUrl('http://192.168.0.173:3000', '192.168.1.113:8081'), 'http://192.168.1.113:3000');
  assert.equal(resolveApiUrl('http://localhost:4000/', '10.0.0.7:8081'), 'http://10.0.0.7:4000');
  assert.equal(resolveApiUrl(undefined, '192.168.1.113:8081'), 'http://192.168.1.113:3000');
  // A deployed API is never replaced; tunnels and production builds (no dev host) keep the configured URL.
  assert.equal(resolveApiUrl('https://api.wanderly.app', '192.168.1.113:8081'), 'https://api.wanderly.app');
  assert.equal(resolveApiUrl('http://192.168.0.173:3000', 'abc-anonymous-8081.exp.direct'), 'http://192.168.0.173:3000');
  assert.equal(resolveApiUrl('http://192.168.0.173:3000', undefined), 'http://192.168.0.173:3000');
  assert.equal(resolveApiUrl('', undefined), undefined);
});
test('requests go to the dev server host', async () => {
  let requested;
  const api = await loadApi({ url: 'http://192.168.0.173:3000', hostUri: '192.168.1.113:8081', fetch: async (url) => { requested = url; return { status: 200, ok: true, json: async () => [] }; } });
  await api.apiRequest('/api/trips');
  assert.equal(requested, 'http://192.168.1.113:3000/api/trips');
});

test('data requests use the Node API with a bearer token', async () => {
  let request;
  const api = await loadApi({ fetch: async (url, options) => { request = { url, options }; return { status: 201, ok: true, json: async () => ({ id: 'trip' }) }; } });
  assert.equal((await api.apiRequest('/api/trips', 'POST', { title: 'Summer' })).id, 'trip');
  assert.equal(request.url, 'http://localhost:3000/api/trips');
  assert.equal(request.options.headers.Authorization, 'Bearer test-token');
  assert.equal(request.options.body, JSON.stringify({ title: 'Summer' }));
});
test('signed-out users cannot send data requests', async () => {
  const api = await loadApi({ session: null, fetch: () => assert.fail('Must not send a request') });
  await assert.rejects(api.apiRequest('/api/trips'), (error) => error.status === 401);
});
test('delete handles empty responses and HTTP errors remain actionable', async () => {
  const api = await loadApi({ fetch: async () => ({ status: 204, ok: true, json: () => assert.fail('No JSON body on 204') }) });
  assert.equal(await api.apiRequest('/api/trips/id', 'DELETE'), undefined);
  const failed = await loadApi({ fetch: async () => ({ status: 404, ok: false, json: async () => ({ error: 'Trip not found.' }) }) });
  await assert.rejects(failed.apiRequest('/api/trips/id'), (error) => error.status === 404 && error.message === 'Trip not found.');
});
