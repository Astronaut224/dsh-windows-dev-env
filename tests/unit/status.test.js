import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { buildHostStatus, readDshVersion } from '../../src/status.js';
import { SUPPORTED_DSH_RANGE, VERIFIED_DSH_VERSION } from '../../src/constants.js';

const packageJson = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

test('host status reports the plugin, supported DSH and honest capabilities', () => {
  const now = new Date('2026-12-22T04:00:00.000Z');
  const status = buildHostStatus({ env: {}, now: () => now, platform: 'win32' });
  assert.equal(status.ok, true);
  assert.equal(status.plugin.name, 'dsh-windows-dev-env');
  assert.equal(status.plugin.version, packageJson.version);
  assert.equal(status.platform, 'win32');
  assert.equal(status.dsh.supported, SUPPORTED_DSH_RANGE);
  assert.equal(status.dsh.supported, '^0.4.0-rc.1');
  assert.equal(status.dsh.verified, VERIFIED_DSH_VERSION);
  assert.equal(status.dsh.verified, '0.4.0-rc.2');
  assert.equal(status.dsh.actual, null);
  assert.equal(status.dsh.actualIsVerified, null);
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

test('status distinguishes the verified DSH version from an unverified in-range version', () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-wde-version-'));
  try {
    writeFileSync(join(root, 'package.json'), JSON.stringify({ version: VERIFIED_DSH_VERSION }));
    const verified = buildHostStatus({ env: { DSH_INSTALL_DIR: root }, platform: 'win32' });
    assert.equal(verified.dsh.actual, VERIFIED_DSH_VERSION);
    assert.equal(verified.dsh.actualIsVerified, true);

    writeFileSync(join(root, 'package.json'), JSON.stringify({ version: '0.4.1' }));
    const unverified = buildHostStatus({ env: { DSH_INSTALL_DIR: root }, platform: 'win32' });
    assert.equal(unverified.dsh.actual, '0.4.1');
    assert.equal(unverified.dsh.actualIsVerified, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('package is an installable, range-gated DSH bundle', () => {
  assert.equal(packageJson.name, 'dsh-windows-dev-env');
  assert.equal(packageJson.engines.dsh, SUPPORTED_DSH_RANGE);
  assert.equal(packageJson.engines.dsh, '^0.4.0-rc.1');
  assert.equal(packageJson.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(packageJson.dsh.client.platform, 'web');
  for (const key of ['.', './client', './locale/*.json', './icon', './package.json']) {
    assert.ok(packageJson.exports[key], `missing export ${key}`);
  }
});
