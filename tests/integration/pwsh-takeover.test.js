import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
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

const fixtureDir = fileURLToPath(new URL('../fixtures/pwsh-takeover-probe', import.meta.url));

async function getJson(server, auth, path) {
  const response = await authenticatedFetch(server, path, {}, auth);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.ok, true, JSON.stringify(body));
  return body;
}

async function waitFor(server, auth, predicate, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  let state;
  while (Date.now() < deadline) {
    state = await getJson(server, auth, '/__dsh-wde-spike/state');
    if (predicate(state)) return state;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  assert.fail(`condition not reached; state=${JSON.stringify(state)}`);
}

test('DSH config editor can change the official PowerShell executor path and the active executor follows it', { timeout: 180_000 }, async () => {
  const winps = join(process.env.WINDIR ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  assert.ok(existsSync(winps), 'Windows PowerShell 5.1 is needed as a visibly different path');

  const temp = await createTestHome();
  let server;
  try {
    await createWebProfile(temp.home, 'takeover-spike');
    await installLocalBundle(temp.home, 'takeover-spike');
    await installBundleDir(temp.home, 'takeover-spike', fixtureDir);
    server = await startWebProfile(temp.home, 'takeover-spike');
    const auth = await authenticate(server);

    let state = await getJson(server, auth, '/__dsh-wde-spike/state');
    assert.equal(state.entries.length, 1, `exactly one active official pwsh-sandbox row must be editable; state=${JSON.stringify(state)}`);
    assert.equal(state.entries[0].name, '@deepseek-ai/dsh-pwsh-sandbox');
    assert.ok(state.shell, 'shell service must be observable');
    const baseline = await getJson(server, auth, '/__dsh-wde-spike/shell');
    assert.equal(baseline.ok, true, JSON.stringify(baseline));
    assert.equal(baseline.exitCode, 0, JSON.stringify(baseline));
    assert.match(baseline.stdout, /Core\s+7\./, 'the baseline executor must already be PowerShell 7');
    const coreTarget = state.shell.pwshPath;
    assert.equal(typeof coreTarget, 'string', 'the baseline Core 7 executable path is known');

    async function applyPath(target) {
      const response = await authenticatedFetch(server, '/__dsh-wde-spike/apply', {
        method: 'POST',
        headers: { origin: server.url, 'content-type': 'application/json' },
        body: JSON.stringify({ pwshPath: target }),
      }, auth);
      const body = await response.json();
      assert.equal(response.status, 200, JSON.stringify(body));
      assert.equal(body.ok, true);
      return body;
    }

    const appliedDesktop = await applyPath(winps);
    assert.equal(appliedDesktop.editedId, state.entries[0].id);
    state = await waitFor(server, auth, (value) => value.shell?.pwshPath === winps);
    assert.equal(state.entries[0].config.pwshPath, winps, 'official config row stores the new path');
    const desktop = await getJson(server, auth, '/__dsh-wde-spike/shell');
    assert.equal(desktop.ok, true, JSON.stringify(desktop));
    assert.equal(desktop.exitCode, 0, JSON.stringify(desktop));
    assert.match(desktop.stdout, /Desktop\s+5\./, 'the active official executor actually started the changed Windows PowerShell path');

    const appliedCore = await applyPath(coreTarget);
    assert.equal(appliedCore.ok, true);
    state = await waitFor(server, auth, (value) => value.shell?.pwshPath === coreTarget);
    assert.equal(state.entries[0].config.pwshPath, coreTarget);
    const core = await getJson(server, auth, '/__dsh-wde-spike/shell');
    assert.equal(core.ok, true, JSON.stringify(core));
    assert.equal(core.exitCode, 0, JSON.stringify(core));
    assert.match(core.stdout, /Core\s+7\./, 'the active official executor actually started the changed PowerShell 7 path');

    console.log(JSON.stringify({
      dshVersion: runDsh(['--version']).stdout.trim(),
      targetRow: state.entries[0].id,
      configEdit: 'accepted by configEditor.edit()',
      baseline: baseline.stdout,
      switchedTo: winps,
      switchedObserved: desktop.stdout,
      restoredCore: coreTarget,
      restoredObserved: core.stdout,
    }));
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
