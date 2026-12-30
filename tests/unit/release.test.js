import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

import { PLUGIN_ID, SUPPORTED_DSH_RANGE, VERIFIED_DSH_VERSION } from '../../src/constants.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const readJson = (relative) => JSON.parse(readFileSync(join(root, relative), 'utf8'));
const readText = (relative) => readFileSync(join(root, relative), 'utf8');

test('release package declares complete metadata and its compatible DSH range', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.name, PLUGIN_ID);
  assert.equal(pkg.version, '1.0.5');
  assert.equal(pkg.type, 'module');
  assert.ok(pkg.description.length > 30);
  assert.equal(pkg.license, 'UNLICENSED');
  assert.equal(pkg.repository.url, 'https://github.com/Astronaut224/dsh-windows-dev-env.git');
  assert.equal(pkg.homepage, 'https://github.com/Astronaut224/dsh-windows-dev-env#readme');
  assert.equal(pkg.bugs.url, 'https://github.com/Astronaut224/dsh-windows-dev-env/issues');
  assert.ok(Array.isArray(pkg.keywords) && pkg.keywords.includes('dsh-plugin') && pkg.keywords.includes('windows'));
  assert.deepEqual(pkg.engines, { dsh: SUPPORTED_DSH_RANGE });
  assert.equal(SUPPORTED_DSH_RANGE, '^0.4.0-rc.1');
  assert.equal(VERIFIED_DSH_VERSION, '0.4.0-rc.2');

  assert.deepEqual(pkg.exports['.'], './index.js');
  assert.deepEqual(pkg.exports['./client'], './client.js');
  assert.deepEqual(pkg.exports['./icon'], './icon.svg');
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json');
  assert.ok(pkg.files.includes('src'));
  for (const required of ['index.js', 'client.js', 'cordis.patch.yml', 'locale', 'icon.svg', 'docs', 'README.md', 'CHANGELOG.md']) {
    assert.ok(pkg.files.includes(required), `packed files include ${required}`);
  }
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.equal(pkg.dsh.client.immediately, true);
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings'));
  for (const script of ['test', 'test:integration', 'test:compat', 'test:all', 'check', 'pack:check']) {
    assert.equal(typeof pkg.scripts[script], 'string', `script ${script} exists`);
  }
  for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'README.md', 'CHANGELOG.md', 'docs/COMPATIBILITY.md', 'docs/UPGRADING.md']) {
    assert.equal(existsSync(join(root, file)), true, `release file ${file} exists`);
  }
});

test('localized display metadata explains capabilities, location and limitations', () => {
  const zh = readJson('locale/zh.json').meta;
  const en = readJson('locale/en.json').meta;
  assert.equal(zh.title, 'Windows 开发环境');
  assert.equal(en.title, 'Windows development environment');
  for (const text of [zh.description, en.description]) {
    for (const term of ['Python', 'PowerShell', 'Node', 'nvm']) assert.ok(text.includes(term), `description mentions ${term}`);
    assert.ok(text.length > 120 && text.length < 700);
  }
  assert.match(zh.description, /Windows 开发环境/);
  assert.match(zh.description, /不提供任意提示词编辑/);
  assert.match(zh.description, /保留明确保存的官方 PowerShell 路径/);
  assert.match(en.description, /Windows development environment/);
  assert.match(en.description, /no arbitrary prompt editor/);
  assert.match(en.description, /preserves an explicitly saved official PowerShell path/);
});

test('release notes, compatibility baseline and upgrade checklist are documented and linked', () => {
  const changelog = readText('CHANGELOG.md');
  assert.match(changelog, /## \[1\.0\.5\] - 2026-12-30/);
  assert.match(changelog, /## \[1\.0\.4\] - 2026-12-28/);
  assert.match(changelog, /## \[1\.0\.3\] - 2026-12-28/);
  assert.match(changelog, /## \[1\.0\.2\] - 2026-12-24/);
  assert.match(changelog, /## \[1\.0\.1\] - 2026-12-24/);
  assert.match(changelog, /DSH Desktop/);
  assert.match(changelog, /## \[1\.0\.0\] - 2026-12-22/);
  assert.match(changelog, /DSH `0\.3\.0-rc\.4`/);
  assert.match(changelog, /DSH `0\.3\.0-rc\.5`/);
  assert.match(changelog, /DSH `0\.4\.0-rc\.1`/);
  assert.match(changelog, /DSH `0\.4\.0-rc\.2`/);
  assert.match(changelog, /Known limitations/);
  const compatibility = readText('docs/COMPATIBILITY.md');
  for (const fact of ['^0.4.0-rc.1', '0.4.0-rc.2', 'Windows 11', '7.7.1', 'v24.22.3', 'v22.22.2', 'test:compat', 'release-lifecycle.test.js', 'Capability degradation']) {
    assert.ok(compatibility.includes(fact), `compatibility baseline records ${fact}`);
  }
  const upgrading = readText('docs/UPGRADING.md');
  for (const step of ['Maintainer checklist', 'engines.dsh', 'npm run test:all', 'npm run test:compat', 'Only after every check passes', 'Configuration migration rules']) {
    assert.ok(upgrading.includes(step), `upgrade procedure records ${step}`);
  }
  const readme = readText('README.md');
  for (const link of ['docs/COMPATIBILITY.md', 'docs/UPGRADING.md', 'CHANGELOG.md', 'npm run test:compat', 'npm run pack:check']) {
    assert.ok(readme.includes(link), `README links or documents ${link}`);
  }
  assert.ok(readme.includes('当前版本：`1.0.5`'));
});
