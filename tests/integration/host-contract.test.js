import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  authenticatedFetch,
  authenticate,
  createTestHome,
  createWebProfile,
  installLocalBundle,
  runDsh,
  startWebProfile,
} from '../helpers/dsh-host.mjs';
import { SUPPORTED_DSH_RANGE, VERIFIED_DSH_VERSION } from '../../src/constants.js';

const pluginPackage = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readStatus(server, auth) {
  const response = await authenticatedFetch(server, '/dsh-windows-dev-env/status', {}, auth);
  assert.equal(response.status, 200);
  return response.json();
}

async function waitForStatus(server, auth, predicate, timeout = 8_000) {
  const deadline = Date.now() + timeout;
  let latest;
  while (Date.now() < deadline) {
    latest = await readStatus(server, auth);
    if (predicate(latest)) return latest;
    await wait(100);
  }
  assert.fail(`status condition not reached; latest=${JSON.stringify(latest)}`);
}

async function saveSettings(server, auth, patch, extraHeaders = {}) {
  return authenticatedFetch(server, '/dsh-windows-dev-env/settings', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      origin: server.url,
      ...extraHeaders,
    },
    body: JSON.stringify(patch),
  }, auth);
}

test('real DSH loads the bundle and exposes the authenticated status contract', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    await createWebProfile(temp.home, 'devtest');
    const installed = await installLocalBundle(temp.home, 'devtest');
    assert.match(installed.stdout, /dsh-windows-dev-env/);

    server = await startWebProfile(temp.home, 'devtest');
    assert.match(server.url, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.match(server.entryUrl, /^http:\/\/127\.0\.0\.1:\d+\/\?token=/);
    const auth = await authenticate(server);
    assert.ok(auth.cookie.startsWith('dsh-auth-'));

    const anonymous = await fetch(`${server.url}/dsh-windows-dev-env/status`);
    assert.equal(anonymous.status, 401, 'DSH own authentication fence must remain in front of plugin routes');

    const body = await readStatus(server, auth);
    assert.equal(body.ok, true);
    assert.equal(body.plugin.name, 'dsh-windows-dev-env');
    assert.equal(body.plugin.version, pluginPackage.version);
    assert.equal(body.platform, 'win32');
    assert.equal(body.platformSupported, true);
    assert.equal(body.dsh.supported, SUPPORTED_DSH_RANGE);
    assert.equal(body.dsh.verified, VERIFIED_DSH_VERSION);
    const runtimeVersion = runDsh(['--version']);
    assert.equal(runtimeVersion.status, 0, runtimeVersion.stderr);
    assert.equal(body.dsh.actual, runtimeVersion.stdout.trim());
    assert.equal(body.dsh.actualIsVerified, runtimeVersion.stdout.trim() === VERIFIED_DSH_VERSION);
    assert.equal(body.capabilities.settingsSection, true);
    assert.equal(body.capabilities.configEditor, true);
    assert.equal(body.capabilities.policies.pythonUtf8, true);
    assert.deepEqual(body.config.features, { pythonUtf8: true, encodingGuard: true, guidance: true });
    assert.deepEqual(body.config.errors, []);
    assert.equal(body.effective.pythonUtf8.requested, true);
    assert.equal(body.effective.pythonUtf8.effective.state, 'effective');
    assert.equal(body.effective.pythonUtf8.effective.source, 'plugin');
    assert.equal(body.effective.pythonUtf8.environment.value, '1');
    assert.equal(body.effective.pythonUtf8.environment.source, 'plugin');
    assert.equal(body.environment.PYTHONUTF8, '1');
    assert.ok(!Number.isNaN(Date.parse(body.observedAt)));

    const rejected = await authenticatedFetch(server, '/dsh-windows-dev-env/status', { method: 'POST' }, auth);
    assert.equal(rejected.status, 405);
    assert.equal(rejected.headers.get('allow'), 'GET');

    const html = await authenticatedFetch(server, '/', {}, auth).then((result) => result.text());
    assert.ok(html.includes('dsh-windows-dev-env'), 'web boot payload should include the installed client bundle');
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});

