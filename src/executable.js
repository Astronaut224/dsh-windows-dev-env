import { execFile } from 'node:child_process';
import { realpathSync, statSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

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
