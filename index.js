import { assertSupportedPlatform } from './src/platform.js';
import { normalizeConfig, setNodeBackup, setPowerShellIntent, updateSettings } from './src/config.js';
import { createRuntime } from './src/policy.js';
import { createNodeProbe, mightChangeNodeEnvironment } from './src/node-probe.js';
import {
  createPowerShellProbe,
  evaluatePowerShellControl,
  isSupportedPowerShellExecutor,
  probePowerShellExecutable,
} from './src/powershell-probe.js';
import { validateNodeExecutable } from './src/executable.js';
import {
  ENCODING_WARNING_MARKER,
  encodingWarningBlock,
  inspectLocalTextFile,
  looksLikeGarbledText,
} from './src/encoding.js';
import { buildHostStatus } from './src/status.js';
import { HttpError, registerGetRoute, registerPostRoute, ROUTE_PREFIX } from './src/http.js';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import {
  GUIDANCE_SECTION_NAME,
  GUIDANCE_TEXT,
  NODE_SUMMARY_SECTION_NAME,
  createNodeSummaryProjector,
} from './src/guidance.js';

export const name = 'dsh-windows-dev-env';

const OFFICIAL_PWSH_NAME = '@deepseek-ai/dsh-pwsh-sandbox';

function findOfficialPowerShellEntry(editor) {
  if (typeof editor?.entries !== 'function' || typeof editor.edit !== 'function') return null;
  try {
    const entries = editor.entries().filter((entry) => entry.options?.name === OFFICIAL_PWSH_NAME && entry.options?.disabled !== true);
    return entries.length === 1 ? entries[0] : null;
  } catch {
    return null;
  }
}

function powershellWriteContext(ctx) {
  const editor = ctx.get('configEditor');
  const shell = ctx.get('shell');
  const officialEntry = findOfficialPowerShellEntry(editor);
  return { editor, shell, officialEntry, canWrite: Boolean(editor && officialEntry && isSupportedPowerShellExecutor(shell)) };
}

async function resolveReadPath(ctx, exec) {
  if (exec.name !== 'read' || exec.host !== undefined) return null;
  const filePath = exec.arguments?.file_path;
  if (typeof filePath !== 'string' || filePath.trim() === '') return null;
  let candidate = filePath.trim();
  if (candidate === '~') candidate = homedir();
  else if (candidate.startsWith('~/') || candidate.startsWith('~\\')) candidate = join(homedir(), candidate.slice(2));
  if (isAbsolute(candidate)) return resolve(candidate);
  const directory = ctx.get('workingDirectory');
  if (!exec.agent || typeof directory?.ensure !== 'function') return null;
  try {
    const cwd = await directory.ensure(exec.agent, exec.signal);
    return typeof cwd === 'string' && cwd !== '' ? resolve(cwd, candidate) : null;
  } catch {
    return null;
  }
}

/**
 * Host half. All policy effects and routes are owned by this plugin context and
 * are disposed before a configuration-driven reload activates the next one.
 */
