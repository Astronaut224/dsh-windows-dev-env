import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';
import { createExecutableValidationCache, DEFAULT_VALIDATION_CACHE_TTL_MS, runProcessProbe } from './executable.js';
import { findCommandCandidates } from './node-probe.js';

export const POWERSHELL_PROBE_TIMEOUT_MS = 5000;
export const POWERSHELL_PROBE_MAX_OUTPUT_BYTES = 65536;
export const POWERSHELL_PROBE_MARKER = 'DSH_WDE_PSPROBE';
export const POWERSHELL_PROBE_SCRIPT = "$ErrorActionPreference='Stop'; $v=$PSVersionTable; Write-Output ('DSH_WDE_PSPROBE|' + $v.PSEdition + '|' + $v.PSVersion.ToString() + '|' + $v.PSVersion.Major)";
export const POWERSHELL_PROBE_ARGS = ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', POWERSHELL_PROBE_SCRIPT];

export function isSupportedPowerShellExecutor(shell) {
  return Boolean(shell
    && shell.constructor?.name === 'SandboxPwshExecutor'
    && typeof shell.config?.pwshPath?.get === 'function'
    && typeof shell.pwshPath === 'string');
}

function result(status, extra = {}) {
  return { valid: status === 'valid-core7', status, ...extra };
}

/** Interpret only our explicit marker; never guess a PowerShell version from arbitrary output. */
export function classifyPowerShellOutput(stdout) {
  const lines = String(stdout ?? '').split(/\r?\n/).map((line) => line.trim()).filter((line) => line.startsWith(`${POWERSHELL_PROBE_MARKER}|`));
  if (lines.length === 0) return result('not-powershell', { message: 'The process did not produce the PowerShell probe marker.' });
  if (lines.length > 1) return result('output-invalid', { message: 'The process produced more than one PowerShell probe marker.' });
  const parts = lines[0].split('|');
  if (parts.length !== 4 || parts[1] === '' || !/^\d+(?:\.\d+){2,}(?:[-+][0-9A-Za-z.-]+)?$/.test(parts[2]) || !/^\d+$/.test(parts[3])) {
    return result('output-invalid', { message: 'The PowerShell probe output was malformed.' });
  }
  const edition = parts[1];
  const version = parts[2];
  const major = Number(parts[3]);
  if (String(major) !== version.split('.')[0]) return result('output-invalid', { message: 'The PowerShell probe major version did not match its version string.' });
  if (edition !== 'Core' || major < 7) {
    return result('incompatible-version', {
      edition, version, major,
      message: `PowerShell 7.x Core is required; the process reported ${edition} ${version}.`,
    });
  }
  return result('valid-core7', { edition, version, major });
}

/** Fixed arguments, disabled profiles, bounded output and timeout; never a shell string. */
export async function probePowerShellExecutable(inputPath, {
  timeoutMs = POWERSHELL_PROBE_TIMEOUT_MS,
  maxOutputBytes = POWERSHELL_PROBE_MAX_OUTPUT_BYTES,
} = {}) {
  const run = await runProcessProbe(inputPath, POWERSHELL_PROBE_ARGS, { timeoutMs, maxOutputBytes });
  if (!run.ok) {
    if (run.code === 'execution-failed') {
      const output = classifyPowerShellOutput(run.stdout);
      if (output.status === 'not-powershell') {
        return { ...output, path: run.path ?? inputPath, exitCode: run.exitCode ?? null, message: output.message };
      }
      return { ...output, path: run.path ?? inputPath, exitCode: run.exitCode ?? null, message: output.message || 'The PowerShell probe exited unexpectedly.' };
    }
    const status = ['not-found', 'not-a-file', 'not-executable', 'not-accessible', 'timeout', 'output-invalid'].includes(run.code) ? run.code : 'execution-failed';
    return { valid: false, status, path: run.path ?? inputPath, message: run.message };
  }
  return { ...classifyPowerShellOutput(run.stdout), path: run.path, exitCode: run.exitCode };
}

function wherePwsh() {
  return new Promise((resolve) => {
    execFile('where.exe', ['pwsh'], { encoding: 'utf8', timeout: 1500, maxBuffer: 8192, windowsHide: true }, (error, stdout) => {
      if (error) resolve([]);
      else resolve(String(stdout).split(/\r?\n/).map((line) => line.trim()).filter(Boolean));
    });
  });
}

/** Candidate paths for prefill only. They still need the same real validation as typed paths. */
export async function discoverPowerShellCandidates({ env = process.env, actualPath = null } = {}) {
  const candidates = [];
  const seen = new Set();
  const add = (path) => {
    if (typeof path !== 'string' || path.trim() === '') return;
    const normalized = resolvePath(path.trim());
    const key = normalized.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(normalized);
  };
  if (typeof actualPath === 'string' && actualPath.trim() !== '') add(actualPath);
  for (const path of await wherePwsh()) add(path);
  for (const path of findCommandCandidates('pwsh', env)) add(path);
  const programFiles = env.ProgramFiles ?? env.PROGRAMFILES;
  if (typeof programFiles === 'string' && programFiles.trim() !== '') {
    const installed = join(programFiles, 'PowerShell', '7', 'pwsh.exe');
    if (existsSync(installed)) add(installed);
  }
  return candidates;
}

