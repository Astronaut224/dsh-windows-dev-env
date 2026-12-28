import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  createExecutableValidationCache,
  executableIdentity,
} from '../../src/executable.js';

test('executable identity changes when a file changes and is absent for non-files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-wde-identity-'));
  try {
    const file = join(dir, 'tool.exe');
    writeFileSync(file, 'one');
    const first = executableIdentity(file);
    assert.match(first, /^file:/);
    writeFileSync(file, 'two-longer');
    const second = executableIdentity(file);
    assert.match(second, /^file:/);
    assert.notEqual(first, second);
    assert.equal(executableIdentity(join(dir, 'missing.exe')), null);
    assert.equal(executableIdentity(dir), null);
    assert.equal(executableIdentity(''), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('executable identity uses link metadata and target when stat is denied for App Execution Aliases', () => {
  const stat = () => {
    const error = new Error('access denied');
    error.code = 'EACCES';
    throw error;
  };
  const lstat = () => ({ isSymbolicLink: () => true, size: 85, mtimeMs: 1234 });
  const realpath = () => { throw new Error('realpath should not be needed'); };
  const first = executableIdentity('C:\\Users\\someone\\WindowsApps\\pwsh.exe', {
    stat,
    lstat,
    readlink: () => 'C:\\Program Files\\WindowsApps\\PowerShell_7.7.1.0_x64__abc\\pwsh.exe',
    realpath,
  });
  assert.match(first, /^link:/);
  assert.match(first, /powershell_7\.7\.1\.0_x64__abc/);
  const changed = executableIdentity('C:\\Users\\someone\\WindowsApps\\pwsh.exe', {
    stat,
    lstat,
    readlink: () => 'C:\\Program Files\\WindowsApps\\PowerShell_7.7.2.0_x64__abc\\pwsh.exe',
    realpath,
  });
  assert.notEqual(first, changed);
});

test('executable validation cache reuses results until ttl, refresh, or identity change', async () => {
  let time = 1000;
  let calls = 0;
  const cache = createExecutableValidationCache({
    validate: async (path) => ({ ok: true, path, call: ++calls }),
    ttlMs: 1000,
    now: () => time,
    identify: (path) => path,
  });
  const first = await cache.get('a');
  assert.equal(first.call, 1);
  const second = await cache.get('a');
  assert.equal(second.call, 1);
  assert.equal(calls, 1);
  time += 999;
  await cache.get('a');
  assert.equal(calls, 1);
  time += 2;
  await cache.get('a');
  assert.equal(calls, 2);
  await cache.get('a', { refresh: true });
  assert.equal(calls, 3);
  await cache.get('b');
  assert.equal(calls, 4);
});

test('executable validation cache retries non-cacheable results', async () => {
  let calls = 0;
  const cache = createExecutableValidationCache({
    validate: async () => ({ ok: false, call: ++calls }),
    ttlMs: 1000,
    now: () => 0,
    identify: () => 'x',
    shouldCache: (result) => result.ok,
  });
  await cache.get('x');
  await cache.get('x');
  assert.equal(calls, 2);
});

test('concurrent cache misses for the same identity share one validation', async () => {
  let resolveValidation;
  let calls = 0;
  const cache = createExecutableValidationCache({
    validate: () => {
      calls += 1;
      return new Promise((resolve) => { resolveValidation = resolve; });
    },
    ttlMs: 1000,
    now: () => 0,
    identify: () => 'x',
  });
  const first = cache.get('x');
  const second = cache.get('x');
  assert.equal(calls, 1);
  resolveValidation({ ok: true });
  assert.deepEqual(await first, await second);
  assert.equal((await cache.get('x')).ok, true);
  assert.equal(calls, 1);
});
