import { dirname } from 'node:path';

export const GUIDANCE_SECTION_NAME = 'dsh-windows-dev-env:guidance';
export const NODE_SUMMARY_SECTION_NAME = 'dsh-windows-dev-env:node-summary';

export const GUIDANCE_TEXT = [
  '## Windows 开发环境：需要你判断的规则（dsh-windows-dev-env）',
  '- 修改文件优先用 read/write/edit/apply_patch 等文件工具；PowerShell 主要用来运行命令。',
  '- 遇到乱码先停下确认编码，不要猜测、引用或据此下结论；指定正确编码后重读。',
  '- 命令失败先查原因，不要未经确认就扩大删除、覆盖或其他排查范围。',
  '- 以实际运行环境和工具行为为准，不套用 Linux 或 macOS 的习惯。',
].join('\n');

const linkLabels = {
  valid: '有效',
  dangling: '悬空，目标不存在',
  missing: '缺失',
  'not-a-link': '不是软链',
  'not-a-directory': '目标不是目录',
  unknown: '无法判断',
};

/** Only facts shown to the model belong in this signature. Timestamps do not. */
export function compactNodeFacts(snapshot) {
  const current = snapshot.current;
  const link = snapshot.link;
  const commands = {};
  for (const name of ['npm', 'npx']) {
    const entry = snapshot.commands?.[name];
    const candidates = entry?.candidates ?? [];
    const currentPath = entry?.current ?? null;
    const currentDir = typeof currentPath === 'string' ? dirname(currentPath).toLowerCase() : null;
    const shadowed = [];
    const seen = new Set();
    if (currentPath) {
      for (const candidate of candidates) {
        if (typeof candidate !== 'string' || candidate === currentPath) continue;
        const directory = dirname(candidate);
        const key = directory.toLowerCase();
        if (key === currentDir || seen.has(key)) continue;
        seen.add(key);
        shadowed.push(directory);
      }
    }
    commands[name] = {
      current: currentPath,
      // Extension variants in the current directory are the same installation.
      // Only another directory in PATH order is a genuine shadowing fact.
      shadowed,
    };
  }
  return {
    manager: snapshot.manager?.kind ?? null,
    managerRoot: snapshot.manager?.root ?? null,
    managerRootExists: Boolean(snapshot.manager?.rootExists),
    link: link ? { state: link.state ?? 'unknown', path: link.path ?? null, target: link.target ?? null } : null,
    current: current ? {
      path: current.path ?? null,
      realPath: current.realPath ?? null,
      version: current.version ?? null,
      viaNvmLink: Boolean(current.viaNvmLink),
      error: current.error?.code ?? null,
    } : null,
    installedVersions: (snapshot.installedVersions ?? []).map((entry) => entry.name),
    commands,
    backup: snapshot.backup?.configuredPath ? {
      path: snapshot.backup.configuredPath,
      status: snapshot.backup.status,
      version: snapshot.backup.version ?? null,
      error: snapshot.backup.error?.code ?? null,
    } : null,
  };
}

export function formatNodeSummary(facts, observedAt) {
  const lines = [`[dsh-windows-dev-env Node 环境摘要 | 观测时间：${observedAt}]`];
  const manager = facts.manager === 'nvm-windows'
    ? `nvm-windows${facts.managerRoot ? `（根目录：${facts.managerRoot}${facts.managerRootExists ? '' : '，根目录不存在'}）` : ''}`
    : '未识别为 nvm-windows（仅报告可观察到的事实）';
  lines.push(`管理方式：${manager}`);
  if (facts.link) {
    const state = linkLabels[facts.link.state] ?? facts.link.state;
    lines.push(`nvm 软链：${facts.link.path}${facts.link.target ? ` → ${facts.link.target}` : ''}（${state}）`);
  }
  if (facts.current) {
    const current = facts.current;
    const chain = current.realPath && current.realPath !== current.path
      ? `${current.path} → ${current.realPath}`
      : current.path;
    const version = current.version ?? `无法读取（${current.error ?? '未知错误'}）`;
    lines.push(`当前 node：${chain}（实际版本：${version}${current.viaNvmLink ? '；经 nvm 软链' : ''}）`);
  } else {
    lines.push('当前 node：PATH 中无法解析到 node');
  }
  lines.push(`可用版本目录（含 node.exe）：${facts.installedVersions.length > 0 ? facts.installedVersions.join(', ') : '无'}`);
  for (const name of ['npm', 'npx']) {
    const command = facts.commands[name];
    if (!command.current) {
      lines.push(`${name}：PATH 中未找到`);
    } else if (command.shadowed.length > 0) {
      lines.push(`${name}：当前 ${command.current}；其他候选目录（按优先级）：${command.shadowed.join(' → ')}`);
    } else {
      lines.push(`${name}：当前 ${command.current}`);
    }
  }
  if (facts.backup) {
    const backup = facts.backup;
    if (backup.status === 'valid') {
      lines.push(facts.current
        ? `备用 Node（用户指定，非当前解析）：${backup.path}（已验证 ${backup.version}）`
        : `备用 Node（用户指定，可执行候选，不会自动替代当前解析）：${backup.path}（已验证 ${backup.version}）`);
    } else {
      lines.push(`备用 Node（用户指定，当前无效）：${backup.path}（${backup.error ?? '验证失败'}）`);
    }
  }
  lines.push('该摘要只代表上述观测时间；实时命令结果不同时，以实时结果为准。');
  return lines.join('\n');
}

const projectorStateKey = Symbol.for('dsh-windows-dev-env.node-summary-projector');

/**
 * Stable compact projection: identical facts keep both their text and the
 * timestamp of the observation that first reported them. A changed fact gets
 * the new observation time, which is what makes DSH publish a fresh update.
 */
export function createNodeSummaryProjector({ state = globalThis[projectorStateKey] ?? (globalThis[projectorStateKey] = {}) } = {}) {
  return {
    project(snapshot) {
      if (!snapshot) return '';
      const facts = compactNodeFacts(snapshot);
      const signature = JSON.stringify(facts);
      if (signature !== state.signature) {
        state.signature = signature;
        state.observedAt = snapshot.observedAt;
      }
      return formatNodeSummary(facts, state.observedAt);
    },
    reset() {
      delete state.signature;
      delete state.observedAt;
    },
  };
}
