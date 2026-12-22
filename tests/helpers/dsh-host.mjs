import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function dshRuntime(env = process.env) {
  const executable = env.DSH_NODE_EXECUTABLE;
  const installDir = env.DSH_INSTALL_DIR;
  if (!executable || !installDir) {
    throw new Error('Run this test from a DSH session: DSH_NODE_EXECUTABLE and DSH_INSTALL_DIR are required');
  }
  // Do not stat the entry here with plain Node: a packaged DSH lives inside
  // app.asar, which only the Electron executable can address for the child.
  const bin = join(installDir, 'lib', 'bin.js');
  return { executable, bin, installDir };
}

export function dshEnvironment(home, extra = {}) {
  const environment = { ...process.env };
  // The developer shell may carry a proxy pointing at a stopped local port.
  for (const key of Object.keys(environment)) {
    if (/^(npm_config|pnpm_config)_(https?_proxy|proxy)$/i.test(key)) delete environment[key];
  }
  environment.ELECTRON_RUN_AS_NODE = '1';
  environment.DSH_HOME = home;
  environment.CI = '1';
  // Hermetic policy tests: start without an ambient Python encoding override.
  // A test that needs one passes it through extraEnv.
  delete environment.PYTHONUTF8;
  delete environment.PYTHONIOENCODING;
  delete environment.PYTHONLEGACYWINDOWSSTDIO;
  return { ...environment, ...extra };
}

export function runDsh(args, { home, timeout = 90_000, extraEnv = {} } = {}) {
  const { executable, bin } = dshRuntime();
  const result = spawnSync(executable, [bin, ...args], {
    env: dshEnvironment(home, extraEnv),
    encoding: 'utf8',
    timeout,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  return result;
}

export async function createTestHome() {
  const home = await mkdtemp(join(tmpdir(), 'dsh-wde-test-'));
  return {
    home,
    async cleanup() {
      // Only remove the private temp directory this helper created.
      if (home.startsWith(tmpdir()) && home.includes('dsh-wde-test-')) await rm(home, { recursive: true, force: true });
    },
  };
}

/** Create a clean web profile from the installed DSH's shipped template. */
export async function createWebProfile(home, name) {
  await mkdir(join(home, 'profiles'), { recursive: true });
  const result = runDsh(['--profile', name, '--from-default-profile', 'web', '--help'], { home });
  if (result.status !== 0) throw new Error(`profile creation failed (${result.status}):\n${result.stdout}\n${result.stderr}`);
  return join(home, 'profiles', name);
}

/** Install the working tree through DSH's own plugin command, not by editing profile files. */
export async function installBundleDir(home, name, directory) {
  const link = `link:${directory.replaceAll('\\', '/')}`;
  const result = runDsh(['plugin', '--profile', name, 'add', link], { home });
  if (result.status !== 0) throw new Error(`plugin install failed (${result.status}):\n${result.stdout}\n${result.stderr}`);
  return result;
}

export async function installLocalBundle(home, name) {
  return installBundleDir(home, name, repoRoot);
}

/**
 * Boot the real DSH web profile on a free loopback port. Resolves after DSH
 * announces its URL; returns logs and a close() that only kills this child.
 */
export async function authenticate(server) {
  const entry = await fetch(server.entryUrl, { redirect: 'manual' });
  if (![302, 303, 307].includes(entry.status)) throw new Error(`DSH entry did not redirect after token admission: ${entry.status}`);
  const cookies = (entry.headers.getSetCookie?.() ?? []).map((header) => header.split(';')[0]).filter(Boolean);
  if (cookies.length === 0) throw new Error('DSH entry did not issue an authentication cookie');
  return { cookie: cookies.join('; '), location: new URL(entry.headers.get('location') ?? '/', server.url).href };
}

export async function authenticatedFetch(server, path, init = {}, auth = null) {
  const session = auth ?? await authenticate(server);
  const headers = new Headers(init.headers);
  headers.set('cookie', session.cookie);
  return fetch(new URL(path, `${server.url}/`), { ...init, headers });
}

export async function startWebProfile(home, name, { timeout = 45_000, extraEnv = {} } = {}) {
  const { executable, bin } = dshRuntime();
  const child = spawn(executable, [bin, '--profile', name, '--no-open', '--host', '127.0.0.1', '--port', '0'], {
    env: dshEnvironment(home, extraEnv),
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let stdout = '';
  let stderr = '';
  const lines = [];
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { stdout += chunk; lines.push(...chunk.split(/\r?\n/).filter(Boolean)); });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  let exited = false;
  child.once('exit', () => { exited = true; });

  const url = await new Promise((resolveUrl, reject) => {
    const timer = setTimeout(() => finish(new Error(`DSH web did not announce a URL in ${timeout}ms\nstdout:\n${stdout}\nstderr:\n${stderr}`)), timeout);
    const scan = () => {
      const match = stdout.match(/http:\/\/127\.0\.0\.1:\d+\/[^\s]*/);
      if (match) finish(null, match[0]);
    };
    const onData = () => scan();
    child.stdout.on('data', onData);
    child.once('exit', (code) => {
      if (!exited) return;
      finish(new Error(`DSH web exited before listening (${code})\nstdout:\n${stdout}\nstderr:\n${stderr}`));
    });
    function finish(error, value) {
      clearTimeout(timer);
      child.stdout.off('data', onData);
      if (error) reject(error); else resolveUrl(value);
    }
    scan();
  });

  const entry = new URL(url);
  return {
    child,
    url: entry.origin,
    entryUrl: entry.href,
    get stdout() { return stdout; },
    get stderr() { return stderr; },
    get lines() { return [...lines]; },
    async close() {
      if (!exited) {
        child.kill();
        await Promise.race([once(child, 'exit'), new Promise((resolve) => setTimeout(resolve, 5000))]);
        if (!exited) child.kill('SIGKILL');
      }
    },
  };
}
