import test from 'node:test';
import assert from 'node:assert/strict';
import { linkSync, mkdirSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  authenticatedFetch,
  authenticate,
  createTestHome,
  createWebProfile,
  installBundleDir,
  installLocalBundle,
  startWebProfile,
} from '../helpers/dsh-host.mjs';
import { GUIDANCE_SECTION_NAME, GUIDANCE_TEXT, NODE_SUMMARY_SECTION_NAME } from '../../src/guidance.js';

const fixtureDir = fileURLToPath(new URL('../fixtures/tool-hooks-probe', import.meta.url));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createNvmFixture(home) {
  const base = join(home, 'nvm-fixture');
  const root = join(base, 'nvm');
  const version = `v${process.versions.node}`;
  const versionDir = join(root, version);
  const linkPath = join(root, 'nodejs');
  const legacy = join(base, 'legacy');
  mkdirSync(versionDir, { recursive: true });
  mkdirSync(legacy, { recursive: true });
  linkSync(process.execPath, join(versionDir, 'node.exe'));
  symlinkSync(versionDir, linkPath, 'junction');
  for (const file of ['npm.ps1', 'npm.cmd', 'npm', 'npx.ps1', 'npx.cmd']) writeFileSync(join(versionDir, file), 'fixture\n');
  for (const file of ['npm.cmd', 'npx.cmd']) writeFileSync(join(legacy, file), 'fixture\n');
  const systemRoot = process.env.SystemRoot ?? 'C:\\Windows';
  const env = {
    NVM_HOME: root,
    NVM_SYMLINK: linkPath,
    PATH: [linkPath, legacy, join(systemRoot, 'System32'), systemRoot].join(delimiter),
  };
  return { root, version, versionDir, linkPath, legacy, env };
}

async function sections(server, auth) {
  const response = await authenticatedFetch(server, '/__dsh-wde-hooks/prompt', {}, auth);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.ok, true, JSON.stringify(body));
  return body.sections;
}

async function waitForPrompt(server, auth, predicate, timeout = 8000) {
  const deadline = Date.now() + timeout;
  let latest;
  while (Date.now() < deadline) {
    latest = await sections(server, auth);
    if (predicate(latest)) return latest;
    await wait(150);
  }
  assert.fail(`prompt condition not reached: ${JSON.stringify(latest?.map((section) => ({ name: section.name, text: section.text?.slice(0, 120) })))}`);
}

test('real DSH prompt includes concise guidance and stable dynamic Node summary, updates on facts, and removes both when disabled', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  const nvm = createNvmFixture(temp.home);
  let server;
  try {
    await createWebProfile(temp.home, 'guidance-test');
    await installLocalBundle(temp.home, 'guidance-test');
    await installBundleDir(temp.home, 'guidance-test', fixtureDir);
    server = await startWebProfile(temp.home, 'guidance-test', { extraEnv: nvm.env });
    const auth = await authenticate(server);

    let current = await waitForPrompt(server, auth, (list) => list.some((section) => section.name === NODE_SUMMARY_SECTION_NAME && section.text.includes('观测时间')));
    let guidance = current.find((section) => section.name === GUIDANCE_SECTION_NAME);
    let nodeSummary = current.find((section) => section.name === NODE_SUMMARY_SECTION_NAME);
    assert.ok(guidance, 'guidance section is registered');
    assert.equal(guidance.text, GUIDANCE_TEXT);
    assert.ok(nodeSummary.text.includes('管理方式：nvm-windows'));
    assert.ok(nodeSummary.text.includes(join(nvm.linkPath, 'node.exe')));
    assert.ok(nodeSummary.text.includes(nvm.version));
    assert.ok(nodeSummary.text.includes('经 nvm 软链'));
    assert.ok(nodeSummary.text.includes('其他候选目录（按优先级）：'), 'multiple npm/npx installation directories are expanded with priority');
    assert.ok(nodeSummary.text.includes(nvm.legacy), 'the competing installation directory is visible');
    assert.ok(!nodeSummary.text.includes('PYTHONUTF8'), 'automatic policy facts are not duplicated');
    const firstNodeText = nodeSummary.text;

    // A second agent start triggers a fresh Node observation of unchanged facts.
    // The summary text, including its observation timestamp, stays identical.
    current = await waitForPrompt(server, auth, (list) => list.some((section) => section.name === NODE_SUMMARY_SECTION_NAME));
    nodeSummary = current.find((section) => section.name === NODE_SUMMARY_SECTION_NAME);
    assert.equal(nodeSummary.text, firstNodeText, 'unchanged facts do not churn or duplicate the Node summary');

    // Break the link target while keeping a real version directory with node.exe.
    const moved = `${nvm.versionDir}-moved`;
    renameSync(nvm.versionDir, moved);
    current = await waitForPrompt(server, auth, (list) => list.some((section) => section.name === NODE_SUMMARY_SECTION_NAME && section.text.includes('PATH 中无法解析到 node')));
    nodeSummary = current.find((section) => section.name === NODE_SUMMARY_SECTION_NAME);
    assert.ok(nodeSummary.text.includes('悬空，目标不存在'));
    assert.ok(nodeSummary.text.includes(`${nvm.version}-moved`), 'existing version directories are still listed while the command is unresolved');
    assert.notEqual(nodeSummary.text, firstNodeText, 'changed facts produce a new summary with a new observation time');
    assert.ok(nodeSummary.text.includes('观测时间：'));
    assert.ok(!nodeSummary.text.includes('观测时间：' + firstNodeText.split('观测时间：')[1].split(']')[0]));

    const disable = await authenticatedFetch(server, '/dsh-windows-dev-env/settings', {
      method: 'POST', headers: { origin: server.url, 'content-type': 'application/json' }, body: JSON.stringify({ guidance: false }),
    }, auth);
    assert.equal(disable.status, 200, await disable.clone().text());
    const deadline = Date.now() + 10_000;
    let disabled = false;
    while (Date.now() < deadline) {
      const status = await authenticatedFetch(server, '/dsh-windows-dev-env/status', {}, auth).then((response) => response.json());
      if (status.config.features.guidance === false) { disabled = true; break; }
      await wait(100);
    }
    assert.equal(disabled, true);
    current = await waitForPrompt(server, auth, (list) => !list.some((section) => section.name === GUIDANCE_SECTION_NAME || section.name === NODE_SUMMARY_SECTION_NAME));
    assert.ok(!current.some((section) => section.name === GUIDANCE_SECTION_NAME || section.name === NODE_SUMMARY_SECTION_NAME));
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
