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

function parseAuthority(authority, scheme = 'http:') {
  try {
    const url = new URL(`${scheme}//${authority}`);
    if (url.username !== '' || url.password !== '' || url.pathname !== '/' || url.search !== '' || url.hash !== '') return undefined;
    return url;
  } catch {
    return undefined;
  }
}

function isLoopbackHostname(hostname) {
  const host = hostname.toLowerCase();
  return host === 'localhost'
    || host.endsWith('.localhost')
    || host === '[::1]'
    || /^127(?:\.\d{1,3}){3}$/.test(host);
}

/**
 * DSH's desktop UI is served from dsh-app://app and its Electron request
 * forwarder deliberately strips Origin and Fetch-Metadata before calling the
 * local HTTP backend with a loopback Host and the DSH authentication cookie.
 * Match DSH's API trust fence: our Host must be loopback, an explicit
 * cross-site marker is refused, an absent Origin is allowed, and an attached
 * Origin must be http(s) with exactly the Host authority.
 */
export function isTrustedMutationRequest(request) {
  const host = request.headers.host;
  if (typeof host !== 'string' || host === '') return false;
  const hostUrl = parseAuthority(host);
  if (hostUrl === undefined || !isLoopbackHostname(hostUrl.hostname)) return false;
  if (String(request.headers['sec-fetch-site'] ?? '').toLowerCase() === 'cross-site') return false;

  const origin = request.headers.origin;
  if (origin === undefined) return true;
  if (typeof origin !== 'string') return false;
  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  const scheme = originUrl.protocol === 'https:' ? 'https:' : originUrl.protocol === 'http:' ? 'http:' : undefined;
  if (scheme === undefined) return false;
  const hostForOrigin = parseAuthority(host, scheme);
  return hostForOrigin !== undefined && originUrl.host === hostForOrigin.host;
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
        if (!isTrustedMutationRequest(request)) throw new HttpError(403, 'UNTRUSTED_ORIGIN', 'Mutating requests must come from a trusted local DSH origin');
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
