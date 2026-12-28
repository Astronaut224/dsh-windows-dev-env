import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';

import {
  classifyPowerShellOutput,
  createPowerShellProbe,
  discoverPowerShellCandidates,
  evaluatePowerShellControl,
  observePowerShellExecutor,
  probePowerShellExecutable,
} from '../../src/powershell-probe.js';

test('probe output classification requires the explicit marker and accepts only PowerShell 7.x Core', () => {
  assert.deepEqual(classifyPowerShellOutput('DSH_WDE_PSPROBE|Core|7.7.1|7\r\n'), {
    valid: true, status: 'valid-core7', edition: 'Core', version: '7.7.1', major: 7,
  });
  const desktop = classifyPowerShellOutput('DSH_WDE_PSPROBE|Desktop|5.1.26100.10248|5\r\n');
  assert.equal(desktop.valid, false);
  assert.equal(desktop.status, 'incompatible-version');
  assert.equal(desktop.edition, 'Desktop');
  assert.match(desktop.version, /^5\.1\./);
  assert.equal(classifyPowerShellOutput('Windows PowerShell 5.1').status, 'not-powershell');
  assert.equal(classifyPowerShellOutput('DSH_WDE_PSPROBE|Core|garbage|7').status, 'output-invalid');
  assert.equal(classifyPowerShellOutput('DSH_WDE_PSPROBE|Core|7.7.1|6').status, 'output-invalid');
  assert.equal(classifyPowerShellOutput('DSH_WDE_PSPROBE|Core|7.7.1|7\nDSH_WDE_PSPROBE|Core|7.7.1|7').status, 'output-invalid');
});

test('real executable probe distinguishes PowerShell 7 Core, Windows PowerShell 5.1, missing, directory, wrong program and timeout', { skip: process.platform !== 'win32' }, async (t) => {
  const found = spawnSync('where.exe', ['pwsh'], { encoding: 'utf8', windowsHide: true });
  const pwsh = String(found.stdout ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)[0];
  if (found.status !== 0 || !pwsh) { t.skip('pwsh is not discoverable on PATH'); return; }
  const core = await probePowerShellExecutable(pwsh);
  assert.equal(core.valid, true, JSON.stringify(core));
  assert.equal(core.status, 'valid-core7');
  assert.equal(core.edition, 'Core');
  assert.match(core.version, /^7\./);

  const winps = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const desktop = await probePowerShellExecutable(winps);
  assert.equal(desktop.valid, false);
  assert.equal(desktop.status, 'incompatible-version');
  assert.equal(desktop.edition, 'Desktop');
  assert.match(desktop.version, /^5\.1\./);

  const missing = await probePowerShellExecutable(join(process.env.TEMP ?? 'C:\\Windows\\Temp', 'dsh-wde-missing-pwsh.exe'));
  assert.equal(missing.status, 'not-found');
  const directory = await probePowerShellExecutable(dirname(pwsh));
  assert.equal(directory.status, 'not-a-file');
  const wrong = await probePowerShellExecutable(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'where.exe'));
  assert.equal(wrong.status, 'not-powershell');
  const timeout = await probePowerShellExecutable(pwsh, { timeoutMs: 1 });
  assert.equal(timeout.status, 'timeout');
  const outputLimit = await probePowerShellExecutable(pwsh, { maxOutputBytes: 16 });
  assert.equal(outputLimit.status, 'output-invalid');
});

test('executor observation reports the actual path, configured source, candidates and never substitutes a non-7 path', { skip: process.platform !== 'win32' }, async (t) => {
  const found = spawnSync('where.exe', ['pwsh'], { encoding: 'utf8', windowsHide: true });
  const pwsh = String(found.stdout ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)[0];
  if (found.status !== 0 || !pwsh) { t.skip('pwsh is not discoverable on PATH'); return; }
  const auto = await observePowerShellExecutor({
    shell: { name: 'pwsh-sandbox', pwshPath: pwsh, config: { pwshPath: { get: () => undefined } } },
  });
  assert.equal(auto.available, true);
  assert.equal(auto.actual.path, pwsh);
  assert.equal(auto.actual.source, 'auto');
  assert.equal(auto.actual.declaredPath, null);
  assert.equal(auto.actual.validation.status, 'valid-core7');
  assert.ok(auto.candidates.some((candidate) => candidate.toLowerCase() === pwsh.toLowerCase()));
  assert.equal(new Set(auto.candidates.map((candidate) => candidate.toLowerCase())).size, auto.candidates.length);

  const configured = await observePowerShellExecutor({
    shell: { name: 'pwsh-sandbox', pwshPath: pwsh, config: { pwshPath: { get: () => pwsh } } },
  });
  assert.equal(configured.actual.source, 'configured');
  assert.equal(configured.actual.declaredPath, pwsh);

  const winps = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const non7 = await observePowerShellExecutor({
    shell: { name: 'pwsh-sandbox', pwshPath: winps, config: { pwshPath: { get: () => winps } } },
  });
  assert.equal(non7.available, true);
  assert.equal(non7.actual.path, winps, 'an actual non-7 path is reported as-is and never replaced');
  assert.equal(non7.actual.validation.status, 'incompatible-version');
  assert.equal(non7.actual.validation.edition, 'Desktop');

  const missing = await observePowerShellExecutor({ shell: null });
  assert.equal(missing.available, false);
  assert.equal(missing.reason, 'executor-unavailable');
  const candidates = await discoverPowerShellCandidates({ actualPath: pwsh });
  assert.ok(candidates.includes(pwsh));
});

