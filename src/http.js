export const ROUTE_PREFIX = '/dsh-windows-dev-env';

export function sendJson(response, status, payload) {
  if (response.headersSent) return;
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

/** Exact-path GET route with no ambient browser caching. */
export function registerGetRoute(webServer, path, handler) {
  return webServer.register({
    kind: 'exact',
    path,
    handler: async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' });
        response.end();
        return;
      }
      try {
        sendJson(response, 200, { ok: true, ...(await handler(request)) });
      } catch (error) {
        sendJson(response, 500, {
          ok: false,
          error: {
            code: error?.code ?? 'DSH_WDE_INTERNAL',
            message: error instanceof Error ? error.message : String(error),
          },
        });
      }
    },
  });
}
