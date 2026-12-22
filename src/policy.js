/**
 * Environment mutations are process-wide in DSH. Leases let a hot-reloaded
 * plugin instance acquire before its predecessor releases without either one
 * deleting a value that another writer now owns.
 */
const ownerKey = Symbol.for('dsh-windows-dev-env.python-utf8-owners');
const pythonOwners = globalThis[ownerKey] ?? (globalThis[ownerKey] = new WeakMap());

function acquirePythonUtf8(env) {
  let ownership = pythonOwners.get(env);
  if (ownership) {
    ownership.refs += 1;
    return ownership;
  }
  const before = env.PYTHONUTF8;
  const applied = before === undefined;
  if (applied) env.PYTHONUTF8 = '1';
  ownership = { refs: 1, applied, previous: before };
  pythonOwners.set(env, ownership);
  return ownership;
}

function releasePythonUtf8(env, ownership) {
  ownership.refs -= 1;
  if (ownership.refs > 0) return;
  // Only undo our own default, and only if nobody replaced it in the meantime.
  if (ownership.applied && env.PYTHONUTF8 === '1') delete env.PYTHONUTF8;
  pythonOwners.delete(env);
}

/**
 * Owns only the policies that are enabled. The default-workflow runtime is
 * deliberately process-environment based: DSH starts each local tool call in a
 * new subprocess, so no already-running command is rewritten.
 */
export function createRuntime(features, { env = process.env } = {}) {
  let pythonLease = null;

  function reconcile() {
    if (features.pythonUtf8 && pythonLease === null) pythonLease = acquirePythonUtf8(env);
    if (!features.pythonUtf8 && pythonLease !== null) {
      releasePythonUtf8(env, pythonLease);
      pythonLease = null;
    }
  }
  reconcile();

  function pythonUtf8Status(observedEnv) {
    const raw = observedEnv.PYTHONUTF8;
    const value = raw === undefined ? null : String(raw);
    const ownership = pythonOwners.get(observedEnv);
    const ours = Boolean(pythonLease && ownership && ownership.applied && value === '1');
    const source = value === null ? 'unset' : ours ? 'plugin' : 'external';
    const warnings = [];
    if (observedEnv.PYTHONIOENCODING !== undefined) {
      warnings.push({ code: 'PYTHONIOENCODING_SET', value: String(observedEnv.PYTHONIOENCODING) });
    }
    let effective;
    if (!features.pythonUtf8) effective = { state: 'off', reason: 'feature-disabled' };
    else if (value === '1') effective = { state: 'effective', source: ours ? 'plugin' : 'external' };
    else if (value === null) effective = { state: 'not-applied', reason: 'environment-not-set' };
    else effective = { state: 'overridden', reason: 'explicit-environment-value' };
    return { requested: features.pythonUtf8, effective, environment: { value, source }, warnings };
  }

  return {
    snapshot(observedEnv = env) {
      return {
        environment: {
          PYTHONUTF8: observedEnv.PYTHONUTF8 === undefined ? null : String(observedEnv.PYTHONUTF8),
        },
        features: { pythonUtf8: pythonUtf8Status(observedEnv) },
      };
    },
    capabilities: { pythonUtf8: true },
    dispose() {
      if (pythonLease !== null) releasePythonUtf8(env, pythonLease);
      pythonLease = null;
    },
  };
}
