import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

import {
  authenticatedFetch,
  authenticate,
  createTestHome,
  createWebProfile,
  installLocalBundle,
  startWebProfile,
} from '../helpers/dsh-host.mjs';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readStatus(server, auth, query = '') {
  const response = await authenticatedFetch(server, `/dsh-windows-dev-env/status${query}`, {}, auth);
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
}

async function waitForStatus(server, auth, predicate, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  let latest;
  while (Date.now() < deadline) {
    latest = await readStatus(server, auth);
    if (predicate(latest)) return latest;
    await wait(100);
  }
  assert.fail(`status condition not reached; latest=${JSON.stringify(latest?.node)}`);
}

async function saveBackup(server, auth, path) {
  return authenticatedFetch(server, '/dsh-windows-dev-env/node/backup', {
    method: 'POST',
    headers: { origin: server.url, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ path }),
  }, auth);
}

test('real DSH reports Node/nvm facts and validates, saves, distinguishes and clears a backup executable', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    await createWebProfile(temp.home, 'node-test');
    await installLocalBundle(temp.home, 'node-test');
    server = await startWebProfile(temp.home, 'node-test');
    const auth = await authenticate(server);

    let state = await readStatus(server, auth, '?refresh=1');
    const node = state.node;
    assert.ok(node, 'status includes Node observations');
    assert.ok(!Number.isNaN(Date.parse(node.observedAt)));
    assert.ok(Array.isArray(node.installedVersions));
    assert.ok(node.installedVersions.every((entry) => existsSync(entry.executable)));
    assert.equal(node.commands.node.current, node.current?.path ?? null);
    if (process.env.NVM_HOME && process.env.NVM_SYMLINK) {
      assert.equal(node.manager.kind, 'nvm-windows', 'recognizes nvm-windows only from explicit typical env');
      assert.equal(node.manager.root.toLowerCase(), process.env.NVM_HOME.toLowerCase());
    }
    assert.ok(node.current, 'the fixture host environment resolves an actual node command');
    assert.match(node.current.version, /^v\d+\.\d+\.\d+/);
    assert.ok(node.current.realPath && existsSync(node.current.realPath));
    const backupTarget = node.current.realPath ?? node.current.path;
    const expectedCanonical = realpathSync.native(backupTarget);

    const noOrigin = await authenticatedFetch(server, '/dsh-windows-dev-env/node/backup', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: join(temp.home, 'missing-node.exe') }),
    }, auth);
    assert.equal(noOrigin.status, 422, 'the DSH desktop outer transport forwards without Origin and still reaches path validation');
    assert.equal((await noOrigin.json()).error.code, 'NODE_BACKUP_INVALID');

    const invalid = await saveBackup(server, auth, join(temp.home, 'missing-node.exe'));
    assert.equal(invalid.status, 422);
    const invalidBody = await invalid.json();
    assert.equal(invalidBody.error.code, 'NODE_BACKUP_INVALID');
    assert.equal(invalidBody.error.details.reason, 'not-found');
    state = await readStatus(server, auth);
    assert.equal(state.config.node.backupPath, null, 'invalid executable must not be persisted');

    const savedResponse = await saveBackup(server, auth, backupTarget);
    assert.equal(savedResponse.status, 200, await savedResponse.clone().text());
    const saved = await savedResponse.json();
    assert.equal(saved.ok, true);
    assert.equal(saved.saved.nodeBackupPath, expectedCanonical);
    assert.match(saved.saved.version, /^v\d+\.\d+\.\d+/);

    state = await waitForStatus(server, auth, (value) => value.config.node?.backupPath === expectedCanonical);
    assert.equal(state.node.backup.status, 'valid');
    assert.equal(state.node.backup.version, saved.saved.version);
    assert.equal(state.node.backup.configuredPath, expectedCanonical);
    assert.notEqual(state.node.backup.configuredPath, state.node.current?.path ?? null, 'a canonical backup path is still distinct from command PATH resolution');

    const clearedResponse = await saveBackup(server, auth, null);
    assert.equal(clearedResponse.status, 200, await clearedResponse.clone().text());
    state = await waitForStatus(server, auth, (value) => value.config.node?.backupPath === null);
    assert.equal(state.node.backup.status, 'not-configured');
    assert.equal(state.node.backup.configuredPath, null);

    const again = await saveBackup(server, auth, backupTarget);
    assert.equal(again.status, 200);
    await waitForStatus(server, auth, (value) => value.config.node?.backupPath === expectedCanonical);
    await server.close();
    server = await startWebProfile(temp.home, 'node-test');
    const auth2 = await authenticate(server);
    state = await readStatus(server, auth2, '?refresh=1');
    assert.equal(state.config.node.backupPath, expectedCanonical, 'Node backup survives a host restart');
    assert.equal(state.node.backup.status, 'valid');
    assert.equal(state.node.backup.version, saved.saved.version);
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
