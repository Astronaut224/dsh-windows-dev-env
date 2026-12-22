import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  authenticatedFetch,
  authenticate,
  createTestHome,
  createWebProfile,
  installBundleDir,
  installLocalBundle,
  runDsh,
  startWebProfile,
} from '../helpers/dsh-host.mjs';

const probeFixture = fileURLToPath(new URL('../fixtures/pwsh-takeover-probe', import.meta.url));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readStatus(server, auth, refresh = true) {
  const response = await authenticatedFetch(server, `/dsh-windows-dev-env/status${refresh ? '?refresh=1' : ''}`, {}, auth);
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
}

async function waitForStatus(server, auth, predicate, { refresh = false, timeout = 10_000 } = {}) {
  const deadline = Date.now() + timeout;
  let latest;
  while (Date.now() < deadline) {
    latest = await readStatus(server, auth, refresh);
    if (predicate(latest)) return latest;
    await wait(120);
  }
  assert.fail(`status condition not reached: ${JSON.stringify(latest?.powershell?.control)} actual=${JSON.stringify(latest?.powershell?.actual)}`);
}

async function officialState(server, auth) {
  const response = await authenticatedFetch(server, '/__dsh-wde-spike/state', {}, auth);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  return body;
}

async function applyPowerShell(server, auth, path) {
  return authenticatedFetch(server, '/dsh-windows-dev-env/powershell/apply', {
    method: 'POST',
    headers: { origin: server.url, 'content-type': 'application/json' },
    body: JSON.stringify({ path }),
  }, auth);
}

async function followPowerShell(server, auth) {
  return authenticatedFetch(server, '/dsh-windows-dev-env/powershell/follow', {
    method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: '{}',
  }, auth);
}

async function probeShell(server, auth) {
  const response = await authenticatedFetch(server, '/__dsh-wde-spike/shell', {}, auth);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.ok, true, JSON.stringify(body));
  return body;
}

function wrapperExecutable(home) {
  const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
  const dir = join(home, 'pwsh-wrapper');
  mkdirSync(dir, { recursive: true });
  const source = join(dir, 'wrapper.cs');
  const exe = join(dir, 'pwsh7.exe');
  writeFileSync(source, [
    'using System;',
    'class ProbeWrapper {',
    '  static int Main(string[] args) {',
    '    Console.WriteLine("DSH_WDE_PSPROBE|Core|7.7.1|7");',
    '    return 0;',
    '  }',
    '}',
  ].join('\n'), 'utf8');
  const compiled = spawnSync(csc, ['/nologo', `/out:${exe}`, source], { encoding: 'utf8', windowsHide: true });
  assert.equal(compiled.status, 0, `compile fixture wrapper: ${compiled.stdout}\n${compiled.stderr}`);
  return exe;
}

