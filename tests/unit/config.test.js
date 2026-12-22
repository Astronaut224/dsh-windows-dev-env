import test from 'node:test';
import assert from 'node:assert/strict';

import { ConfigValidationError, defaultConfig, normalizeConfig, updateSettings } from '../../src/config.js';

test('missing configuration uses the three documented defaults', () => {
  const { config, errors } = normalizeConfig(undefined);
  assert.deepEqual(errors, []);
  assert.deepEqual(config, { schemaVersion: 1, features: { pythonUtf8: true, encodingGuard: true, guidance: true } });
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
