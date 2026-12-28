import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, linkSync, rmSync } from 'node:fs';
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

async function waitForStatus(server, auth, predicate, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  let latest;
  while (Date.now() < deadline) {
    latest = await readStatus(server, auth);
    if (predicate(latest)) return latest;
    await wait(150);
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

test('real DSH revalidates a backup Node after the executable at the same path changes', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  const backupPath = join(temp.home, 'cached-node.exe');
  try {
    linkSync(process.execPath, backupPath);
  } catch {
    copyFileSync(process.execPath, backupPath);
  }
  let server;
  try {
    await createWebProfile(temp.home, 'node-cache-test');
    await installLocalBundle(temp.home, 'node-cache-test');
    server = await startWebProfile(temp.home, 'node-cache-test');
    const auth = await authenticate(server);

    const savedResponse = await saveBackup(server, auth, backupPath);
    assert.equal(savedResponse.status, 200, await savedResponse.clone().text());
    const saved = await savedResponse.json();
    assert.equal(saved.saved.version, `v${process.versions.node}`);
    await waitForStatus(server, auth, (value) => value.config.node?.backupPath === saved.saved.nodeBackupPath);

    let state = await readStatus(server, auth, '?refresh=1');
    assert.equal(state.node.backup.status, 'valid');
    const primedAt = Date.now();

    // Replace the executable at the same path while the 30s Node observation
    // cache still holds the old valid snapshot.
    rmSync(backupPath, { force: true });
    const winps = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    copyFileSync(winps, backupPath);

    // After the observation cache expires, a status read must revalidate the
    // new executable identity rather than reuse the cached Node version.
    await wait(Math.max(0, 31_000 - (Date.now() - primedAt)));
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      state = await readStatus(server, auth);
      if (state.node.backup.status === 'invalid') break;
      await wait(200);
    }
    assert.equal(state.node.backup.status, 'invalid');
    assert.ok(['execution-failed', 'wrong-program', 'output-invalid'].includes(state.node.backup.error?.code), JSON.stringify(state.node.backup));
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
