import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

// Loads src/utils/invites.ts with a stand-in for expo-linking.
async function loadInvites() {
  const source = await readFile(new URL('../src/utils/invites.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  vm.runInNewContext(outputText, {
    module, exports: module.exports,
    require: () => ({ createURL: (path) => `wanderly://${path}` }),
  });
  return module.exports;
}

const token = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde';

test('invite links carry the token and open the invite screen', async () => {
  const invites = await loadInvites();
  assert.equal(token.length, 43);
  assert.equal(invites.inviteUrl(token), `wanderly://invite/${token}`);
});

test('the token is found in any pasted link, or alone', async () => {
  const { parseInviteToken } = await loadInvites();
  for (const pasted of [token, ` ${token}\n`, `wanderly://invite/${token}`, `exp://192.168.1.5:8081/--/invite/${token}`, `https://wanderly.example/invite/${token}`, `Join my trip “Lisbon” on Wanderly: wanderly://invite/${token}`]) {
    assert.equal(parseInviteToken(pasted), token, pasted);
  }
  for (const pasted of ['', 'hello', 'wanderly://invite/too-short']) assert.equal(parseInviteToken(pasted), null, pasted);
});

test('an invite opened while signed out is remembered once', async () => {
  const { rememberInvite, takePendingInvite } = await loadInvites();
  assert.equal(takePendingInvite(), null);
  rememberInvite(token);
  assert.equal(takePendingInvite(), token);
  assert.equal(takePendingInvite(), null);
});