test('takeover applies through official config, confirms effective use, detects external edits, restores originals, survives restart and uninstall', { timeout: 240_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    await createWebProfile(temp.home, 'takeover-test');
    await installLocalBundle(temp.home, 'takeover-test');
    await installBundleDir(temp.home, 'takeover-test', probeFixture);
    server = await startWebProfile(temp.home, 'takeover-test');
    let auth = await authenticate(server);
    let status = await readStatus(server, auth);
    assert.equal(status.powershell.control.supported, true);
    assert.equal(status.powershell.control.mode, 'follow');
    assert.equal(status.powershell.control.state, 'following');
    assert.equal(status.powershell.actual.source, 'auto');
    let official = await officialState(server, auth);
    assert.equal(official.entries[0].config?.pwshPath ?? null, null, 'temp profile starts with automatic resolution');
    const corePath = status.powershell.actual.path;
    const winps = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

    let response = await applyPowerShell(server, auth, corePath);
    assert.equal(response.status, 200, await response.clone().text());
    let applied = await response.json();
    assert.equal(applied.saved.path, corePath);
    assert.equal(applied.control.mode, 'specified');
    assert.equal(applied.control.ownedPath, corePath);
    assert.equal(applied.control.originalWasSet, false);
    assert.equal(applied.control.state, 'effective', JSON.stringify(applied.control));
    status = await waitForStatus(server, auth, (value) => value.powershell.control.mode === 'specified' && value.powershell.control.state === 'effective');
    assert.equal(status.powershell.actual.path, corePath);
    assert.equal(status.powershell.actual.declaredPath, corePath);
    assert.equal(status.powershell.actual.source, 'configured');
    assert.equal(status.powershell.actual.validation.status, 'valid-core7');
    assert.equal(status.capabilities.powershell.takeover, true);
    official = await officialState(server, auth);
    assert.equal(official.entries[0].config?.pwshPath, corePath);
    const shell = await probeShell(server, auth);
    assert.match(shell.stdout, /Core 7\./, 'the official executor actually runs the saved path');

    // A fresh plugin instance recognizes the ownership marker and persisted official path.
    await server.close();
    server = await startWebProfile(temp.home, 'takeover-test');
    auth = await authenticate(server);
    status = await readStatus(server, auth);
    assert.equal(status.powershell.control.mode, 'specified');
    assert.equal(status.powershell.control.state, 'effective');
    assert.equal(status.powershell.control.ownedPath, corePath);

    // Another writer changes the official value. The plugin reports it and does not overwrite it.
    const external = await authenticatedFetch(server, '/__dsh-wde-spike/apply', {
      method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: JSON.stringify({ pwshPath: winps }),
    }, auth);
    assert.equal(external.status, 200);
    status = await waitForStatus(server, auth, (value) => value.powershell.control.state === 'external-modified', { refresh: true });
    assert.equal(status.powershell.control.ownedPath, corePath);
    assert.equal(status.powershell.actual.path, winps);
    assert.equal(status.powershell.actual.validation.status, 'incompatible-version');
    await wait(300);
    official = await officialState(server, auth);
    assert.equal(official.entries[0].config?.pwshPath, winps, 'the plugin never silently overwrites an externally changed path');

    // Explicitly reapplying a validated path is the user's choice, not automatic recovery.
    response = await applyPowerShell(server, auth, corePath);
    assert.equal(response.status, 200, await response.clone().text());
    status = await waitForStatus(server, auth, (value) => value.powershell.control.state === 'effective');
    assert.equal(status.powershell.control.ownedPath, corePath);
    assert.equal(status.powershell.control.originalWasSet, false);

    // Switch back to follow: the original unset value is restored (no explicit pwshPath).
    response = await followPowerShell(server, auth);
    assert.equal(response.status, 200, await response.clone().text());
    const followed = await response.json();
    assert.equal(followed.restored.originalWasSet, false);
    status = await waitForStatus(server, auth, (value) => value.powershell.control.mode === 'follow' && value.powershell.control.state === 'following');
    assert.equal(status.powershell.control.ownedPath, null);
    assert.equal(status.powershell.actual.source, 'auto');
    assert.equal(status.powershell.actual.path, corePath);
    official = await officialState(server, auth);
    assert.equal(official.entries[0].config?.pwshPath ?? null, null, 'following removes the override and lets DSH auto-resolve');

    // Capture an explicit pre-takeover official value, including a non-7 one.
    await authenticatedFetch(server, '/__dsh-wde-spike/apply', {
      method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: JSON.stringify({ pwshPath: winps }),
    }, auth);
    status = await waitForStatus(server, auth, (value) => value.powershell.actual.path === winps && value.powershell.control.state === 'following', { refresh: true });
    assert.equal(status.powershell.actual.validation.status, 'incompatible-version');
    response = await applyPowerShell(server, auth, corePath);
    assert.equal(response.status, 200, await response.clone().text());
    applied = await response.json();
    assert.equal(applied.control.originalWasSet, true);
    assert.equal(applied.control.originalPath, winps);
    status = await waitForStatus(server, auth, (value) => value.powershell.control.state === 'effective');
    assert.equal(status.powershell.control.originalPath, winps);
    response = await followPowerShell(server, auth);
    assert.equal(response.status, 200, await response.clone().text());
    status = await waitForStatus(server, auth, (value) => value.powershell.control.mode === 'follow');
    official = await officialState(server, auth);
    assert.equal(official.entries[0].config?.pwshPath, winps, 'following restores the explicit pre-takeover official value');
    assert.equal(status.powershell.actual.path, winps);
    assert.equal(status.powershell.actual.source, 'configured');
    assert.equal(status.powershell.actual.validation.status, 'incompatible-version');

    // Save a valid takeover again, then uninstall the plugin while the host is stopped.
    response = await applyPowerShell(server, auth, corePath);
    assert.equal(response.status, 200, await response.clone().text());
    await waitForStatus(server, auth, (value) => value.powershell.control.state === 'effective');
    await server.close();
    server = undefined;
    const removed = runDsh(['plugin', '--profile', 'takeover-test', 'remove', 'dsh-windows-dev-env'], { home: temp.home });
    assert.equal(removed.status, 0, `${removed.stdout}\n${removed.stderr}`);
    server = await startWebProfile(temp.home, 'takeover-test');
    auth = await authenticate(server);
    official = await officialState(server, auth);
    assert.equal(official.entries[0].config?.pwshPath, corePath, 'uninstalling the plugin does not undo the explicitly saved official path');
    const stillCore = await probeShell(server, auth);
    assert.match(stillCore.stdout, /Core 7\./);
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});

