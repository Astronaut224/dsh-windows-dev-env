import { lstatSync, readdirSync, readlinkSync, realpathSync, statSync } from 'node:fs';
import { delimiter, dirname, isAbsolute, join, resolve as resolvePath } from 'node:path';
import { createExecutableValidationCache, DEFAULT_VALIDATION_CACHE_TTL_MS, validateNodeExecutable } from './executable.js';

const COMMANDS = ['node', 'npm', 'npx'];

const NODE_ENV_COMMAND_RE = /\b(?:nvm|fnm|volta|nvs|corepack|setx|winget|choco|scoop)\b|SetEnvironmentVariable|\$env:path\b|\bPATH\s*=|(?:npm|pnpm)\s+(?:install|i|update|uninstall|rm|remove|ci|config|link|unlink)\b[^\r\n]*(?:\s-g\b|--global\b)|\byarn\s+global\b/i;

/** Whether a local PowerShell command may have changed Node/nvm/PATH state. */
export function mightChangeNodeEnvironment(command) {
  if (typeof command !== 'string') return true;
  return NODE_ENV_COMMAND_RE.test(command);
}

function pathDirectories(env) {
  const value = env.PATH ?? env.Path ?? env.path ?? '';
  return value.split(delimiter).map((entry) => entry.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean);
}

function extensions(env) {
  const pathExt = (env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').map((entry) => entry.trim()).filter(Boolean);
  // PowerShell prefers scripts before native applications in a directory, then
  // checks the usual PATHEXT order and finally extensionless shell scripts.
  return [...new Set(['.ps1', ...pathExt, ''].map((entry) => entry.toLowerCase()))];
}

function fileExists(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function directoryExists(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** All PATH candidates in the order PowerShell would consider them. */
export function findCommandCandidates(command, env = process.env) {
  const candidates = [];
  const seen = new Set();
  const suffixes = extensions(env);
  for (const directory of pathDirectories(env)) {
    for (const suffix of suffixes) {
      const candidate = resolvePath(join(directory, command + suffix));
      const key = candidate.toLowerCase();
      if (seen.has(key) || !fileExists(candidate)) continue;
      seen.add(key);
      candidates.push(candidate);
    }
  }
  return candidates;
}

function normalizeLongPath(path) {
  return path.startsWith('\\\\?\\') ? path.slice(4) : path;
}

function isWithin(path, directory) {
  const relative = path.slice(directory.length);
  return path.toLowerCase().startsWith(directory.toLowerCase())
    && (relative === '' || relative.startsWith('\\') || relative.startsWith('/'));
}

function inspectLink(linkPath) {
  if (!linkPath) return null;
  let info;
  try {
    info = lstatSync(linkPath);
  } catch (error) {
    if (error?.code === 'ENOENT') return { path: linkPath, state: 'missing', target: null };
    return { path: linkPath, state: 'unknown', target: null, error: error instanceof Error ? error.message : String(error) };
  }
  if (!info.isSymbolicLink()) return { path: linkPath, state: 'not-a-link', target: null };
  let rawTarget;
  try {
    rawTarget = readlinkSync(linkPath, 'utf8');
  } catch (error) {
    return { path: linkPath, state: 'unknown', target: null, error: error instanceof Error ? error.message : String(error) };
  }
  rawTarget = normalizeLongPath(rawTarget);
  const target = isAbsolute(rawTarget) ? rawTarget : resolvePath(dirname(linkPath), rawTarget);
  try {
    const targetInfo = statSync(target);
    return { path: linkPath, state: targetInfo.isDirectory() ? 'valid' : 'not-a-directory', target };
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return { path: linkPath, state: 'dangling', target };
    return { path: linkPath, state: 'unknown', target, error: error instanceof Error ? error.message : String(error) };
  }
}

function installedNodeDirectories(root, rootExists) {
  if (!rootExists) return [];
  const versions = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const directory = join(root, entry.name);
    const executable = join(directory, 'node.exe');
    if (fileExists(executable)) versions.push({ name: entry.name, path: directory, executable });
  }
  return versions.sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));
}

