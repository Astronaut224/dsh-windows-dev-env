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
