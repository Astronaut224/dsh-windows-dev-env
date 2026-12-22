import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SUPPORTED_DSH_VERSION } from './constants.js';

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

export function buildHostStatus({ env = process.env, now = () => new Date(), platform = process.platform } = {}) {
  const plugin = readPluginPackage();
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
      supported: SUPPORTED_DSH_VERSION,
      actual: readDshVersion(env),
      versionGate: 'enforced-by-dsh-engines',
    },
    capabilities: {
      settingsSection: true,
      hostStatus: true,
      webServer: true,
      configEditor: false,
      runtimePolicies: false,
    },
    observedAt: now().toISOString(),
  };
}
