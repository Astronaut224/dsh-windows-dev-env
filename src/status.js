import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SUPPORTED_DSH_RANGE, VERIFIED_DSH_VERSION } from './constants.js';
import { defaultConfig } from './config.js';

function readJson(url) {
  try {
    return JSON.parse(readFileSync(url, 'utf8'));
  } catch {
    return null;
  }
}

export function readPluginPackage() {
  return readJson(new URL('../package.json', import.meta.url));
}

/** Read the running DSH distribution when the launcher identifies it. */
export function readDshVersion(env = process.env) {
  const installDir = env.DSH_INSTALL_DIR;
  if (!installDir) return null;
  const pkg = readJson(join(installDir, 'package.json'));
  return typeof pkg?.version === 'string' ? pkg.version : null;
}

export function buildHostStatus({
  env = process.env,
  now = () => new Date(),
  platform = process.platform,
  runtime = null,
  config = defaultConfig(),
  configErrors = [],
  hasConfigEditor = false,
  node = null,
  powershell = null,
} = {}) {
  const plugin = readPluginPackage();
  const observed = runtime?.snapshot(env) ?? { environment: {}, features: {} };
  const actualDsh = readDshVersion(env);
  return {
    ok: platform === 'win32',
    plugin: {
      name: 'dsh-windows-dev-env',
      version: plugin?.version ?? 'unknown',
      title: 'Windows development environment',
    },
    platform,
    platformSupported: platform === 'win32',
    dsh: {
      supported: SUPPORTED_DSH_RANGE,
      verified: VERIFIED_DSH_VERSION,
      actual: actualDsh,
      actualIsVerified: actualDsh === null ? null : actualDsh === VERIFIED_DSH_VERSION,
      versionGate: 'enforced-by-dsh-engines',
    },
    capabilities: {
      settingsSection: true,
      hostStatus: true,
      webServer: true,
      configEditor: hasConfigEditor,
      runtimePolicies: Boolean(runtime),
      policies: {
        pythonUtf8: Boolean(runtime?.capabilities?.pythonUtf8),
        nodeDiscovery: true,
      },
      powershell: {
        available: Boolean(powershell?.available),
        display: true,
        validation: true,
        takeover: Boolean(powershell?.control?.supported),
      },
    },
    config: {
      version: config.schemaVersion,
      features: config.features,
      node: config.node,
      powershell: config.powershell,
      errors: configErrors,
    },
    effective: observed.features,
    environment: observed.environment,
    node,
    powershell,
    observedAt: now().toISOString(),
  };
}
