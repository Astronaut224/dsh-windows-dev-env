import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  authenticatedFetch,
  authenticate,
  createTestHome,
  createWebProfile,
  installBundleDir,
  installLocalBundle,
  startWebProfile,
} from '../helpers/dsh-host.mjs';

const probeFixture = fileURLToPath(new URL('../fixtures/pwsh-takeover-probe', import.meta.url));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readStatus(server, auth) {
  const response = await authenticatedFetch(server, '/dsh-windows-dev-env/status?refresh=1', {}, auth);
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
}

async function officialState(server, auth) {
  const response = await authenticatedFetch(server, '/__dsh-wde-spike/state', {}, auth);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  return body;
}

async function validate(server, auth, path, extraHeaders = {}) {
  return authenticatedFetch(server, '/dsh-windows-dev-env/powershell/validate', {
    method: 'POST',
    headers: { origin: server.url, 'content-type': 'application/json', ...extraHeaders },
    body: JSON.stringify({ path }),
  }, auth);
}

test('PowerShell page status and validation report the actual executor without changing official config', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    await createWebProfile(temp.home, 'powershell-display');
    await installLocalBundle(temp.home, 'powershell-display');
    await installBundleDir(temp.home, 'powershell-display', probeFixture);
    server = await startWebProfile(temp.home, 'powershell-display');
    const auth = await authenticate(server);

    let status = await readStatus(server, auth);
    let ps = status.powershell;
    assert.equal(ps.available, true);
    assert.ok(ps.actual.path);
    assert.ok(['auto', 'configured'].includes(ps.actual.source));
    assert.equal(ps.actual.validation.valid, true, JSON.stringify(ps.actual.validation));
    assert.equal(ps.actual.validation.status, 'valid-core7');
    assert.equal(ps.actual.validation.edition, 'Core');
    assert.match(ps.actual.validation.version, /^7\./);
    assert.ok(Array.isArray(ps.candidates) && ps.candidates.length > 0);
    assert.ok(ps.candidates.some((candidate) => candidate.toLowerCase() === ps.actual.path.toLowerCase()));
    assert.equal(ps.validationPolicy.timeoutMs, 5000);
    assert.equal(ps.validationPolicy.maxOutputBytes, 65536);
    assert.deepEqual(ps.validationPolicy.fixedArgs, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command']);
    assert.equal(ps.validationPolicy.runsWithCurrentUser, true);
    assert.equal(status.capabilities.powershell.available, true);
    assert.equal(status.capabilities.powershell.validation, true);
    assert.equal(status.capabilities.powershell.takeover, true, 'the supported temp profile offers takeover through the official config editor');
    assert.equal(status.powershell.control.state, 'following');
    assert.equal(status.powershell.control.mode, 'follow');

    let before = await officialState(server, auth);
    const beforeConfig = JSON.stringify(before.entries[0].config);
    const actualPath = ps.actual.path;

    const validResponse = await validate(server, auth, actualPath);
    assert.equal(validResponse.status, 200, await validResponse.clone().text());
    const validBody = await validResponse.json();
    assert.equal(validBody.validation.valid, true, JSON.stringify(validBody));
    assert.equal(validBody.validation.status, 'valid-core7');

    const desktopForwarded = await authenticatedFetch(server, '/dsh-windows-dev-env/powershell/validate', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: actualPath }),
    }, auth);
    assert.equal(desktopForwarded.status, 200, 'DSH Desktop forwards without Origin but with a loopback Host and its session cookie');
    assert.equal((await desktopForwarded.json()).validation.valid, true);
    const missingPath = await authenticatedFetch(server, '/dsh-windows-dev-env/powershell/validate', {
      method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: JSON.stringify({}),
    }, auth);
    assert.equal(missingPath.status, 400);

    const winps = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const desktopResponse = await validate(server, auth, winps);
    assert.equal(desktopResponse.status, 200);
    const desktop = (await desktopResponse.json()).validation;
    assert.equal(desktop.valid, false);
    assert.equal(desktop.status, 'incompatible-version');
    assert.equal(desktop.edition, 'Desktop');
    assert.match(desktop.version, /^5\.1\./);

    const missing = (await (await validate(server, auth, join(temp.home, 'missing-pwsh.exe'))).json()).validation;
    assert.equal(missing.status, 'not-found');
    const wrong = (await (await validate(server, auth, join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'where.exe'))).json()).validation;
    assert.equal(wrong.status, 'not-powershell');

    let after = await officialState(server, auth);
    assert.equal(JSON.stringify(after.entries[0].config), beforeConfig, 'successful and failed validation never writes official config');

    // A non-7 actual executor is reported truthfully by the probe fixture. The
    // plugin itself must not replace it or claim it satisfies takeover criteria.
    const applied = await authenticatedFetch(server, '/__dsh-wde-spike/apply', {
      method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: JSON.stringify({ pwshPath: winps }),
    }, auth);
    assert.equal(applied.status, 200, await applied.clone().text());
    let non7;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      status = await readStatus(server, auth);
      non7 = status.powershell;
      if (non7.actual.path === winps && non7.actual.validation.status === 'incompatible-version') break;
      await wait(150);
    }
    assert.equal(non7.actual.path, winps, 'the actual non-7 path is shown as-is');
    assert.equal(non7.actual.source, 'configured');
    assert.equal(non7.actual.declaredPath, winps);
    assert.equal(non7.actual.validation.edition, 'Desktop');
    assert.match(non7.actual.validation.version, /^5\.1\./);
    assert.equal(non7.actual.validation.valid, false);
    assert.equal(status.capabilities.powershell.takeover, true);
    after = await officialState(server, auth);
    assert.equal(after.entries[0].config.pwshPath, winps, 'observation does not secretly substitute a Core 7 path');
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
