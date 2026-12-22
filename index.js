import { assertSupportedPlatform } from './src/platform.js';
import { normalizeConfig, setNodeBackup, updateSettings } from './src/config.js';
import { createRuntime } from './src/policy.js';
import { createNodeProbe } from './src/node-probe.js';
import { validateNodeExecutable } from './src/executable.js';
import { buildHostStatus } from './src/status.js';
import { HttpError, registerGetRoute, registerPostRoute, ROUTE_PREFIX } from './src/http.js';

export const name = 'dsh-windows-dev-env';

/**
 * Host half. All policy effects and routes are owned by this plugin context and
 * are disposed before a configuration-driven reload activates the next one.
 */
export function apply(ctx, rawConfig) {
  assertSupportedPlatform();
  const parsed = normalizeConfig(rawConfig);
  const runtime = createRuntime(parsed.config.features);
  const nodeProbe = createNodeProbe();
  ctx.effect(() => () => runtime.dispose(), 'dsh-windows-dev-env: runtime policies');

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
        const node = await nodeProbe.get({
          refresh: url.searchParams.get('refresh') === '1',
          backupPath: parsed.config.node.backupPath,
        });
        return buildHostStatus({
          runtime,
          config: parsed.config,
          configErrors: parsed.errors,
          hasConfigEditor: Boolean(ctx.get('configEditor') && ctx.fiber?.entry),
          node,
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
  });
}
