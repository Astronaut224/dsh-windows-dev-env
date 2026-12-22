import { SUPPORTED_DSH_VERSION } from './constants.js';

export class UnsupportedPlatformError extends Error {
  constructor(platform) {
    super(`dsh-windows-dev-env 仅支持 Windows，当前平台为 ${String(platform)}`);
    this.name = 'UnsupportedPlatformError';
    this.code = 'DSH_WDE_UNSUPPORTED_PLATFORM';
    this.platform = platform;
  }
}

/** Fail closed before registering any tool, prompt, environment or UI effect. */
export function assertSupportedPlatform(platform = process.platform) {
  if (platform !== 'win32') throw new UnsupportedPlatformError(platform);
}

/** DSH enforces the engines range; this check keeps the reported contract honest. */
export function assertSupportedDsh(version) {
  if (version !== SUPPORTED_DSH_VERSION) {
    const error = new Error(`dsh-windows-dev-env 尚未验证 DSH ${String(version)}，只支持 ${SUPPORTED_DSH_VERSION}`);
    error.name = 'UnsupportedDshVersionError';
    error.code = 'DSH_WDE_UNSUPPORTED_DSH';
    throw error;
  }
}
