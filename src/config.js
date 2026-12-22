export const CONFIG_SCHEMA_VERSION = 1;

export const FEATURE_DEFAULTS = Object.freeze({
  pythonUtf8: true,
  encodingGuard: true,
  guidance: true,
});

export class ConfigValidationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ConfigValidationError';
    this.code = code;
    this.status = 400;
  }
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function defaultConfig() {
  return { schemaVersion: CONFIG_SCHEMA_VERSION, features: { ...FEATURE_DEFAULTS } };
}

/**
 * Missing values mean documented defaults. Malformed values are never treated
 * as a new user preference: they are reported to the caller and to the page.
 */
export function normalizeConfig(raw) {
  const errors = [];
  const config = defaultConfig();
  if (raw === undefined || raw === null) return { config, errors };
  if (!isRecord(raw)) {
    errors.push({ code: 'INVALID_CONFIG', path: '', message: 'Configuration must be an object' });
    return { config, errors };
  }

  const version = raw.schemaVersion ?? CONFIG_SCHEMA_VERSION;
  if (version !== CONFIG_SCHEMA_VERSION) {
    errors.push({ code: 'UNSUPPORTED_CONFIG_VERSION', path: 'schemaVersion', message: `Unsupported configuration version: ${String(version)}` });
  }

  if (raw.features !== undefined) {
    if (!isRecord(raw.features)) {
      errors.push({ code: 'INVALID_FEATURES', path: 'features', message: 'features must be an object' });
    } else {
      for (const key of Object.keys(FEATURE_DEFAULTS)) {
        if (raw.features[key] === undefined) continue;
        if (typeof raw.features[key] === 'boolean') config.features[key] = raw.features[key];
        else errors.push({ code: 'INVALID_FEATURE_VALUE', path: `features.${key}`, message: `${key} must be a boolean` });
      }
    }
  }
  return { config, errors };
}

/** Merge a settings UI patch into current configuration without accepting unknown keys. */
export function updateSettings(rawCurrent, patch) {
  if (!isRecord(patch)) throw new ConfigValidationError('INVALID_SETTINGS_PATCH', 'Settings patch must be an object');
  const current = normalizeConfig(rawCurrent);
  if (current.errors.length > 0) {
    throw new ConfigValidationError('INVALID_CURRENT_CONFIG', `Current configuration is invalid: ${current.errors[0].message}`);
  }
  const nextFeatures = { ...current.config.features };
  let changed = false;
  for (const [key, value] of Object.entries(patch)) {
    if (!Object.prototype.hasOwnProperty.call(FEATURE_DEFAULTS, key)) {
      throw new ConfigValidationError('UNKNOWN_SETTING', `Unknown setting: ${key}`);
    }
    if (typeof value !== 'boolean') throw new ConfigValidationError('INVALID_SETTING_VALUE', `${key} must be a boolean`);
    nextFeatures[key] = value;
    changed = true;
  }
  if (!changed) throw new ConfigValidationError('EMPTY_SETTINGS_PATCH', 'At least one setting is required');

  // Preserve forward-compatible top-level fields while normalizing the fields
  // this version owns.
  return {
    ...(isRecord(rawCurrent) ? rawCurrent : {}),
    schemaVersion: CONFIG_SCHEMA_VERSION,
    features: nextFeatures,
  };
}
