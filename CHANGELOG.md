# Changelog

## [1.0.5] - 2026-12-30

### Fixed

- `engines.dsh` is now the compatible range `^0.4.0-rc.1` instead of the exact version `0.4.0-rc.1`. DSH `0.4.0-rc.2` and later `0.4.x` releases (including prereleases) load the plugin without waiting for a plugin republish; a breaking `0.5.0` release is still rejected by the package engine gate until it is verified.
- Verified on Windows 11 x64 with the complete real-host test suite against DSH `0.4.0-rc.2`. The installed upgrade guides contain no `v0.4.0-rc.1` directory, and the `v0.4.0-rc.2` guide only changes POSIX new-text-file permissions; no plugin surface used here changed.
- The duplicate exact-version runtime check was removed: DSH's package engine gate owns version compatibility, and optional capabilities (official PowerShell executor, configuration editor) are still detected and degraded independently at runtime.

### Changed

- Host status now reports the declared range (`dsh.supported`), the last fully verified version (`dsh.verified`), the running version (`dsh.actual`) and whether it is the verified one (`dsh.actualIsVerified`). The settings page shows all three and warns when a running version is inside the range but not the verified baseline.
- Release, status and real-host tests read the plugin and running DSH versions instead of hardcoding `0.4.0-rc.1`, so the next in-range DSH update does not fail the test suite for the wrong reason.

### Notes

- No configuration schema, user-facing feature or data migration changed.

## [1.0.4] - 2026-12-28

### Changed

- PowerShell executor validation results are now cached by executable identity: canonical path plus size and mtime for ordinary files, and lstat plus readlink target for Windows App Execution Aliases. Explicit status refresh, manual validation and apply always revalidate; transient failures are retried rather than cached.
- Node version validation uses the same identity-based cache for the current Node and a configured backup Node, avoiding repeated `node --version` process starts while preserving freshness when the executable changes. Explicit Node refresh bypasses the cache.
- No configuration schema or user-facing feature changed. Existing settings, Python UTF-8 policy, encoding protection behavior, guidance, Node/nvm discovery and PowerShell takeover behavior are preserved.

## [1.0.3] - 2026-12-28

### Fixed

- DeepSeek Harness `0.4.0-rc.1` is now declared supported and verified on Windows 11 x64 by the complete real-host test suite. `1.0.2` declared only `0.3.0-rc.5`, so DSH `0.4.0-rc.1` refused to load the bundle with `incompatible-version`.
- Reviewed the DSH `0.4.0-rc.1` release notes and the `v0.4.0-alpha.1` through `v0.4.0-alpha.3` upgrade guides. The plugin does not use the changed or removed agent, timer, Forge, session search, LLM type-map, PTC or tool-registry surfaces; it uses no boolean `ctx.on()` shorthand. The `configEditor`, official `pwsh-sandbox` executor (`pwshPath`), `webServer` routes, tool hooks, system-prompt sections and Client settings/locale slots it relies on remain compatible.

### Changed

- Compacted the injected Node/nvm summary to list competing installation directories instead of every same-directory extension variant; the settings page still shows the full candidate list.
- Node observations are cached for 30 seconds, and only a local `pwsh` command likely to change Node/nvm/PATH forces a fresh probe; ordinary tool calls no longer block on the probe.
- Status requests probe Node and PowerShell in parallel, and the read-time encoding preflight now uses asynchronous file I/O so large reads do not block the Host event loop.
- No configuration schema or user-facing feature changed. Existing settings, Python UTF-8 policy, encoding protection behavior, guidance and PowerShell takeover behavior are preserved.

## [1.0.2] - 2026-12-24

### Fixed

- The package engine gate now declares DeepSeek Harness `0.3.0-rc.5`, verified on Windows 11 x64 by the complete real-host test suite. `1.0.1` declared only `0.3.0-rc.4`, so DSH `0.3.0-rc.5` refused to load it with `incompatible-version`.
- No plugin feature or configuration schema changed. Existing settings, Python UTF-8 policy, encoding protection, guidance, Node/nvm discovery and PowerShell takeover behavior are unchanged.
- DSH `0.3.0-rc.5` ships no plugin-surface upgrade guides for `0.3.0-rc.4`; its own changes are limited to the `pwsh` tool accepting an omitted `description` during execution and its status display after a foreground command moves to the background.

## [1.0.1] - 2026-12-24

### Fixed

- Mutation routes now accept requests forwarded by DSH Desktop. DSH Desktop serves its UI from `dsh-app://app` and forwards requests with the loopback Host and authenticated session cookie after removing `Origin`, `Host` and Fetch-Metadata headers; the plugin now follows DSH's local request trust fence and accepts a missing `Origin` for loopback requests.
- Cross-site markers, mismatched or opaque Origins, non-http(s) Origins and non-loopback Hosts remain refused.
- Added unit coverage and real-host regressions for the DSH Desktop forwarded-request case.

## [1.0.0] - 2026-12-22

First verified Windows release for DeepSeek Harness `0.3.0-rc.4`.

### Added

- Installable Host/Client bundle with a dedicated **Settings → Windows development environment** page.
- Python UTF-8 policy for new DSH child processes, with explicit external-value protection and ownership-safe cleanup.
- Local `read` preflight for selected line ranges that rejects confirmed non-UTF-8 input, plus advisory warnings for replacement characters and high-confidence mojibake in `read`/`pwsh` results without changing their outcome.
- Short development guidance and a dynamic compact Node/nvm summary injected through DSH system-prompt sections.
- Node/nvm discovery with nvm-windows link facts, PATH precedence, real versions, and a validated optional backup `node.exe`.
- PowerShell actual-path/version/source display, candidate discovery, fixed-argument real-executable validation, and manual candidate reporting.
- Explicit PowerShell takeover through DSH's configuration service: effective/waiting/invalid/external-modified states, restoration of the pre-takeover official value or automatic resolution, and ownership detection after restart.
- Versioned configuration with unversioned/v0 migration, explicit defaults, and visible validation errors instead of silent intent changes.

### Lifecycle and safety

- Disabling or uninstalling removes automatic runtime effects: Python environment lease, tool hooks, prompt sections and observations.
- A PowerShell path explicitly saved to official DSH configuration is not undone by disabling or uninstalling the plugin.
- Plugin configuration records intent and ownership only; observed paths, versions, links, candidates and errors are not persisted as settings.
- All tests use disposable DSH profiles and temporary fixtures; they do not modify the desktop profile, nvm, PATH, or installation files.

### Verified baseline

See [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md) for the exact verified Windows, DSH, Node and PowerShell versions, test entry points and known limits.

### Known limitations

- Only Windows and DSH `0.3.0-rc.4` are declared supported. Other DSH versions are rejected by the package engine gate until the documented upgrade verification passes.
- Python guarantees cover new child processes that inherit the DSH environment and do not explicitly override encoding.
- Encoding protection recognizes confirmed invalid UTF-8 and high-confidence garbled signals; text already misdecoded into valid characters cannot always be detected from bytes alone.
- PowerShell takeover is optional and requires the verified official `pwsh-sandbox` executor and its configuration field. Without that capability, detection and validation remain available and takeover is reported unavailable.
- There is no arbitrary prompt/rule editor by design.