export function apply(ctx, rawConfig) {
  assertSupportedPlatform();
  const parsed = normalizeConfig(rawConfig);
  const runtime = createRuntime(parsed.config.features);
  const nodeProbe = createNodeProbe();
  const powershellProbe = createPowerShellProbe();
  const nodeSummary = createNodeSummaryProjector();
  const backupPath = parsed.config.node.backupPath;
  const refreshNode = async () => {
    try {
      await nodeProbe.get({ refresh: true, backupPath });
    } catch {
      // A diagnostic failure must never break an agent event or a tool result.
    }
  };
  ctx.effect(() => () => runtime.dispose(), 'dsh-windows-dev-env: runtime policies');

  if (parsed.config.features.guidance) {
    void nodeProbe.get({ backupPath }).catch(() => {});
    ctx.effect(() => ctx.on('agent/created', async () => {
      await refreshNode();
    }), 'dsh-windows-dev-env: Node observation at session start');
    ctx.effect(() => ctx.on('tools/post-execute', async (exec, _result, next) => {
      const decision = await next();
      // Only commands that may change Node/nvm/PATH need a fresh observation.
      // Ordinary PowerShell calls must not pay the probe latency on their result.
      if (exec.host === undefined && exec.name === 'pwsh' && mightChangeNodeEnvironment(exec.arguments?.command)) await refreshNode();
      return decision;
    }), 'dsh-windows-dev-env: Node observation after local commands');

    ctx.inject(['systemPrompt'], (promptHost) => {
      promptHost.effect(() => promptHost.systemPrompt.section({
        name: GUIDANCE_SECTION_NAME,
        order: promptHost.systemPrompt.getSectionOrder('TOOL_EDIT') + 25,
        text: GUIDANCE_TEXT,
      }), 'dsh-windows-dev-env: development guidance');
      promptHost.effect(() => promptHost.systemPrompt.section({
        name: NODE_SUMMARY_SECTION_NAME,
        order: promptHost.systemPrompt.getSectionOrder('TOOL_EDIT') + 26,
        text: () => {
          // Prompt assembly reads the cache; observations refresh at most once per TTL here.
          void nodeProbe.get({ backupPath }).catch(() => {});
          return nodeSummary.project(nodeProbe.peek());
        },
      }), 'dsh-windows-dev-env: dynamic Node summary');
    });
  }

  if (parsed.config.features.encodingGuard) {
    ctx.effect(() => ctx.on('tools/pre-execute', async (exec, next) => {
      const decision = await next();
      if (decision.kind !== 'allow') return decision;
      const filePath = await resolveReadPath(ctx, exec);
      if (!filePath) return decision;
      const requestedOffset = exec.arguments?.offset;
      const requestedLimit = exec.arguments?.limit;
      const inspection = await inspectLocalTextFile(filePath, {
        offset: Number.isInteger(requestedOffset) ? requestedOffset : 1,
        limit: Number.isInteger(requestedLimit) ? requestedLimit : 2000,
      });
      if (inspection.status === 'invalid') {
        return {
          kind: 'deny',
          reason: `dsh-windows-dev-env 编码保护：读取已确认不是有效 UTF-8 的文本会在解码时丢失原文（${inspection.reason}）。本次读取已拒绝，未返回文件内容。不要猜测编码或引用乱码；请先确认编码，再用显式编码转码或重读（按实际情况使用 -Encoding UTF8 或 -Encoding 936）。`,
        };
      }
      return decision;
    }), 'dsh-windows-dev-env: UTF-8 read guard');

    ctx.effect(() => ctx.on('tools/post-execute', async (exec, result, next) => {
      const decision = await next();
      if (decision.kind !== 'accept' || exec.host !== undefined) return decision;
      if (exec.name !== 'read' && exec.name !== 'pwsh') return decision;
      // A value replacement would forbid also returning content by DSH's contract.
      if (Object.hasOwn(decision, 'value')) return decision;
      const content = decision.content ?? result.content;
      if (!Array.isArray(content)) return decision;
      const text = content.filter((block) => block?.type === 'text').map((block) => block.text).join('\n');
      if (text.includes(ENCODING_WARNING_MARKER) || !looksLikeGarbledText(text)) return decision;
      return { ...decision, content: [...content, encodingWarningBlock()] };
    }), 'dsh-windows-dev-env: encoding warnings');
  }

  ctx.inject(['webServer'], (host) => {
    const requireEditor = () => {
      const editor = ctx.get('configEditor');
      const entry = ctx.fiber?.entry;
      if (!editor || !entry) throw new HttpError(503, 'CONFIG_UNAVAILABLE', 'DSH configuration editing is unavailable in this profile');
      return { editor, entry };
    };

    host.effect(
      () => registerGetRoute(host.webServer, `${ROUTE_PREFIX}/status`, async (request) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        const refresh = url.searchParams.get('refresh') === '1';
        const [node, powershell] = await Promise.all([
          nodeProbe.get({ refresh, backupPath: parsed.config.node.backupPath }),
          powershellProbe.get({ shell: ctx.get('shell'), refresh }),
        ]);
        const writeContext = powershellWriteContext(ctx);
        const controlled = {
          ...powershell,
          control: evaluatePowerShellControl({
            observation: powershell,
            intent: parsed.config.powershell,
            canWrite: writeContext.canWrite,
          }),
        };
        return buildHostStatus({
          runtime,
          config: parsed.config,
          configErrors: parsed.errors,
          hasConfigEditor: Boolean(ctx.get('configEditor') && ctx.fiber?.entry),
          node,
          powershell: controlled,
        });
      }),
      'dsh-windows-dev-env: status route',
    );

    host.effect(
      () => registerPostRoute(host.webServer, `${ROUTE_PREFIX}/settings`, async (patch) => {
        const { editor, entry } = requireEditor();
        // Validate against the raw current row before asking DSH to persist it.
        const next = updateSettings(rawConfig ?? {}, patch);
        await editor.edit(entry, (current) => updateSettings(current ?? {}, patch));
        return {
          saved: { features: next.features },
          effectiveAfterReload: true,
        };
      }),
      'dsh-windows-dev-env: settings route',
    );

    host.effect(
      () => registerPostRoute(host.webServer, `${ROUTE_PREFIX}/node/backup`, async (body) => {
        if (!Object.hasOwn(body, 'path')) throw new HttpError(400, 'NODE_PATH_REQUIRED', 'A path field is required (or null to clear it)');
        let nextPath = null;
        let version = null;
        if (body.path !== null) {
          if (typeof body.path !== 'string' || body.path.trim() === '') {
            throw new HttpError(400, 'INVALID_NODE_BACKUP_PATH', 'Node backup path must be a non-empty string or null');
          }
          const validation = await validateNodeExecutable(body.path);
          if (!validation.ok) {
            throw new HttpError(422, 'NODE_BACKUP_INVALID', validation.message, { reason: validation.code });
          }
          nextPath = validation.path;
          version = validation.version;
        }
        const { editor, entry } = requireEditor();
        // Validate the merged config first; persist only a path that just proved runnable.
        setNodeBackup(rawConfig ?? {}, nextPath);
        await editor.edit(entry, (current) => setNodeBackup(current ?? {}, nextPath));
        return { saved: { nodeBackupPath: nextPath, version } };
      }),
      'dsh-windows-dev-env: Node backup route',
    );

    host.effect(
      () => registerPostRoute(host.webServer, `${ROUTE_PREFIX}/powershell/validate`, async (body) => {
        if (typeof body.path !== 'string' || body.path.trim() === '') {
          throw new HttpError(400, 'INVALID_POWERSHELL_PATH', 'PowerShell path must be a non-empty string');
        }
        // Validation is intentionally side-effect free: it reports what happened
        // and never saves an intent or edits the official executor config.
        return { validation: await probePowerShellExecutable(body.path) };
      }),
      'dsh-windows-dev-env: PowerShell validation route',
    );

    host.effect(
      () => registerPostRoute(host.webServer, `${ROUTE_PREFIX}/powershell/apply`, async (body) => {
        if (typeof body.path !== 'string' || body.path.trim() === '') {
          throw new HttpError(400, 'INVALID_POWERSHELL_PATH', 'PowerShell path must be a non-empty string');
        }
        const { editor, entry: ownEntry } = requireEditor();
        const shell = ctx.get('shell');
        const officialEntry = findOfficialPowerShellEntry(editor);
        if (!officialEntry || !isSupportedPowerShellExecutor(shell)) {
          throw new HttpError(409, 'POWERSHELL_TAKEOVER_UNAVAILABLE', 'This DSH profile does not expose the supported official PowerShell executor configuration');
        }
        // Revalidate immediately before writing; a previous manual validation
        // is never trusted as proof that the executable still works.
        const validation = await probePowerShellExecutable(body.path);
        if (!validation.valid) {
          throw new HttpError(422, 'POWERSHELL_PATH_INVALID', validation.message ?? 'PowerShell 7.x Core validation failed', { validation });
        }
        const target = validation.path;
        const declaredBefore = shell.config.pwshPath.get();
        const priorIntent = parsed.config.powershell;
        let originalWasSet;
        let originalPath;
        if (priorIntent.mode === 'specified') {
          originalWasSet = priorIntent.originalWasSet === true;
          originalPath = originalWasSet ? priorIntent.originalPath : null;
        } else {
          originalWasSet = typeof declaredBefore === 'string' && declaredBefore.trim() !== '';
          originalPath = originalWasSet ? declaredBefore : null;
        }
        const nextIntent = { mode: 'specified', ownedPath: target, originalWasSet, originalPath };
        setPowerShellIntent(rawConfig ?? {}, nextIntent);
        let officialEdited = false;
        try {
          await editor.edit(officialEntry, (current) => ({ ...current, pwshPath: target }));
          officialEdited = true;
          const observation = await powershellProbe.get({ shell: ctx.get('shell'), refresh: true });
          const control = evaluatePowerShellControl({ observation, intent: nextIntent, canWrite: true });
          await editor.edit(ownEntry, (current) => setPowerShellIntent(current ?? {}, nextIntent));
          return { saved: { path: target, validation }, control };
        } catch (error) {
          if (officialEdited) {
            try {
              const currentOfficial = findOfficialPowerShellEntry(editor);
              if (currentOfficial) {
                await editor.edit(currentOfficial, (current) => {
                  if (originalWasSet) return { ...current, pwshPath: originalPath };
                  const next = { ...current };
                  delete next.pwshPath;
                  return next;
                });
              }
            } catch {
              // The original apply failure stays primary; the page will expose
              // any remaining mismatch on its next observation.
            }
          }
          throw new HttpError(500, 'POWERSHELL_APPLY_FAILED', error instanceof Error ? error.message : String(error));
        }
      }),
      'dsh-windows-dev-env: PowerShell takeover route',
    );

    host.effect(
      () => registerPostRoute(host.webServer, `${ROUTE_PREFIX}/powershell/follow`, async () => {
        const intent = parsed.config.powershell;
        if (intent.mode !== 'specified') return { alreadyFollowing: true };
        const { editor, entry: ownEntry } = requireEditor();
        const shell = ctx.get('shell');
        const officialEntry = findOfficialPowerShellEntry(editor);
        if (!officialEntry || !isSupportedPowerShellExecutor(shell)) {
          throw new HttpError(409, 'POWERSHELL_TAKEOVER_UNAVAILABLE', 'This DSH profile does not expose the supported official PowerShell executor configuration');
        }
        const { ownedPath, originalWasSet, originalPath } = intent;
        let officialEdited = false;
        try {
          await editor.edit(officialEntry, (current) => {
            if (originalWasSet) return { ...current, pwshPath: originalPath };
            const next = { ...current };
            delete next.pwshPath;
            return next;
          });
          officialEdited = true;
          const nextIntent = { mode: 'follow', ownedPath: null, originalPath: null, originalWasSet: false };
          const observation = await powershellProbe.get({ shell: ctx.get('shell'), refresh: true });
          const control = evaluatePowerShellControl({ observation, intent: nextIntent, canWrite: true });
          await editor.edit(ownEntry, (current) => setPowerShellIntent(current ?? {}, nextIntent));
          return { restored: { originalWasSet, originalPath }, control };
        } catch (error) {
          if (officialEdited) {
            try {
              const currentOfficial = findOfficialPowerShellEntry(editor);
              if (currentOfficial) await editor.edit(currentOfficial, (current) => ({ ...current, pwshPath: ownedPath }));
            } catch {
              // Leave the original failure visible; the page does not invent success.
            }
          }
          throw new HttpError(500, 'POWERSHELL_FOLLOW_FAILED', error instanceof Error ? error.message : String(error));
        }
      }),
      'dsh-windows-dev-env: PowerShell follow route',
    );
  });
}
