import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildHostStatus, readDshVersion } from '../../src/status.js';

const packageJson = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

test('host status reports the plugin, supported DSH and honest capabilities', () => {
  const now = new Date('2026-12-22T04:00:00.000Z');
  const status = buildHostStatus({ env: {}, now: () => now, platform: 'win32' });
  assert.equal(status.ok, true);
  assert.equal(status.plugin.name, 'dsh-windows-dev-env');
  assert.equal(status.plugin.version, packageJson.version);
  assert.equal(status.platform, 'win32');
  assert.equal(status.dsh.supported, '0.3.0-rc.4');
  assert.equal(status.dsh.actual, null);
  assert.equal(status.capabilities.settingsSection, true);
  assert.equal(status.capabilities.runtimePolicies, false);
  assert.equal(status.observedAt, now.toISOString());
});

test('running DSH version is read from the launcher install directory', () => {
  const version = readDshVersion({ DSH_INSTALL_DIR: 'Z:\\dsh-package' });
  assert.equal(version, null);
  const current = readDshVersion({ DSH_INSTALL_DIR: new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  assert.equal(current, packageJson.version);
});

test('package is an installable, version-gated DSH bundle', () => {
  assert.equal(packageJson.name, 'dsh-windows-dev-env');
  assert.equal(packageJson.engines.dsh, '0.3.0-rc.4');
  assert.equal(packageJson.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(packageJson.dsh.client.platform, 'web');
  for (const key of ['.', './client', './locale/*.json', './icon', './package.json']) {
    assert.ok(packageJson.exports[key], `missing export ${key}`);
  }
});
