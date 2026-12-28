import { execFile } from 'node:child_process';
import { lstatSync, readlinkSync, realpathSync, statSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

export const DEFAULT_VALIDATION_CACHE_TTL_MS = 5 * 60 * 1000;

function failure(code, message, extra = {}) {
  return { ok: false, code, message, ...extra };
}

/** Run a fixed-argument probe with bounded output/time and preserve its output on failure. */
export async function runProcessProbe(inputPath, args, { timeoutMs = 3000, maxOutputBytes = 65536 } = {}) {
  if (typeof inputPath !== 'string' || inputPath.trim() === '') return failure('not-found', 'Executable path is empty');
  let resolved;
  let canonical;
  try {
    resolved = resolvePath(inputPath.trim());
    let info;
    try {
      info = statSync(resolved);
    } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return failure('not-found', `Executable does not exist: ${resolved}`);
      if (error?.code === 'EACCES' || error?.code === 'EPERM') {
        // Windows App Execution Aliases are reparse points that ordinary Node
        // stat can refuse even though CreateProcess can start them. Let the
        // actual spawn be the authority; a real denial still maps to
        // not-executable below.
        canonical = resolved;
        info = null;
      } else {
        return failure('not-accessible', `Cannot inspect executable: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (info !== null) {
      if (!info.isFile()) return failure('not-a-file', `Path is not a file: ${resolved}`);
      canonical = realpathSync.native(resolved);
    }
  } catch (error) {
    return failure('not-accessible', error instanceof Error ? error.message : String(error));
  }

  return await new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    execFile(canonical, args, {
      encoding: 'utf8',
      timeout: timeoutMs,
      maxBuffer: maxOutputBytes,
      windowsHide: true,
    }, (error, stdout, stderr) => {
      if (error) {
        if (error.killed || error.code === 'ETIMEDOUT' || error.signal) {
          finish(failure('timeout', `Executable did not finish within ${timeoutMs} ms`, { path: canonical }));
          return;
        }
        if (error.code === 'ENOENT') {
          finish(failure('not-found', `Executable could not be started: ${canonical}`, { path: canonical }));
          return;
        }
        if (error.code === 'EACCES' || error.code === 'EPERM') {
          finish(failure('not-executable', `Executable is not allowed to run: ${canonical}`, { path: canonical }));
          return;
        }
        if (error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') {
          finish(failure('output-invalid', `Executable output exceeded ${maxOutputBytes} bytes`, { path: canonical }));
          return;
        }
        finish(failure('execution-failed', `Executable failed to run: ${error instanceof Error ? error.message : String(error)}`, {
          path: canonical,
          exitCode: typeof error.code === 'number' ? error.code : null,
          stdout: String(stdout ?? ''),
          stderr: String(stderr ?? ''),
        }));
        return;
      }
      finish({ ok: true, path: canonical, stdout: String(stdout), stderr: String(stderr), exitCode: 0 });
    });
  });
}

/** Run a benign version probe with fixed arguments and bounded output/time. */
export async function runVersionProbe(inputPath, { args = ['--version'], timeoutMs = 3000, maxOutputBytes = 65536 } = {}) {
  return runProcessProbe(inputPath, args, { timeoutMs, maxOutputBytes });
}

const NODE_VERSION_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?$/;

/** Validate that a path is a working Node executable and report its real version. */
export async function validateNodeExecutable(inputPath) {
  const result = await runVersionProbe(inputPath, { args: ['--version'] });
  if (!result.ok) return result;
  const firstLine = result.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? '';
  if (!NODE_VERSION_RE.test(firstLine)) {
    return failure('wrong-program', `Executable did not report a Node version: ${firstLine || '(no output)'}`, { path: result.path });
  }
  return { ok: true, path: result.path, version: firstLine, stdout: result.stdout.trim() };
}

/**
 * Stable identity for a local executable. Ordinary files use their canonical
 * path and metadata; Windows App Execution Aliases may refuse stat() with
 * EACCES, so their link metadata and readlink target are used instead.
 */
export function executableIdentity(inputPath, {
  stat = statSync,
  lstat = lstatSync,
  readlink = readlinkSync,
  realpath = realpathSync.native,
} = {}) {
  if (typeof inputPath !== 'string' || inputPath.trim() === '') return null;
  const resolved = resolvePath(inputPath.trim());
  try {
    const info = stat(resolved);
    if (!info.isFile()) return null;
    let canonical = resolved;
    try { canonical = realpath(resolved); } catch { /* the resolved path still identifies the file */ }
    return `file:${canonical.toLowerCase()}:${info.size}:${info.mtimeMs}`;
  } catch {
    try {
      const info = lstat(resolved);
      const isLink = info.isSymbolicLink();
      let target = '';
      if (isLink) {
        try { target = String(readlink(resolved, 'utf8') ?? ''); } catch { /* link metadata still differs */ }
      }
      return `link:${resolved.toLowerCase()}:${isLink ? '1' : '0'}:${target.toLowerCase()}:${info.size}:${info.mtimeMs}`;
    } catch {
      return null;
    }
  }
}

/**
 * Cache one executable-validation result per stable executable identity.
 * Explicit refresh bypasses the cache; non-cacheable transient results are
 * retried and do not replace a cached value.
 */
export function createExecutableValidationCache({
  validate,
  ttlMs = DEFAULT_VALIDATION_CACHE_TTL_MS,
  now = () => Date.now(),
  identify = executableIdentity,
  shouldCache = () => true,
  maxEntries = 32,
} = {}) {
  if (typeof validate !== 'function') throw new TypeError('validate must be a function');
  const entries = new Map();
  const pending = new Map();
  const entryLimit = Math.max(0, Number.isFinite(maxEntries) ? Math.floor(maxEntries) : 32);

  async function get(inputPath, { refresh = false } = {}) {
    const key = identify(inputPath);
    if (!key) return validate(inputPath);
    if (!refresh) {
      const hit = entries.get(key);
      if (hit && now() - hit.at < ttlMs) {
        // Keep recently used entries when the bounded map is full.
        entries.delete(key);
        entries.set(key, hit);
        return hit.value;
      }
      if (hit) entries.delete(key);
      const inFlight = pending.get(key);
      if (inFlight) return inFlight;
    } else {
      entries.delete(key);
    }
    let validated;
    try {
      validated = Promise.resolve(validate(inputPath));
    } catch (error) {
      validated = Promise.reject(error);
    }
    const promise = validated
      .then((value) => {
        if (shouldCache(value)) {
          entries.set(key, { at: now(), value });
          while (entries.size > entryLimit) entries.delete(entries.keys().next().value);
        }
        return value;
      })
      .finally(() => {
        if (pending.get(key) === promise) pending.delete(key);
      });
    pending.set(key, promise);
    return promise;
  }

  return {
    get,
    clear() {
      entries.clear();
      pending.clear();
    },
  };
}
