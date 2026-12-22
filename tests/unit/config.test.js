import test from 'node:test';
import assert from 'node:assert/strict';

import { ConfigValidationError, defaultConfig, migrateConfig, normalizeConfig, setNodeBackup, setPowerShellIntent, updateSettings } from '../../src/config.js';

test('missing configuration uses the three documented defaults', () => {
  const { config, errors } = normalizeConfig(undefined);
  assert.deepEqual(errors, []);
  assert.deepEqual(config, {
    schemaVersion: 1,
    features: { pythonUtf8: true, encodingGuard: true, guidance: true },
    node: { backupPath: null },
    powershell: { mode: 'follow', ownedPath: null, originalPath: null, originalWasSet: false },
  });
});

test('malformed feature values are reported instead of becoming a new preference', () => {
  const { config, errors } = normalizeConfig({ schemaVersion: 1, features: { pythonUtf8: 'no', encodingGuard: false } });
  assert.equal(errors[0].code, 'INVALID_FEATURE_VALUE');
  assert.equal(errors[0].path, 'features.pythonUtf8');
  assert.equal(config.features.pythonUtf8, true, 'invalid value leaves the documented default visible');
  assert.equal(config.features.encodingGuard, false);
});

test('settings patch validates keys and booleans', () => {
  const current = defaultConfig();
  assert.deepEqual(updateSettings(current, { pythonUtf8: false }).features, {
    pythonUtf8: false, encodingGuard: true, guidance: true,
  });
  assert.throws(() => updateSettings(current, { pythonUtf8: 'false' }), (error) => error instanceof ConfigValidationError && error.code === 'INVALID_SETTING_VALUE');
  assert.throws(() => updateSettings(current, { arbitraryCommand: 'echo hi' }), (error) => error.code === 'UNKNOWN_SETTING');
  assert.throws(() => updateSettings(current, {}), (error) => error.code === 'EMPTY_SETTINGS_PATCH');
});

test('Node backup is configuration intent and accepts only a string path or null', () => {
  const current = defaultConfig();
  assert.equal(updateSettings(current, { pythonUtf8: false }).node.backupPath, null);
  const saved = setNodeBackup(current, 'C:\\tools\\node.exe');
  assert.equal(saved.node.backupPath, 'C:\\tools\\node.exe');
  assert.equal(saved.features.pythonUtf8, true);
  assert.equal(setNodeBackup(saved, null).node.backupPath, null);
  assert.throws(() => setNodeBackup(current, ''), (error) => error.code === 'INVALID_NODE_BACKUP_PATH');
});

test('PowerShell intent records ownership and the original official value separately from runtime facts', () => {
  const base = defaultConfig();
  const specified = setPowerShellIntent(base, {
    mode: 'specified', ownedPath: 'C:\\pwsh-7\\pwsh.exe', originalWasSet: true, originalPath: 'C:\\old\\pwsh.exe',
  });
  assert.deepEqual(specified.powershell, {
    mode: 'specified', ownedPath: 'C:\\pwsh-7\\pwsh.exe', originalWasSet: true, originalPath: 'C:\\old\\pwsh.exe',
  });
  assert.equal(specified.features.pythonUtf8, true);
  const follow = setPowerShellIntent(specified, { mode: 'follow', ownedPath: null, originalPath: null, originalWasSet: false });
  assert.deepEqual(follow.powershell, { mode: 'follow', ownedPath: null, originalPath: null, originalWasSet: false });
  assert.throws(() => setPowerShellIntent(base, { mode: 'specified', ownedPath: null }), (error) => error.code === 'MISSING_POWERSHELL_OWNED_PATH');
  assert.throws(() => setPowerShellIntent(base, { mode: 'follow', originalWasSet: true, originalPath: null }), (error) => error.code === 'MISSING_POWERSHELL_ORIGINAL_PATH');
  assert.ok(normalizeConfig({ powershell: { mode: 'specified', ownedPath: null } }).errors.some((error) => error.code === 'MISSING_POWERSHELL_OWNED_PATH'));
  assert.ok(normalizeConfig({ powershell: { mode: 'guess' } }).errors.some((error) => error.code === 'INVALID_POWERSHELL_MODE'));
});

test('unversioned and v0 configuration migrate while preserving explicit values and defaulting only missing fields', () => {
  const legacy = {
    features: { pythonUtf8: false, guidance: false },
    node: { backupPath: 'C:\\backup\\node.exe' },
    powershell: { mode: 'specified', ownedPath: 'C:\\pwsh-7\\pwsh.exe', originalWasSet: true, originalPath: 'C:\\old\\pwsh.exe' },
  };
  const migrated = migrateConfig(legacy);
  assert.equal(migrated.raw.schemaVersion, 1);
  assert.deepEqual(migrated.migrations, [{ from: 0, to: 1 }]);
  const result = normalizeConfig(legacy);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.migrations, [{ from: 0, to: 1 }]);
  assert.equal(result.config.schemaVersion, 1);
  assert.equal(result.config.features.pythonUtf8, false, 'an explicit off switch is not reset by migration');
  assert.equal(result.config.features.guidance, false);
  assert.equal(result.config.features.encodingGuard, true, 'a missing field takes its documented default');
  assert.equal(result.config.node.backupPath, 'C:\\backup\\node.exe');
  assert.deepEqual(result.config.powershell, {
    mode: 'specified', ownedPath: 'C:\\pwsh-7\\pwsh.exe', originalPath: 'C:\\old\\pwsh.exe', originalWasSet: true,
  });

  const v0 = normalizeConfig({ schemaVersion: 0, features: { encodingGuard: false } });
  assert.deepEqual(v0.errors, []);
  assert.equal(v0.config.schemaVersion, 1);
  assert.equal(v0.config.features.encodingGuard, false);
  assert.equal(v0.config.features.pythonUtf8, true);
  assert.deepEqual(v0.migrations, [{ from: 0, to: 1 }]);

  const future = normalizeConfig({ schemaVersion: 99, features: { pythonUtf8: false } });
  assert.ok(future.errors.some((error) => error.code === 'UNSUPPORTED_CONFIG_VERSION'));
  assert.deepEqual(future.migrations, [], 'an unknown future version is not silently rewritten');
});
