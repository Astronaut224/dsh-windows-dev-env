import test from 'node:test';
import assert from 'node:assert/strict';
import {
  linkSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

import {
  createNodeProbe,
  mightChangeNodeEnvironment,
  probeNodeEnvironment,
  findCommandCandidates,
} from '../../src/node-probe.js';
import { validateNodeExecutable } from '../../src/executable.js';

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'dsh-wde-node-'));
  const nvmRoot = join(root, 'nvm');
  const version = `v${process.versions.node}`;
  const versionDir = join(nvmRoot, version);
  const linkPath = join(nvmRoot, 'nodejs');
  mkdirSync(versionDir, { recursive: true });
  // Hard link uses the real installed node binary without running anything
  // against the user's nvm profile or modifying their PATH.
  linkSync(process.execPath, join(versionDir, 'node.exe'));
  symlinkSync(versionDir, linkPath, 'junction');
  for (const file of ['npm.ps1', 'npm.cmd', 'npm', 'npx.ps1', 'npx.cmd']) writeFileSync(join(versionDir, file), 'fixture\n');
  const legacy = join(root, 'legacy');
  mkdirSync(legacy, { recursive: true });
  for (const file of ['npm.cmd', 'npx.cmd']) writeFileSync(join(legacy, file), 'fixture\n');
  const env = {
    PATH: [linkPath, legacy].join(delimiter),
    PATHEXT: '.COM;.EXE;.BAT;.CMD',
    NVM_HOME: nvmRoot,
    NVM_SYMLINK: linkPath,
  };
  return { root, nvmRoot, version, versionDir, linkPath, legacy, env };
}

test('node probe reads nvm symlink, real version directories and PATH precedence', { skip: process.platform !== 'win32' }, async () => {
  const f = fixture();
  try {
    assert.deepEqual(
      findCommandCandidates('npm', f.env).map((path) => path.toLowerCase()),
      [join(f.linkPath, 'npm.ps1'), join(f.linkPath, 'npm.cmd'), join(f.linkPath, 'npm'), join(f.legacy, 'npm.cmd')].map((p) => p.toLowerCase()),
    );
    const result = await probeNodeEnvironment({ env: f.env });
    assert.equal(result.manager.kind, 'nvm-windows');
    assert.equal(result.manager.rootExists, true);
    assert.equal(result.link.state, 'valid');
    assert.equal(result.link.target.toLowerCase(), f.versionDir.toLowerCase());
    assert.equal(result.current.path, join(f.linkPath, 'node.exe'));
    assert.equal(result.current.version, f.version);
    assert.equal(result.current.viaNvmLink, true);
    assert.equal(result.current.realPath.toLowerCase(), realpathSync.native(join(f.versionDir, 'node.exe')).toLowerCase());
    assert.deepEqual(result.installedVersions.map((entry) => entry.name), [f.version]);
    assert.equal(result.commands.npm.current, join(f.linkPath, 'npm.ps1'));
    assert.equal(result.commands.npx.current, join(f.linkPath, 'npx.ps1'));
    assert.equal(result.commands.npm.candidates.length, 4);
    assert.equal(result.backup.status, 'not-configured');
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('dangling nvm link is reported as unresolved while a validated backup stays separate', { skip: process.platform !== 'win32' }, async () => {
  const f = fixture();
  try {
    const moved = join(f.root, 'moved');
    renameSync(f.versionDir, moved);
    const backupExe = join(moved, 'node.exe');
    let result = await probeNodeEnvironment({ env: f.env });
    assert.equal(result.link.state, 'dangling');
    assert.equal(result.current, null);
    assert.equal(result.commands.node.candidates.length, 0);
    assert.deepEqual(result.installedVersions, []);

    result = await probeNodeEnvironment({ env: f.env, backupPath: backupExe });
    assert.equal(result.backup.status, 'valid');
    assert.equal(result.backup.version, f.version);
    assert.equal(result.backup.configuredPath, backupExe);
    assert.equal(result.current, null, 'a saved backup must never masquerade as the actual current resolution');

    result = await probeNodeEnvironment({ env: f.env, backupPath: join(f.root, 'missing.exe') });
    assert.equal(result.backup.status, 'invalid');
    assert.equal(result.backup.error.code, 'not-found');
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('missing nvm variables and unrecognized links do not get guessed as nvm', { skip: process.platform !== 'win32' }, async () => {
  const f = fixture();
  try {
    const withoutNvm = { ...f.env };
    delete withoutNvm.NVM_HOME;
    delete withoutNvm.NVM_SYMLINK;
    const result = await probeNodeEnvironment({ env: withoutNvm });
    assert.equal(result.manager.kind, null);
    assert.equal(result.link, null);
    assert.deepEqual(result.installedVersions, []);
    assert.equal(result.current.viaNvmLink, false);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('manual Node validation checks a real executable and distinguishes invalid paths', { skip: process.platform !== 'win32' }, async () => {
  const f = fixture();
  try {
    const valid = await validateNodeExecutable(process.execPath);
    assert.equal(valid.ok, true);
    assert.equal(valid.version, `v${process.versions.node}`);
    const missing = await validateNodeExecutable(join(f.root, 'missing.exe'));
    assert.equal(missing.ok, false);
    assert.equal(missing.code, 'not-found');
    const directory = await validateNodeExecutable(f.versionDir);
    assert.equal(directory.ok, false);
    assert.equal(directory.code, 'not-a-file');
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('node observations are cached for the TTL and explicit refresh bypasses it', async () => {
  let time = 0;
  let calls = 0;
  const probe = createNodeProbe({
    env: {},
    now: () => time,
    probe: async () => {
      calls += 1;
      return { observedAt: new Date(time).toISOString() };
    },
  });
  await probe.get();
  time = 29_000;
  await probe.get();
  assert.equal(calls, 1);
  time = 31_000;
  await probe.get();
  assert.equal(calls, 2);
  await probe.get({ refresh: true });
  assert.equal(calls, 3);
});

test('environment-changing PowerShell commands are recognized conservatively', () => {
  for (const command of [
    'nvm use 22',
    'npm install -g pnpm',
    '$env:PATH = "$env:PATH;C:\\tools"',
    'set PATH=...',
    'SetEnvironmentVariable("PATH", "...")',
    'corepack enable',
    'winget install OpenJS.NodeJS.LTS',
  ]) {
    assert.equal(mightChangeNodeEnvironment(command), true, command);
  }
  for (const command of ['Get-ChildItem', 'node --version', 'Write-Output hi', 'git status']) {
    assert.equal(mightChangeNodeEnvironment(command), false, command);
  }
  assert.equal(mightChangeNodeEnvironment(undefined), true, 'missing command text stays conservative');
});

test('node observations reuse cached version validation until explicit refresh', async () => {
  let time = 0;
  let validationCalls = 0;
  const probe = createNodeProbe({
    env: {},
    ttlMs: 0,
    now: () => time,
    validateNode: async (path) => {
      validationCalls += 1;
      return { ok: true, path, version: `v${process.versions.node}` };
    },
    probe: async ({ validateNode }) => ({
      observedAt: new Date(time).toISOString(),
      validated: await validateNode(process.execPath),
    }),
  });
  const first = await probe.get();
  assert.equal(first.validated.ok, true);
  await probe.get();
  assert.equal(validationCalls, 1, 'the second observation reuses the cached Node version');
  await probe.get({ refresh: true });
  assert.equal(validationCalls, 2, 'explicit refresh bypasses the Node version cache');
});
