import test from 'node:test';
import assert from 'node:assert/strict';

import { createTestHome, createWebProfile, installLocalBundle, startWebProfile, authenticatedFetch, authenticate, runDsh } from '../helpers/dsh-host.mjs';

test('real DSH loads the bundle, serves host status and keeps GET-only', { timeout: 180_000 }, async () => {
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

    const response = await authenticatedFetch(server, '/dsh-windows-dev-env/status', { headers: { accept: 'application/json' } }, auth);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^application\/json/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.plugin.name, 'dsh-windows-dev-env');
    assert.equal(body.plugin.version, '0.1.0');
    assert.equal(body.platform, 'win32');
    assert.equal(body.platformSupported, true);
    assert.equal(body.dsh.supported, '0.3.0-rc.4');
    assert.equal(body.dsh.actual, '0.3.0-rc.4');
    assert.equal(body.capabilities.settingsSection, true);
    assert.equal(body.capabilities.runtimePolicies, false);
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

test('packaged DSH reads its verified version through the Node runtime', { timeout: 30_000 }, () => {
  const result = runDsh(['--version']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), '0.3.0-rc.4');
});
