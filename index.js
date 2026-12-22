import { assertSupportedPlatform } from './src/platform.js';
import { normalizeConfig, updateSettings } from './src/config.js';
import { createRuntime } from './src/policy.js';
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
  ctx.effect(() => () => runtime.dispose(), 'dsh-windows-dev-env: runtime policies');

  ctx.inject(['webServer'], (host) => {
    host.effect(
      () => registerGetRoute(host.webServer, `${ROUTE_PREFIX}/status`, () => buildHostStatus({
        runtime,
        config: parsed.config,
        configErrors: parsed.errors,
        hasConfigEditor: Boolean(ctx.get('configEditor') && ctx.fiber?.entry),
      })),
      'dsh-windows-dev-env: status route',
    );

    host.effect(
      () => registerPostRoute(host.webServer, `${ROUTE_PREFIX}/settings`, async (patch) => {
        const editor = ctx.get('configEditor');
        const entry = ctx.fiber?.entry;
        if (!editor || !entry) throw new HttpError(503, 'CONFIG_UNAVAILABLE', 'DSH configuration editing is unavailable in this profile');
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
  });
}
