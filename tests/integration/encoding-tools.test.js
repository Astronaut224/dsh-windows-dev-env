import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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

const fixtureDir = fileURLToPath(new URL('../fixtures/tool-hooks-probe', import.meta.url));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function textOf(result) {
  return (result?.content ?? []).filter((block) => block?.type === 'text').map((block) => block.text).join('\n');
}

async function readStatus(server, auth) {
  const response = await authenticatedFetch(server, '/dsh-windows-dev-env/status', {}, auth);
  assert.equal(response.status, 200);
  return response.json();
}

async function waitForConfig(server, auth, predicate) {
  const deadline = Date.now() + 10_000;
  let latest;
  while (Date.now() < deadline) {
    latest = await readStatus(server, auth);
    if (predicate(latest.config)) return latest;
    await wait(100);
  }
  assert.fail(`config condition not reached: ${JSON.stringify(latest?.config)}`);
}

test('real DSH read and pwsh calls are guarded before decoding or annotated after without changing outcomes', { timeout: 180_000 }, async () => {
  const temp = await createTestHome();
  let server;
  try {
    const workspaces = join(temp.home, 'hook-workspace');
    mkdirSync(workspaces, { recursive: true });
    const goodFile = join(workspaces, 'good.txt');
    const badFile = join(workspaces, 'gbk.txt');
    const replacementFile = join(workspaces, 'replacement.txt');
    const secondBadFile = join(workspaces, 'second-bad.txt');
    const convertedFile = join(workspaces, 'converted.txt');
    writeFileSync(goodFile, '正常中文 UTF-8 内容\n', 'utf8');
    const originalBadBytes = Buffer.from([0xD6, 0xD0, 0xCE, 0xC4, 0x0A]);
    writeFileSync(badFile, originalBadBytes);
    writeFileSync(replacementFile, '合法 UTF-8 但含替换字符 \uFFFD\n', 'utf8');
    writeFileSync(secondBadFile, Buffer.concat([Buffer.from(`${'a'.repeat(70_000)}\n`), Buffer.from([0xD6, 0xD0, 0xCE, 0xC4, 0x0A])]));
    writeFileSync(convertedFile, '手动按正确编码转码后的中文 UTF-8\n', 'utf8');

    await createWebProfile(temp.home, 'encoding-test');
    await installLocalBundle(temp.home, 'encoding-test');
    await installBundleDir(temp.home, 'encoding-test', fixtureDir);
    server = await startWebProfile(temp.home, 'encoding-test');
    const auth = await authenticate(server);

    async function invoke(name, args) {
      const response = await authenticatedFetch(server, '/__dsh-wde-hooks/run', {
        method: 'POST',
        headers: { origin: server.url, 'content-type': 'application/json' },
        body: JSON.stringify({ name, args }),
      }, auth);
      const body = await response.json();
      assert.equal(response.status, 200, JSON.stringify(body));
      assert.equal(body.ok, true, JSON.stringify(body));
      return body.result;
    }

    const good = await invoke('read', { file_path: goodFile });
    assert.equal(good.isError, false, JSON.stringify(good));
    assert.match(textOf(good), /正常中文 UTF-8 内容/);
    assert.ok(!JSON.stringify(good).includes('dsh-windows-dev-env 编码警告'), 'valid UTF-8 has no warning');

    const denied = await invoke('read', { file_path: badFile });
    assert.equal(denied.isError, true, JSON.stringify(denied));
    assert.ok(JSON.stringify(denied).includes('dsh-windows-dev-env 编码保护'), JSON.stringify(denied));
    assert.ok(!textOf(denied).includes('中文'), 'the undecodable original text is not returned');
    assert.ok(!JSON.stringify(denied).includes('dsh-windows-dev-env 编码警告'), 'a denied read is not reported as a successful garbled result');
    assert.deepEqual(readFileSync(badFile), originalBadBytes, 'a refused read leaves the original bytes untouched');

    const partialGood = await invoke('read', { file_path: secondBadFile, offset: 1, limit: 1 });
    assert.ok(!JSON.stringify(partialGood).includes('dsh-windows-dev-env 编码保护'), 'the plugin guard does not deny when only an unselected line is invalid');
    assert.match(partialGood.error?.message ?? '', /invalid UTF-8 text/, 'DSH itself may still apply its own whole-file decoder policy');
    const partialDenied = await invoke('read', { file_path: secondBadFile, offset: 2, limit: 1 });
    assert.equal(partialDenied.isError, true, 'a selected line spanning stream chunks is checked');
    assert.ok(JSON.stringify(partialDenied).includes('dsh-windows-dev-env 编码保护'));

    const converted = await invoke('read', { file_path: convertedFile });
    assert.equal(converted.isError, false, JSON.stringify(converted));
    assert.match(textOf(converted), /手动按正确编码转码后的中文 UTF-8/);

    const replacement = await invoke('read', { file_path: replacementFile });
    assert.equal(replacement.isError, false, JSON.stringify(replacement));
    assert.ok(textOf(replacement).includes('\uFFFD'), 'original content stays intact');
    assert.equal((textOf(replacement).match(/dsh-windows-dev-env 编码警告/g) ?? []).length, 1, 'exactly one advisory is appended');
    assert.ok(textOf(replacement).includes('不要猜测、引用或据此下结论'));

    const plain = await invoke('pwsh', { description: 'Emit plain probe output', command: "Write-Output 'plain probe output'" });
    assert.equal(plain.isError, false, JSON.stringify(plain));
    assert.ok(!JSON.stringify(plain).includes('dsh-windows-dev-env 编码警告'));

    const garbled = await invoke('pwsh', { description: 'Emit replacement character probe', command: 'Write-Output ([char]0xFFFD)' });
    assert.equal(garbled.isError, false, JSON.stringify(garbled));
    assert.ok(JSON.stringify(garbled).includes('dsh-windows-dev-env 编码警告'), JSON.stringify(garbled));
    assert.ok(textOf(garbled).includes('\uFFFD'), 'the original pwsh output is preserved alongside the warning');

    const disabled = await authenticatedFetch(server, '/dsh-windows-dev-env/settings', {
      method: 'POST',
      headers: { origin: server.url, 'content-type': 'application/json' },
      body: JSON.stringify({ encodingGuard: false }),
    }, auth);
    assert.equal(disabled.status, 200, await disabled.clone().text());
    await waitForConfig(server, auth, (config) => config.features.encodingGuard === false);

    const badDisabled = await invoke('read', { file_path: badFile });
    assert.ok(!JSON.stringify(badDisabled).includes('dsh-windows-dev-env 编码保护'), 'disabled guard does not deny');
    const garbledDisabled = await invoke('pwsh', { description: 'Emit replacement output with guard off', command: 'Write-Output ([char]0xFFFD)' });
    assert.equal(garbledDisabled.isError, false, JSON.stringify(garbledDisabled));
    assert.ok(!JSON.stringify(garbledDisabled).includes('dsh-windows-dev-env 编码警告'), 'disabled guard does not warn');
  } catch (error) {
    if (server) error.message += `\nDSH stdout:\n${server.stdout}\nDSH stderr:\n${server.stderr}`;
    throw error;
  } finally {
    await server?.close();
    await temp.cleanup();
  }
});