test('settings are authenticated, trusted-origin, persisted through DSH, and change new-process environment', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    await createWebProfile(temp.home, 'settings-test');
    await installLocalBundle(temp.home, 'settings-test');
    server = await startWebProfile(temp.home, 'settings-test');
    const auth = await authenticate(server);

    const statusForValidation = await readStatus(server, auth);
    const validateBody = JSON.stringify({ path: statusForValidation.powershell.actual.path });
    // DSH Desktop serves the UI from dsh-app://app; its forwarder strips Origin,
    // Host and Fetch-Metadata before calling the local Host with its auth cookie.
    const desktopForwarded = await authenticatedFetch(server, '/dsh-windows-dev-env/powershell/validate', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: validateBody,
    }, auth);
    assert.equal(desktopForwarded.status, 200, await desktopForwarded.clone().text());
    const trusted = await desktopForwarded.json();
    assert.equal(trusted.ok, true);
    assert.equal(trusted.validation.status, 'valid-core7');

    const crossSite = await authenticatedFetch(server, '/dsh-windows-dev-env/powershell/validate', {
      method: 'POST', headers: { 'content-type': 'application/json', origin: server.url, 'sec-fetch-site': 'cross-site' }, body: validateBody,
    }, auth);
    assert.equal(crossSite.status, 403);

    const wrongOrigin = await saveSettings(server, auth, { pythonUtf8: false }, { origin: 'http://127.0.0.1:1' });
    assert.equal(wrongOrigin.status, 403);

    const wrongType = await authenticatedFetch(server, '/dsh-windows-dev-env/settings', {
      method: 'POST',
      headers: { origin: server.url, 'content-type': 'text/plain' },
      body: JSON.stringify({ pythonUtf8: false }),
    }, auth);
    assert.equal(wrongType.status, 415);

    const invalid = await saveSettings(server, auth, { arbitraryCommand: 'echo no' });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).error.code, 'UNKNOWN_SETTING');

    const notBoolean = await saveSettings(server, auth, { pythonUtf8: 'no' });
    assert.equal(notBoolean.status, 400);
    assert.equal((await notBoolean.json()).error.code, 'INVALID_SETTING_VALUE');

    // A toggle still has to reach the Host through DSH's config editor, reload
    // the plugin, and be visible as an actually changed environment fact.
    const disabledResponse = await saveSettings(server, auth, { pythonUtf8: false });
    assert.equal(disabledResponse.status, 200, await disabledResponse.clone().text());
    const disabledSaved = await disabledResponse.json();
    assert.equal(disabledSaved.ok, true);
    assert.equal(disabledSaved.saved.features.pythonUtf8, false);

    let state = await waitForStatus(server, auth, (value) => value.config.features.pythonUtf8 === false);
    assert.equal(state.effective.pythonUtf8.requested, false);
    assert.equal(state.effective.pythonUtf8.effective.state, 'off');
    assert.equal(state.environment.PYTHONUTF8, null);
    assert.equal(state.effective.pythonUtf8.environment.source, 'unset');

    const enabledResponse = await saveSettings(server, auth, { pythonUtf8: true });
    assert.equal(enabledResponse.status, 200, await enabledResponse.clone().text());
    state = await waitForStatus(server, auth, (value) => value.config.features.pythonUtf8 === true && value.environment.PYTHONUTF8 === '1');
    assert.equal(state.effective.pythonUtf8.effective.state, 'effective');
    assert.equal(state.effective.pythonUtf8.environment.source, 'plugin');

    await server.close();
    server = await startWebProfile(temp.home, 'settings-test');
    const auth2 = await authenticate(server);
    state = await readStatus(server, auth2);
    assert.equal(state.config.features.pythonUtf8, true, 'saved setting survives a host restart');
    assert.equal(state.environment.PYTHONUTF8, '1');
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});

test('explicit external Python settings win and conflicts are reported without mutation', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    await createWebProfile(temp.home, 'override-test');
    await installLocalBundle(temp.home, 'override-test');
    server = await startWebProfile(temp.home, 'override-test', { extraEnv: { PYTHONUTF8: '0', PYTHONIOENCODING: 'gbk' } });
    const auth = await authenticate(server);
    const state = await readStatus(server, auth);
    assert.equal(state.environment.PYTHONUTF8, '0');
    assert.equal(state.effective.pythonUtf8.requested, true);
    assert.equal(state.effective.pythonUtf8.effective.state, 'overridden');
    assert.equal(state.effective.pythonUtf8.environment.source, 'external');
    assert.deepEqual(state.effective.pythonUtf8.warnings, [{ code: 'PYTHONIOENCODING_SET', value: 'gbk' }]);
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});

test('packaged DSH reports a semantic version inside the declared 0.4 range', { timeout: 30_000 }, () => {
  const result = runDsh(['--version']);
  assert.equal(result.status, 0, result.stderr);
  const version = result.stdout.trim();
  assert.match(version, /^0\.4\.\d+(-[0-9A-Za-z.-]+)?$/, `running DSH reports a 0.4.x semantic version: ${version}`);
});
