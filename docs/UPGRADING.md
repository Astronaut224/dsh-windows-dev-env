# Upgrading and verifying a new DSH version

The declared DSH compatibility range is `package.json` → `engines.dsh` = `^0.4.0-rc.1` (all `0.4.x` releases, including prereleases). `src/constants.js` records the same range and the last fully verified version (`VERIFIED_DSH_VERSION`). DSH enforces the range against the running version. Inside the range the plugin keeps loading across DSH updates; widen the range (for example to `0.5.x`) only after the contract and lifecycle checks below pass on a real host.

## User upgrades

1. Update DSH. Within the declared `0.4.x` range the plugin keeps loading without a plugin update; a version outside the range is rejected by the package engine gate rather than loaded with partial behavior. The settings page marks a running version that has not completed full regression verification.
2. Existing unversioned or `schemaVersion: 0` plugin configuration is migrated to schema `1`; missing fields take documented defaults. Explicit feature choices, Node backup path, PowerShell mode and ownership/original-value records are preserved.
3. If a configuration value cannot be parsed, the settings page shows the configuration warning; the invalid value is not silently reinterpreted as a different user choice.
4. After upgrading, open **Settings → Windows development environment** and check the request/fact/effective sections. If a previously saved PowerShell path is reported invalid or externally modified, the plugin keeps the specified intent and does not silently switch to following.
5. Removing the plugin does not undo an explicitly saved official PowerShell `pwshPath`. Use the page's explicit **Switch back to following DSH** action first if the original official value or automatic resolution is desired.

## Maintainer checklist for a new DSH version

1. **Work in a disposable profile.** Install the candidate DSH build and this repository into a temporary `DSH_HOME`; never use the desktop profile as the verification target.
2. **Inspect public contracts first.** Recheck the public configuration editor, official PowerShell executor shape, tool hooks, prompt sections and settings slot used by the plugin. Do not replace them with private imports or direct profile-file edits to make tests pass.
3. **Run the complete gate on the candidate host.**

   ```powershell
   npm run check
   npm run test:all
   npm run test:compat
   npm run pack:check
   ```

4. **Confirm the required real behaviors:** settings section and authenticated routes; Python child-process UTF-8 and cleanup; UTF-8 read rejection/warnings; Node/nvm facts, backup validation and prompt summary; guidance on/off; PowerShell actual-path display and manual validation; takeover write, effective confirmation, invalid path, external modification, restore, restart and uninstall retention.
5. **Only after every check passes:** update `src/constants.js` `VERIFIED_DSH_VERSION` and the compatibility baseline table. If the new release is outside the declared range, also widen `package.json` `engines.dsh` and `src/constants.js` `SUPPORTED_DSH_RANGE`. Keep the old version in the release notes if useful, but declare only versions with passing evidence.
6. **If any check fails:** keep the range unchanged, document the failing public contract and do not release a wider support claim. Optional official PowerShell capability may be reported unavailable with a reason, but Python, encoding protection, guidance, Node discovery and settings must still work independently.
7. **Publish:** bump the plugin version and `CHANGELOG.md`, inspect `npm pack --dry-run` or the packed file list, then tag the verified commit. Do not claim arbitrary future DSH compatibility.

## Configuration migration rules

- Current schema: `1`.
- Missing fields use `defaultConfig()` values; an explicit `false`, path or ownership record is never replaced by a default.
- Unversioned configuration and `schemaVersion: 0` migrate to `1` by adding the version envelope; unknown future versions are reported with `UNSUPPORTED_CONFIG_VERSION` and are not silently rewritten.
- A future schema change must add an explicit migration in `src/config.js`, a fixture in `tests/unit/config.test.js`, and a real-host upgrade path. Never reinterpret an invalid value as a different mode or path.
- Observed facts (actual paths, versions, links, candidates and errors) are not persisted as configuration; only intent and ownership/original-value markers are.

## Related documents

- [Compatibility baseline](COMPATIBILITY.md)
- [Release notes](../CHANGELOG.md)
- [Feature specification](SPEC.md)
