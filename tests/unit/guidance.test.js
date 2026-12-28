import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GUIDANCE_TEXT,
  compactNodeFacts,
  createNodeSummaryProjector,
} from '../../src/guidance.js';

function snapshot(overrides = {}) {
  return {
    observedAt: '2026-01-01T00:00:00.000Z',
    manager: { kind: 'nvm-windows', root: 'C:\\nvm', rootExists: true, linkPath: 'C:\\nvm\\nodejs' },
    link: { path: 'C:\\nvm\\nodejs', state: 'valid', target: 'C:\\nvm\\v22.22.2' },
    current: {
      path: 'C:\\nvm\\nodejs\\node.exe', realPath: 'C:\\nvm\\v22.22.2\\node.exe',
      version: 'v22.22.2', viaNvmLink: true,
    },
    installedVersions: [{ name: 'v22.22.2', path: 'C:\\nvm\\v22.22.2' }, { name: 'v20.20.0', path: 'C:\\nvm\\v20.20.0' }],
    commands: {
      node: { current: 'C:\\nvm\\nodejs\\node.exe', candidates: ['C:\\nvm\\nodejs\\node.exe'] },
      npm: { current: 'C:\\nvm\\nodejs\\npm.ps1', candidates: ['C:\\nvm\\nodejs\\npm.ps1', 'C:\\nvm\\nodejs\\npm.cmd', 'C:\\other\\npm.cmd'] },
      npx: { current: 'C:\\nvm\\nodejs\\npx.cmd', candidates: ['C:\\nvm\\nodejs\\npx.cmd'] },
    },
    backup: { configuredPath: 'C:\\node-backup\\node.exe', status: 'valid', version: 'v22.22.2' },
    ...overrides,
  };
}

test('guidance contains only the four judgment rules, not environment values or automatic policy facts', () => {
  for (const phrase of ['修改文件优先', '遇到乱码先停下确认编码', '命令失败先查原因', '以实际运行环境和工具行为为准']) {
    assert.ok(GUIDANCE_TEXT.includes(phrase));
  }
  assert.ok(!GUIDANCE_TEXT.includes('PYTHONUTF8'));
  assert.ok(!GUIDANCE_TEXT.includes('v22'));
  assert.ok(!GUIDANCE_TEXT.includes('C:\\'));
});

test('compact Node summary carries resolution chain, versions, shadowing and backup separately', () => {
  const facts = compactNodeFacts(snapshot());
  assert.equal('observedAt' in facts, false, 'timestamps must not be part of the fact signature');
  const projector = createNodeSummaryProjector({ state: {} });
  const text = projector.project(snapshot());
  assert.ok(text.includes('观测时间：2026-01-01T00:00:00.000Z'));
  assert.match(text, /管理方式：nvm-windows/);
  assert.ok(text.includes('C:\\nvm\\nodejs → C:\\nvm\\v22.22.2'));
  assert.ok(text.includes('C:\\nvm\\nodejs\\node.exe → C:\\nvm\\v22.22.2\\node.exe'));
  assert.ok(text.includes('经 nvm 软链'));
  assert.ok(text.includes('v22.22.2'));
  assert.ok(text.includes('v20.20.0'));
  assert.ok(text.includes('npm：当前 C:\\nvm\\nodejs\\npm.ps1；其他候选目录（按优先级）：C:\\other'));
  assert.ok(!text.includes('C:\\nvm\\nodejs\\npm.cmd'), 'same-directory extension variants are not expanded');
  assert.ok(text.includes('npx：当前 C:\\nvm\\nodejs\\npx.cmd'));
  assert.ok(!text.includes('其他候选目录（按优先级）：C:\\nvm\\nodejs\\npx.cmd'));
  assert.ok(text.includes('备用 Node（用户指定，非当前解析）：C:\\node-backup\\node.exe（已验证 v22.22.2）'));
  assert.ok(text.includes('以实时结果为准'));
});