test('a saved specified path that later disappears stays specified as invalid and does not silently fall back to following', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    const wrapper = wrapperExecutable(temp.home);
    await createWebProfile(temp.home, 'takeover-invalid');
    await installLocalBundle(temp.home, 'takeover-invalid');
    await installBundleDir(temp.home, 'takeover-invalid', probeFixture);
    server = await startWebProfile(temp.home, 'takeover-invalid');
    const auth = await authenticate(server);
    const initial = await readStatus(server, auth);
    const corePath = initial.powershell.actual.path;
    assert.notEqual(wrapper.toLowerCase(), corePath.toLowerCase());

    const response = await applyPowerShell(server, auth, wrapper);
    assert.equal(response.status, 200, await response.clone().text());
    let status = await waitForStatus(server, auth, (value) => value.powershell.control.state === 'effective');
    assert.equal(status.powershell.control.ownedPath, wrapper);
    assert.equal(status.powershell.actual.path, wrapper);
    assert.equal(status.powershell.actual.validation.status, 'valid-core7');

    unlinkSync(wrapper);
    status = await waitForStatus(server, auth, (value) => value.powershell.control.state === 'invalid', { refresh: true });
    assert.equal(status.powershell.control.mode, 'specified', 'the saved mode is kept');
    assert.equal(status.powershell.control.ownedPath, wrapper);
    assert.equal(status.powershell.control.reason, 'not-found');
    assert.equal(status.powershell.actual.declaredPath, wrapper);
    assert.equal(status.powershell.actual.validation.status, 'not-found');
    assert.notEqual(status.powershell.actual.path, corePath, 'the plugin does not quietly substitute a working auto-resolved path');
    const official = await officialState(server, auth);
    assert.equal(official.entries[0].config?.pwshPath, wrapper);

    const followed = await followPowerShell(server, auth);
    assert.equal(followed.status, 200, await followed.clone().text());
    status = await waitForStatus(server, auth, (value) => value.powershell.control.mode === 'follow' && value.powershell.control.state === 'following');
    assert.equal(status.powershell.actual.path, corePath, 'only an explicit switch back restores automatic resolution');
    assert.equal(status.powershell.actual.validation.status, 'valid-core7');
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
