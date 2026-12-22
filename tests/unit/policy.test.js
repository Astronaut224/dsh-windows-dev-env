import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

import { createRuntime } from '../../src/policy.js';

const enabled = { pythonUtf8: true, encodingGuard: true, guidance: true };
const disabled = { ...enabled, pythonUtf8: false };

test('enabled policy sets only an unset value and restores it after all leases end', () => {
  const env = {};
  const first = createRuntime(enabled, { env });
  assert.equal(env.PYTHONUTF8, '1');
  assert.equal(first.snapshot().features.pythonUtf8.effective.state, 'effective');
  assert.equal(first.snapshot().features.pythonUtf8.environment.source, 'plugin');

  const second = createRuntime(enabled, { env });
  first.dispose();
  assert.equal(env.PYTHONUTF8, '1', 'a replacement instance keeps the shared value alive');
  second.dispose();
  assert.equal(Object.hasOwn(env, 'PYTHONUTF8'), false);
});

test('explicit external values are never overwritten or removed', () => {
  for (const value of ['0', '1']) {
    const env = { PYTHONUTF8: value };
    const runtime = createRuntime(enabled, { env });
    assert.equal(env.PYTHONUTF8, value);
    const status = runtime.snapshot().features.pythonUtf8;
    assert.equal(status.environment.source, 'external');
    assert.equal(status.effective.state, value === '1' ? 'effective' : 'overridden');
    runtime.dispose();
    assert.equal(env.PYTHONUTF8, value);
  }
});

test('disabled policy does not set or remove a value', () => {
  const env = {};
  const runtime = createRuntime(disabled, { env });
  assert.equal(Object.hasOwn(env, 'PYTHONUTF8'), false);
  assert.equal(runtime.snapshot().features.pythonUtf8.effective.state, 'off');
  runtime.dispose();
  assert.equal(Object.hasOwn(env, 'PYTHONUTF8'), false);
});

test('a value replaced by another writer is left alone when the lease ends', () => {
  const env = {};
  const runtime = createRuntime(enabled, { env });
  env.PYTHONUTF8 = '0';
  runtime.dispose();
  assert.equal(env.PYTHONUTF8, '0');
});

test('conflicting output encoding is reported but never changed', () => {
  const env = { PYTHONIOENCODING: 'gbk' };
  const runtime = createRuntime(enabled, { env });
  const status = runtime.snapshot().features.pythonUtf8;
  assert.deepEqual(status.warnings, [{ code: 'PYTHONIOENCODING_SET', value: 'gbk' }]);
  assert.equal(env.PYTHONIOENCODING, 'gbk');
  runtime.dispose();
});

test('a Python child actually uses UTF-8 while the policy is active', (t) => {
  const probe = spawnSync('python', ['--version'], { encoding: 'utf8' });
  if (probe.error) {
    t.skip('python is not available on PATH');
    return;
  }
  const env = { ...process.env };
  delete env.PYTHONIOENCODING;
  delete env.PYTHONLEGACYWINDOWSSTDIO;
  delete env.PYTHONUTF8;
  const code = 'import sys; print(sys.stdout.encoding)';

  const baseline = spawnSync('python', ['-c', code], { env, encoding: 'utf8' });
  assert.equal(baseline.status, 0, baseline.stderr);
  assert.notEqual(baseline.stdout.trim().toLowerCase(), 'utf-8', 'baseline should expose the Windows default');

  const runtime = createRuntime(enabled, { env });
  try {
    const effective = spawnSync('python', ['-c', code], { env, encoding: 'utf8' });
    assert.equal(effective.status, 0, effective.stderr);
    assert.equal(effective.stdout.trim().toLowerCase(), 'utf-8');
  } finally {
    runtime.dispose();
  }
  assert.notEqual(spawnSync('python', ['-c', code], { env, encoding: 'utf8' }).stdout.trim().toLowerCase(), 'utf-8');
});
