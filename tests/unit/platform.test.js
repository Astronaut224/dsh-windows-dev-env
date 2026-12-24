import test from 'node:test';
import assert from 'node:assert/strict';

import { assertSupportedPlatform, assertSupportedDsh, UnsupportedPlatformError } from '../../src/platform.js';

test('accepts the supported Windows platform', () => {
  assert.doesNotThrow(() => assertSupportedPlatform('win32'));
});

test('rejects a non-Windows platform before activation effects', () => {
  assert.throws(
    () => assertSupportedPlatform('linux'),
    (error) => error instanceof UnsupportedPlatformError && error.code === 'DSH_WDE_UNSUPPORTED_PLATFORM' && error.platform === 'linux',
  );
});

test('accepts only the verified DSH version', () => {
  assert.doesNotThrow(() => assertSupportedDsh('0.3.0-rc.5'));
  assert.throws(
    () => assertSupportedDsh('0.3.0-rc.4'),
    (error) => error.code === 'DSH_WDE_UNSUPPORTED_DSH' && /0\.3\.0-rc\.4/.test(error.message),
  );
});
