import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  authenticatedFetch,
  authenticate,
  createTestHome,
  createWebProfile,
  installBundleDir,
  repoRoot,
  runDsh,
  startWebProfile,
} from '../helpers/dsh-host.mjs';
import { GUIDANCE_SECTION_NAME, NODE_SUMMARY_SECTION_NAME } from '../../src/guidance.js';
import { PLUGIN_ID } from '../../src/constants.js';

const toolsFixture = fileURLToPath(new URL('../fixtures/tool-hooks-probe', import.meta.url));
const powershellFixture = fileURLToPath(new URL('../fixtures/pwsh-takeover-probe', import.meta.url));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pluginVersion = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')).version;

function textOf(result) {
  return (result?.content ?? []).map((part) => typeof part === 'string' ? part : part?.text ?? '').join('\n');
}

function packRelease(home) {
  const destination = join(home, 'release-package');
  mkdirSync(destination, { recursive: true });
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npm, ['pack', '--json', '--ignore-scripts', '--pack-destination', destination], {
    cwd: repoRoot,
    env: { ...process.env, npm_config_proxy: '', npm_config_https_proxy: '' },
    encoding: 'utf8',
    timeout: 90_000,
    windowsHide: true,
    shell: process.platform === 'win32',
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `npm pack failed:\n${result.stdout}\n${result.stderr}`);
  const packed = JSON.parse(result.stdout)[0];
  const files = packed.files.map((file) => file.path);
  for (const required of ['package.json', 'index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'locale/en.json', 'locale/zh.json', 'README.md', 'CHANGELOG.md', 'docs/COMPATIBILITY.md', 'docs/UPGRADING.md', 'src/config.js', 'src/guidance.js', 'src/powershell-probe.js']) {
    assert.ok(files.includes(required), `packed release contains ${required}`);
  }
  assert.ok(!files.some((file) => file.startsWith('tests/')), 'test-only probes are not shipped');
  assert.equal(packed.version, pluginVersion);
  return join(destination, packed.filename);
}

test(`packed ${pluginVersion} release installs, all features work together, uninstall cleans runtime effects and re-install rebuilds them while keeping the saved PowerShell path`, { timeout: 300_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    const tarball = packRelease(temp.home);
    const profile = 'release-lifecycle';
    const workdir = join(temp.home, 'workspace');
    mkdirSync(workdir, { recursive: true });
    const goodFile = join(workdir, 'good.txt');
    const badFile = join(workdir, 'gbk.txt');
    writeFileSync(goodFile, '发布回归：有效 UTF-8 文本\n', 'utf8');
    writeFileSync(badFile, Buffer.from([0xD6, 0xD0, 0xCE, 0xC4, 0x0A]));

    await createWebProfile(temp.home, profile);
    let installed = runDsh(['plugin', '--profile', profile, 'add', tarball], { home: temp.home });
    assert.equal(installed.status, 0, `tarball install failed:\n${installed.stdout}\n${installed.stderr}`);
    await installBundleDir(temp.home, profile, powershellFixture);
    await installBundleDir(temp.home, profile, toolsFixture);

    async function start() {
      server = await startWebProfile(temp.home, profile);
      const auth = await authenticate(server);
      return auth;
    }
    let auth = await start();

    async function fetchJson(path, init = {}) {
      const response = await authenticatedFetch(server, path, init, auth);
      const body = await response.json();
      assert.equal(response.status, 200, JSON.stringify(body));
      return body;
    }
    async function getStatus(refresh = false) {
      return fetchJson(`/dsh-windows-dev-env/status${refresh ? '?refresh=1' : ''}`);
    }
    async function invoke(name, args) {
      const response = await authenticatedFetch(server, '/__dsh-wde-hooks/run', {
        method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: JSON.stringify({ name, args }),
      }, auth);
      const body = await response.json();
      assert.equal(response.status, 200, JSON.stringify(body));
      assert.equal(body.ok, true, JSON.stringify(body));
      return body.result;
    }
    async function promptSections() {
      const bod = await fetchJson('/__dsh-wde-hooks/prompt');
      return bod.sections;
    }
    async function officialState() {
      return fetchJson('/__dsh-wde-spike/state');
    }
    async function waitForControl(predicate, refresh = false, timeout = 12_000) {
      const deadline = Date.now() + timeout;
      let latest;
      while (Date.now() < deadline) {
        latest = await getStatus(refresh);
        if (predicate(latest)) return latest;
        await wait(120);
      }
      assert.fail(`control condition not reached: ${JSON.stringify(latest?.powershell?.control)}`);
    }

    let status = await getStatus(true);
    assert.equal(status.plugin.version, pluginVersion);
    assert.equal(status.config.features.pythonUtf8, true);
    assert.equal(status.config.features.encodingGuard, true);
    assert.equal(status.config.features.guidance, true);
    assert.equal(status.powershell.control.supported, true);
    assert.equal(status.powershell.control.mode, 'follow');
    const corePath = status.powershell.actual.path;

    const applied = await authenticatedFetch(server, '/dsh-windows-dev-env/powershell/apply', {
      method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: JSON.stringify({ path: corePath }),
    }, auth);
    assert.equal(applied.status, 200, await applied.clone().text());
    status = await waitForControl((value) => value.powershell.control.mode === 'specified' && value.powershell.control.state === 'effective');
    assert.equal(status.powershell.control.ownedPath, corePath);
    const official = await officialState();
    assert.equal(official.entries[0].config?.pwshPath, corePath);

    // All default-on features must coexist in the same real host and tool calls.
    const utf8 = await invoke('pwsh', { description: 'Observe Python UTF-8 policy in a child shell', command: "Write-Output ('PYTHONUTF8=[' + $env:PYTHONUTF8 + ']')" });
    assert.equal(utf8.isError, false, JSON.stringify(utf8));
    assert.match(textOf(utf8), /PYTHONUTF8=\[1\]/);
    const good = await invoke('read', { file_path: goodFile });
    assert.equal(good.isError, false, JSON.stringify(good));
    assert.match(textOf(good), /发布回归：有效 UTF-8 文本/);
    const denied = await invoke('read', { file_path: badFile });
    assert.equal(denied.isError, true, JSON.stringify(denied));
    assert.ok(JSON.stringify(denied).includes('dsh-windows-dev-env 编码保护'));
    assert.ok(!textOf(denied).includes('发布回归'), 'denied bytes are not returned as decoded text');
    const garbled = await invoke('pwsh', { description: 'Emit replacement character', command: 'Write-Output ([char]0xFFFD)' });
    assert.equal(garbled.isError, false, JSON.stringify(garbled));
    assert.ok(JSON.stringify(garbled).includes('dsh-windows-dev-env 编码警告'));
    let sections = await promptSections();
    assert.ok(sections.some((section) => section.name === GUIDANCE_SECTION_NAME));
    const nodeSummary = sections.find((section) => section.name === NODE_SUMMARY_SECTION_NAME);
    assert.ok(nodeSummary?.text.includes('dsh-windows-dev-env Node 环境摘要'));
    const shellProbe = await fetchJson('/__dsh-wde-spike/shell');
    assert.match(shellProbe.stdout, /Core 7\./, 'official executor runs the saved PowerShell path alongside all other policies');

    // Uninstall while stopped. DSH's plugin command manages the package; no profile files are edited by this test.
    await server.close();
    server = undefined;
    let removed = runDsh(['plugin', '--profile', profile, 'remove', PLUGIN_ID], { home: temp.home });
    assert.equal(removed.status, 0, `uninstall failed:\n${removed.stdout}\n${removed.stderr}`);
    auth = await start();

    const utf8Off = await invoke('pwsh', { description: 'Observe unset Python UTF-8 policy after uninstall', command: "Write-Output ('PYTHONUTF8=[' + $env:PYTHONUTF8 + ']')" });
    assert.equal(utf8Off.isError, false, JSON.stringify(utf8Off));
    assert.match(textOf(utf8Off), /PYTHONUTF8=\[\]/);
    const deniedOff = await invoke('read', { file_path: badFile });
    assert.ok(!JSON.stringify(deniedOff).includes('dsh-windows-dev-env 编码保护'), 'uninstall removes the read preflight hook');
    const garbledOff = await invoke('pwsh', { description: 'Emit replacement character after uninstall', command: 'Write-Output ([char]0xFFFD)' });
    assert.equal(garbledOff.isError, false, JSON.stringify(garbledOff));
    assert.ok(!JSON.stringify(garbledOff).includes('dsh-windows-dev-env 编码警告'), 'uninstall removes the result warning hook');
    sections = await promptSections();
    assert.ok(!sections.some((section) => section.name === GUIDANCE_SECTION_NAME || section.name === NODE_SUMMARY_SECTION_NAME), 'uninstall removes guidance and Node summary sections');
    const officialAfterRemove = await officialState();
    assert.equal(officialAfterRemove.entries[0].config?.pwshPath, corePath, 'uninstall does not undo an explicitly saved official PowerShell path');
    assert.match((await fetchJson('/__dsh-wde-spike/shell')).stdout, /Core 7\./, 'the saved official path still applies without the plugin');

    // Reinstall the same packed release: lifecycle rebuilds runtime effects and observes the saved path again.
    installed = runDsh(['plugin', '--profile', profile, 'add', tarball], { home: temp.home });
    assert.equal(installed.status, 0, `reinstall failed:\n${installed.stdout}\n${installed.stderr}`);
    await server.close();
    server = undefined;
    auth = await start();
    status = await getStatus(true);
    assert.equal(status.plugin.version, pluginVersion);
    assert.equal(status.powershell.actual.path, corePath);
    assert.ok(['effective', 'following'].includes(status.powershell.control.state), JSON.stringify(status.powershell.control));
    if (status.powershell.control.mode === 'specified') assert.equal(status.powershell.control.state, 'effective');
    const utf8On = await invoke('pwsh', { description: 'Observe Python UTF-8 policy after reinstall', command: "Write-Output ('PYTHONUTF8=[' + $env:PYTHONUTF8 + ']')" });
    assert.match(textOf(utf8On), /PYTHONUTF8=\[1\]/, 're-enable restores the Python policy');
    const deniedOn = await invoke('read', { file_path: badFile });
    assert.ok(JSON.stringify(deniedOn).includes('dsh-windows-dev-env 编码保护'), 're-enable restores the read guard');
    sections = await promptSections();
    assert.ok(sections.some((section) => section.name === GUIDANCE_SECTION_NAME), 're-enable restores guidance');
    assert.ok(sections.some((section) => section.name === NODE_SUMMARY_SECTION_NAME), 're-enable restores the Node summary');
    assert.equal((await officialState()).entries[0].config?.pwshPath, corePath, 'the saved official PowerShell path survives uninstall and re-enable');
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