/** Read the current official executor as a fact. This function never writes config. */
export async function observePowerShellExecutor({ shell = null, env = process.env, now = () => new Date(), validate = probePowerShellExecutable } = {}) {
  const observedAt = now().toISOString();
  if (!shell || typeof shell.pwshPath !== 'string' || shell.pwshPath.trim() === '') {
    return { available: false, reason: 'executor-unavailable', observedAt, candidates: [] };
  }
  let actualPath;
  let declaredPath;
  let declaredKnown = true;
  try {
    actualPath = shell.pwshPath;
    if (typeof shell.config?.pwshPath?.get === 'function') declaredPath = shell.config.pwshPath.get();
    else declaredKnown = false;
  } catch (error) {
    return { available: false, reason: 'executor-inspection-failed', message: error instanceof Error ? error.message : String(error), observedAt, candidates: [] };
  }
  const validation = await validate(actualPath);
  const candidates = await discoverPowerShellCandidates({ env, actualPath });
  const declared = typeof declaredPath === 'string' && declaredPath.trim() !== '' ? declaredPath : null;
  return {
    available: true,
    observedAt,
    executor: {
      name: typeof shell.name === 'string' ? shell.name : 'powershell',
      kind: shell.constructor?.name ?? null,
      supported: isSupportedPowerShellExecutor(shell),
    },
    actual: {
      path: actualPath,
      declaredPath: declared,
      source: !declaredKnown ? 'unknown' : declared ? 'configured' : 'auto',
      validation,
    },
    candidates,
    validationPolicy: {
      timeoutMs: POWERSHELL_PROBE_TIMEOUT_MS,
      maxOutputBytes: POWERSHELL_PROBE_MAX_OUTPUT_BYTES,
      fixedArgs: POWERSHELL_PROBE_ARGS.slice(0, 4),
      runsWithCurrentUser: true,
    },
  };
}

function samePath(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return resolvePath(a).toLowerCase() === resolvePath(b).toLowerCase();
}

/** Pure combination of persisted intent, official facts and write capability. */
export function evaluatePowerShellControl({ observation, intent, canWrite = false } = {}) {
  const stored = intent ?? { mode: 'follow', ownedPath: null, originalPath: null, originalWasSet: false };
  const mode = stored.mode === 'specified' ? 'specified' : 'follow';
  const base = {
    mode,
    ownedPath: stored.ownedPath ?? null,
    originalPath: stored.originalPath ?? null,
    originalWasSet: stored.originalWasSet === true,
  };
  if (!observation?.available) {
    return { ...base, supported: false, state: 'unavailable', reason: observation?.reason ?? 'executor-unavailable', canApply: false, canFollow: false };
  }
  if (!observation.executor?.supported) {
    return { ...base, supported: false, state: 'unavailable', reason: 'unsupported-executor', canApply: false, canFollow: false };
  }
  if (!canWrite) {
    return { ...base, supported: false, state: 'unavailable', reason: 'config-editor-unavailable', canApply: false, canFollow: false };
  }
  const common = { ...base, supported: true, canApply: true, canFollow: mode === 'specified' };
  if (mode === 'follow') return { ...common, state: 'following' };

  const declared = observation.actual?.declaredPath ?? null;
  if (!samePath(declared, stored.ownedPath)) {
    return { ...common, state: 'external-modified', reason: 'official-config-changed' };
  }
  const validation = observation.actual?.validation;
  if (!validation?.valid) {
    return { ...common, state: 'invalid', reason: validation?.status ?? 'path-invalid' };
  }
  if (!samePath(observation.actual?.path, stored.ownedPath)) {
    return { ...common, state: 'pending', reason: 'actual-path-not-yet-changed' };
  }
  return { ...common, state: 'effective' };
}

/** Short-lived cache; manual refresh and pre-apply checks force a fresh observation. */
export function createPowerShellProbe({
  env = process.env,
  ttlMs = 2000,
  now = () => Date.now(),
  validationTtlMs = DEFAULT_VALIDATION_CACHE_TTL_MS,
  validate = probePowerShellExecutable,
  observe = observePowerShellExecutor,
} = {}) {
  let cache = null;
  let pending = null;
  const validations = createExecutableValidationCache({
    validate,
    ttlMs: validationTtlMs,
    now,
    shouldCache: (result) => ['valid-core7', 'incompatible-version', 'not-powershell'].includes(result?.status),
  });
  return {
    async get({ shell = null, refresh = false } = {}) {
      if (!refresh && cache && now() - cache.at < ttlMs) return cache.value;
      if (pending) return pending;
      pending = observe({ shell, env, validate: (path) => validations.get(path, { refresh }) }).then((value) => {
        cache = { at: now(), value };
        return value;
      }).finally(() => { pending = null; });
      return pending;
    },
  };
}
