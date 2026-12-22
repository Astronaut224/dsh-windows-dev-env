export const ROUTE_PREFIX = '/dsh-windows-dev-env';
const MAX_JSON_BYTES = 16 * 1024;

export class HttpError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function sendJson(response, status, payload) {
  if (response.headersSent) return;
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

function errorPayload(error) {
  return {
    ok: false,
    error: {
      code: error?.code ?? 'DSH_WDE_INTERNAL',
      message: error instanceof Error ? error.message : String(error),
      ...(error?.details !== undefined ? { details: error.details } : {}),
    },
  };
}

/**
 * Mutations use the browser's Origin against Host in addition to DSH's own
 * authentication cookie. A missing Origin is not a same-origin request.
 */
export function isSameOrigin(request) {
  const origin = request.headers.origin;
  const host = request.headers.host;
  if (typeof origin !== 'string' || typeof host !== 'string') return false;
  try {
    const url = new URL(origin);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

async function readJsonBody(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > MAX_JSON_BYTES) throw new HttpError(413, 'BODY_TOO_LARGE', `JSON body exceeds ${MAX_JSON_BYTES} bytes`);
    chunks.push(buffer);
  }
  if (bytes === 0) throw new HttpError(400, 'EMPTY_BODY', 'A JSON body is required');
  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'Request body must be valid JSON');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, 'INVALID_JSON', 'JSON body must be an object');
  }
  return parsed;
}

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
        sendJson(response, error instanceof HttpError ? error.status : 500, errorPayload(error));
      }
    },
  });
}

export function registerPostRoute(webServer, path, handler) {
  return webServer.register({
    kind: 'exact',
    path,
    handler: async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' });
        response.end();
        return;
      }
      try {
        if (!isSameOrigin(request)) throw new HttpError(403, 'UNTRUSTED_ORIGIN', 'Mutating requests must come from the same DSH origin');
        const contentType = String(request.headers['content-type'] ?? '').toLowerCase();
        if (!/^application\/json(?:\s*;|$)/.test(contentType)) {
          throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use application/json');
        }
        const body = await readJsonBody(request);
        sendJson(response, 200, { ok: true, ...(await handler(body, request)) });
      } catch (error) {
        const status = Number.isInteger(error?.status) ? error.status : 500;
        sendJson(response, status, errorPayload(error));
      }
    },
  });
}
