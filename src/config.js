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
  return {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    features: { ...FEATURE_DEFAULTS },
    node: { backupPath: null },
    powershell: { mode: 'follow', ownedPath: null, originalPath: null, originalWasSet: false },
  };
}

/**
 * Bring old/unversioned configuration to the current schema before validation.
 * Migrations only add structure or defaults; they never flip an explicit user
 * value. Unknown future versions are left untouched and reported by normalize.
 */
export function migrateConfig(raw) {
  const migrations = [];
  if (!isRecord(raw)) return { raw, migrations };
  if (raw.schemaVersion === undefined || raw.schemaVersion === 0) {
    migrations.push({ from: raw.schemaVersion ?? 0, to: CONFIG_SCHEMA_VERSION });
    return { raw: { ...raw, schemaVersion: CONFIG_SCHEMA_VERSION }, migrations };
  }
  return { raw, migrations };
}

/**
 * Missing values mean documented defaults. Malformed values are never treated
 * as a new user preference: they are reported to the caller and to the page.
 */
export function normalizeConfig(raw) {
  const errors = [];
  const config = defaultConfig();
  if (raw === undefined || raw === null) return { config, errors, migrations: [] };
  const migrated = migrateConfig(raw);
  raw = migrated.raw;
  const migrations = migrated.migrations;
  if (!isRecord(raw)) {
    errors.push({ code: 'INVALID_CONFIG', path: '', message: 'Configuration must be an object' });
    return { config, errors, migrations };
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
  if (raw.node !== undefined) {
    if (!isRecord(raw.node)) {
      errors.push({ code: 'INVALID_NODE_CONFIG', path: 'node', message: 'node must be an object' });
    } else if (raw.node.backupPath !== undefined && raw.node.backupPath !== null) {
      if (typeof raw.node.backupPath === 'string' && raw.node.backupPath.trim() !== '') config.node.backupPath = raw.node.backupPath;
      else errors.push({ code: 'INVALID_NODE_BACKUP_PATH', path: 'node.backupPath', message: 'backupPath must be a non-empty string or null' });
    }
  }
  if (raw.powershell !== undefined) {
    if (!isRecord(raw.powershell)) {
      errors.push({ code: 'INVALID_POWERSHELL_CONFIG', path: 'powershell', message: 'powershell must be an object' });
    } else {
      const stored = raw.powershell;
      if (stored.mode !== undefined) {
        if (stored.mode === 'follow' || stored.mode === 'specified') config.powershell.mode = stored.mode;
        else errors.push({ code: 'INVALID_POWERSHELL_MODE', path: 'powershell.mode', message: 'mode must be follow or specified' });
      }
      for (const key of ['ownedPath', 'originalPath']) {
        if (stored[key] === undefined) continue;
        if (stored[key] === null || (typeof stored[key] === 'string' && stored[key].trim() !== '')) config.powershell[key] = stored[key];
        else errors.push({ code: 'INVALID_POWERSHELL_PATH', path: `powershell.${key}`, message: `${key} must be a non-empty string or null` });
      }
      if (stored.originalWasSet !== undefined) {
        if (typeof stored.originalWasSet === 'boolean') config.powershell.originalWasSet = stored.originalWasSet;
        else errors.push({ code: 'INVALID_POWERSHELL_ORIGINAL', path: 'powershell.originalWasSet', message: 'originalWasSet must be a boolean' });
      }
      if (config.powershell.mode === 'specified' && config.powershell.ownedPath === null) {
        errors.push({ code: 'MISSING_POWERSHELL_OWNED_PATH', path: 'powershell.ownedPath', message: 'specified mode requires a recorded ownedPath' });
      }
      if (config.powershell.originalWasSet && config.powershell.originalPath === null) {
        errors.push({ code: 'MISSING_POWERSHELL_ORIGINAL_PATH', path: 'powershell.originalPath', message: 'originalWasSet requires originalPath' });
      }
    }
  }
  return { config, errors, migrations };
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
    node: current.config.node,
    powershell: current.config.powershell,
  };
}

/** Update the user-chosen backup executable. Its path must already be validated. */
export function setNodeBackup(rawCurrent, backupPath) {
  if (backupPath !== null && (typeof backupPath !== 'string' || backupPath.trim() === '')) {
    throw new ConfigValidationError('INVALID_NODE_BACKUP_PATH', 'Node backup path must be a non-empty string or null');
  }
  const current = normalizeConfig(rawCurrent);
  if (current.errors.length > 0) {
    throw new ConfigValidationError('INVALID_CURRENT_CONFIG', `Current configuration is invalid: ${current.errors[0].message}`);
  }
  return {
    ...(isRecord(rawCurrent) ? rawCurrent : {}),
    schemaVersion: CONFIG_SCHEMA_VERSION,
    features: current.config.features,
    node: { ...(isRecord(rawCurrent?.node) ? rawCurrent.node : {}), backupPath },
    powershell: current.config.powershell,
  };
}

/** Persist the user's PowerShell control intent and ownership marker. */
export function setPowerShellIntent(rawCurrent, intent) {
  if (!isRecord(intent)) throw new ConfigValidationError('INVALID_POWERSHELL_INTENT', 'PowerShell intent must be an object');
  if (intent.mode !== 'follow' && intent.mode !== 'specified') {
    throw new ConfigValidationError('INVALID_POWERSHELL_MODE', 'mode must be follow or specified');
  }
  const ownedPath = intent.mode === 'specified' ? intent.ownedPath : null;
  if (intent.mode === 'specified' && (typeof ownedPath !== 'string' || ownedPath.trim() === '')) {
    throw new ConfigValidationError('MISSING_POWERSHELL_OWNED_PATH', 'specified mode requires ownedPath');
  }
  const originalWasSet = intent.originalWasSet === true;
  const originalPath = originalWasSet ? intent.originalPath : null;
  if (originalWasSet && (typeof originalPath !== 'string' || originalPath.trim() === '')) {
    throw new ConfigValidationError('MISSING_POWERSHELL_ORIGINAL_PATH', 'originalWasSet requires originalPath');
  }
  const current = normalizeConfig(rawCurrent);
  if (current.errors.length > 0) {
    throw new ConfigValidationError('INVALID_CURRENT_CONFIG', `Current configuration is invalid: ${current.errors[0].message}`);
  }
  return {
    ...(isRecord(rawCurrent) ? rawCurrent : {}),
    schemaVersion: CONFIG_SCHEMA_VERSION,
    features: current.config.features,
    node: current.config.node,
    powershell: { mode: intent.mode, ownedPath, originalPath, originalWasSet },
  };
}
