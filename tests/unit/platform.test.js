import test from 'node:test';
import assert from 'node:assert/strict';

import { assertSupportedPlatform, UnsupportedPlatformError } from '../../src/platform.js';

test('accepts the supported Windows platform', () => {
  assert.doesNotThrow(() => assertSupportedPlatform('win32'));
});

test('rejects a non-Windows platform before activation effects', () => {
  assert.throws(
    () => assertSupportedPlatform('linux'),
    (error) => error instanceof UnsupportedPlatformError && error.code === 'DSH_WDE_UNSUPPORTED_PLATFORM' && error.platform === 'linux',
  );
});