/**
 * Read only. The result is an observed snapshot, never persisted configuration.
 * Never guesses an nvm installation from environment variables that are absent.
 */
export async function probeNodeEnvironment({ env = process.env, backupPath = null, now = () => new Date(), validateNode = validateNodeExecutable } = {}) {
  const commands = {};
  for (const command of COMMANDS) {
    const candidates = findCommandCandidates(command, env);
    commands[command] = { current: candidates[0] ?? null, candidates };
  }

  const nvmConfigured = typeof env.NVM_HOME === 'string' && env.NVM_HOME.trim() !== ''
    && typeof env.NVM_SYMLINK === 'string' && env.NVM_SYMLINK.trim() !== '';
  const nvmRoot = nvmConfigured ? resolvePath(env.NVM_HOME.trim()) : null;
  const linkPath = nvmConfigured ? resolvePath(env.NVM_SYMLINK.trim()) : null;
  const rootExists = nvmRoot ? directoryExists(nvmRoot) : false;
  const link = inspectLink(linkPath);
  const installedVersions = nvmConfigured ? installedNodeDirectories(nvmRoot, rootExists) : [];

  const currentNodePath = commands.node.current;
  let current = null;
  if (currentNodePath) {
    const validated = await validateNode(currentNodePath);
    current = {
      path: currentNodePath,
      realPath: validated.ok ? validated.path : null,
      version: validated.ok ? validated.version : null,
      viaNvmLink: Boolean(linkPath && isWithin(currentNodePath, linkPath)),
      ...(validated.ok ? {} : { error: { code: validated.code, message: validated.message } }),
    };
  }

  let backup;
  if (backupPath === null || backupPath === undefined) {
    backup = { configuredPath: null, status: 'not-configured' };
  } else {
    const validated = await validateNode(backupPath);
    backup = validated.ok
      ? { configuredPath: backupPath, status: 'valid', normalizedPath: validated.path, version: validated.version }
      : { configuredPath: backupPath, status: 'invalid', error: { code: validated.code, message: validated.message } };
  }

  return {
    observedAt: now().toISOString(),
    manager: {
      kind: nvmConfigured ? 'nvm-windows' : null,
      root: nvmRoot,
      rootExists,
      linkPath,
    },
    link,
    commands,
    current,
    installedVersions,
    backup,
  };
}

/** Short-lived cache; explicit refresh always starts a new observation. */
export function createNodeProbe({
  env = process.env,
  ttlMs = 30_000,
  now = () => Date.now(),
  probe = probeNodeEnvironment,
  validateNode = validateNodeExecutable,
  validationTtlMs = DEFAULT_VALIDATION_CACHE_TTL_MS,
} = {}) {
  let cache = null;
  let pending = null;
  let pendingKey = null;
  const validations = createExecutableValidationCache({
    validate: validateNode,
    ttlMs: validationTtlMs,
    now,
    shouldCache: (result) => result?.ok === true || result?.code === 'wrong-program',
  });
  return {
    /** Synchronous last observation for prompt assembly; never triggers I/O. */
    peek() {
      return cache?.value ?? null;
    },
    async get({ refresh = false, backupPath = null } = {}) {
      const key = backupPath === null || backupPath === undefined ? '' : String(backupPath);
      if (!refresh && cache && cache.key === key && now() - cache.at < ttlMs) return cache.value;
      if (pending && pendingKey === key) return pending;
      pendingKey = key;
      pending = probe({
        env,
        backupPath,
        validateNode: (path) => validations.get(path, { refresh }),
      }).then((value) => {
        cache = { key, at: now(), value };
        return value;
      }).finally(() => {
        pending = null;
        pendingKey = null;
      });
      return pending;
    },
  };
}