test('control evaluation separates following, effective, pending, invalid, external modification and unavailable', () => {
  const path = 'C:\\pwsh-7\\pwsh.exe';
  const observation = {
    available: true,
    executor: { supported: true },
    actual: {
      path,
      declaredPath: path,
      validation: { valid: true, status: 'valid-core7', edition: 'Core', version: '7.7.1' },
    },
  };
  const follow = { mode: 'follow', ownedPath: null, originalPath: null, originalWasSet: false };
  const specified = { mode: 'specified', ownedPath: path, originalPath: 'C:\\old\\pwsh.exe', originalWasSet: true };
  assert.equal(evaluatePowerShellControl({ observation, intent: follow, canWrite: true }).state, 'following');
  const effective = evaluatePowerShellControl({ observation, intent: specified, canWrite: true });
  assert.equal(effective.state, 'effective');
  assert.equal(effective.supported, true);
  assert.equal(effective.canFollow, true);
  assert.equal(evaluatePowerShellControl({ observation, intent: specified, canWrite: false }).state, 'unavailable');
  assert.equal(evaluatePowerShellControl({ observation, intent: specified, canWrite: false }).reason, 'config-editor-unavailable');
  assert.equal(evaluatePowerShellControl({
    observation: { ...observation, actual: { ...observation.actual, declaredPath: 'C:\\other\\pwsh.exe' } },
    intent: specified, canWrite: true,
  }).state, 'external-modified');
  assert.equal(evaluatePowerShellControl({
    observation: { ...observation, actual: { ...observation.actual, validation: { valid: false, status: 'not-found' } } },
    intent: specified, canWrite: true,
  }).state, 'invalid');
  assert.equal(evaluatePowerShellControl({
    observation: { ...observation, actual: { ...observation.actual, path: 'C:\\old\\pwsh.exe' } },
    intent: specified, canWrite: true,
  }).state, 'pending');
  assert.equal(evaluatePowerShellControl({ observation: { available: false, reason: 'executor-unavailable' }, intent: specified, canWrite: true }).state, 'unavailable');
});

test('PowerShell observations reuse cached validation until refresh or executable identity changes', async () => {
  let time = 0;
  let validationCalls = 0;
  const probe = createPowerShellProbe({
    env: {},
    ttlMs: 0,
    now: () => time,
    validate: async (path) => {
      validationCalls += 1;
      return { valid: true, status: 'valid-core7', path, version: '7.7.1', edition: 'Core', major: 7 };
    },
    observe: async ({ shell, validate }) => ({
      available: true,
      observedAt: new Date(time).toISOString(),
      actual: { path: shell.pwshPath, validation: await validate(shell.pwshPath) },
    }),
  });
  const shell = { pwshPath: process.execPath };
  const first = await probe.get({ shell });
  assert.equal(first.actual.validation.status, 'valid-core7');
  await probe.get({ shell });
  assert.equal(validationCalls, 1, 'the second observation reuses the executable validation result');
  time = 1000;
  await probe.get({ shell, refresh: true });
  assert.equal(validationCalls, 2, 'explicit refresh bypasses the validation cache');
});

test('PowerShell probe does not cache transient validation failures', async () => {
  let validationCalls = 0;
  const probe = createPowerShellProbe({
    env: {},
    ttlMs: 0,
    now: () => 0,
    validate: async (path) => {
      validationCalls += 1;
      return { valid: false, status: 'timeout', path };
    },
    observe: async ({ shell, validate }) => ({
      available: true,
      observedAt: new Date(0).toISOString(),
      actual: { path: shell.pwshPath, validation: await validate(shell.pwshPath) },
    }),
  });
  const shell = { pwshPath: process.execPath };
  await probe.get({ shell });
  await probe.get({ shell });
  assert.equal(validationCalls, 2);
});