test('unchanged facts keep identical text and timestamp; changed facts get the new observation time', () => {
  const state = {};
  const projector = createNodeSummaryProjector({ state });
  const first = projector.project(snapshot({ observedAt: '2026-01-01T00:00:00.000Z' }));
  const second = projector.project(snapshot({ observedAt: '2026-01-01T00:05:00.000Z' }));
  assert.equal(second, first, 'a new observation of unchanged facts does not churn the prompt');
  const changed = projector.project(snapshot({
    observedAt: '2026-01-01T00:10:00.000Z',
    link: { path: 'C:\\nvm\\nodejs', state: 'dangling', target: 'C:\\nvm\\v22.22.2' },
    current: null,
  }));
  assert.notEqual(changed, first);
  assert.ok(changed.includes('观测时间：2026-01-01T00:10:00.000Z'));
  assert.ok(changed.includes('当前 node：PATH 中无法解析到 node'));
  assert.ok(changed.includes('悬空，目标不存在'));
  assert.ok(changed.includes('v20.20.0'), 'still lists existing version directories');
  assert.ok(changed.includes('备用 Node（用户指定，可执行候选，不会自动替代当前解析）'));
});

test('a single npm or npx candidate is not expanded as a shadow', () => {
  const projector = createNodeSummaryProjector({ state: {} });
  const text = projector.project(snapshot({
    commands: {
      node: { current: 'C:\\nvm\\nodejs\\node.exe', candidates: ['C:\\nvm\\nodejs\\node.exe'] },
      npm: { current: 'C:\\nvm\\nodejs\\npm.cmd', candidates: ['C:\\nvm\\nodejs\\npm.cmd'] },
      npx: { current: 'C:\\nvm\\nodejs\\npx.cmd', candidates: ['C:\\nvm\\nodejs\\npx.cmd'] },
    },
  }));
  assert.ok(text.includes('npm：当前 C:\\nvm\\nodejs\\npm.cmd\n'));
  assert.ok(text.includes('npx：当前 C:\\nvm\\nodejs\\npx.cmd\n'));
  assert.ok(!text.includes('其他候选目录'));
});

test('realistic nvm environment keeps the injected Node summary within budget', () => {
  const versions = ['v24.15.0', 'v22.22.2', 'v20.20.0', 'v16.16.0', 'v14.21.3', 'v12.22.12'];
  const commands = { node: { current: 'C:\\Users\\someone\\AppData\\Roaming\\nvm\\nodejs\\node.exe', candidates: ['C:\\Users\\someone\\AppData\\Roaming\\nvm\\nodejs\\node.exe'] } };
  for (const name of ['npm', 'npx']) {
    commands[name] = {
      current: `C:\\Users\\someone\\AppData\\Roaming\\nvm\\nodejs\\${name}.ps1`,
      candidates: [
        `C:\\Users\\someone\\AppData\\Roaming\\nvm\\nodejs\\${name}.ps1`,
        `C:\\Users\\someone\\AppData\\Roaming\\nvm\\nodejs\\${name}.cmd`,
        `C:\\Users\\someone\\AppData\\Roaming\\nvm\\nodejs\\${name}`,
        `D:\\Program Files (x86)\\nodejs\\node_global\\${name}.ps1`,
        `D:\\Program Files (x86)\\nodejs\\node_global\\${name}.cmd`,
        `D:\\Program Files (x86)\\nodejs\\node_global\\${name}`,
      ],
    };
  }
  const projector = createNodeSummaryProjector({ state: {} });
  const text = projector.project(snapshot({
    installedVersions: versions.map((name) => ({ name, path: `C:\\Users\\someone\\AppData\\Roaming\\nvm\\${name}` })),
    commands,
  }));
  assert.ok(text.includes('其他候选目录（按优先级）：D:\\Program Files (x86)\\nodejs\\node_global'));
  assert.ok(!text.includes('nodejs\\npm.cmd'));
  assert.ok(text.length <= 750, `Node summary should stay compact, was ${text.length} characters`);
});
