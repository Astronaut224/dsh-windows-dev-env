import { assertSupportedPlatform } from './src/platform.js';
import { buildHostStatus } from './src/status.js';
import { registerGetRoute, ROUTE_PREFIX } from './src/http.js';

export const name = 'dsh-windows-dev-env';

/**
 * Host half. Every registration stays inside the DSH extension points; the
 * browser half reads the same status through this plugin's same-origin route.
 */
export function apply(ctx) {
  assertSupportedPlatform();
  ctx.inject(['webServer'], (host) => {
    host.effect(
      () => registerGetRoute(host.webServer, `${ROUTE_PREFIX}/status`, () => buildHostStatus()),
      'dsh-windows-dev-env: status route',
    );
  });
}
