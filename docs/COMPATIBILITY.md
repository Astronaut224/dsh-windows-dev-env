# Compatibility baseline

## Declared support

| Item | Supported / verified |
| --- | --- |
| Plugin version | `dsh-windows-dev-env@1.0.5` |
| DSH | `^0.4.0-rc.1` (`package.json` → `engines.dsh`), i.e. `0.4.x`; last fully verified `0.4.0-rc.2` |
| OS | Windows x64 |
| Node runtime inside DSH host | `v24.22.3` (packaged DSH runtime) |
| Test-runner Node | `v22.22.2` |
| PowerShell for takeover | PowerShell `7.7.1` Core |
| Node/nvm observation | `node` resolved through nvm-windows `nodejs` link, `v22.22.2` |
| Configuration schema | `1` (unversioned/v0 config is migrated to v1) |

This table is a record of the environment in which the release contract tests were run, not a claim about every future Windows or DSH release.

## Verified environment

- Date: 2026-12-30
- OS: Windows 11 Home Chinese, version `10.0.26300`, build `26300`, 64-bit
- DSH: `0.4.0-rc.2` (packaged Electron runtime and CLI)
- DSH host Node: `v24.22.3`
- Normal test-runner Node: `v22.22.2`
- PowerShell Core: `7.7.1`
- Windows PowerShell (used as an explicit incompatible/non-Core fixture): `5.1.26100.10248`
- Plugin package: `dsh-windows-dev-env@1.0.5`

The available upgrade guide directories after `0.3.0-rc.5` (`v0.4.0-alpha.1`, `v0.4.0-alpha.2`, `v0.4.0-alpha.3`) were reviewed; DSH `0.3.0-rc.5` shipped no plugin-surface guide directory. For the `0.4.0-rc.1` → `0.4.0-rc.2` step, the installation ships no `v0.4.0-rc.1` guide directory, so there is no plugin-surface break; the `v0.4.0-rc.2` guide only changes new text-file permissions on POSIX, which this Windows plugin does not use. No surface used by this plugin was removed or renamed: tool hooks, `configEditor`, the official `pwsh-sandbox` executor and its `pwshPath`, `webServer` exact routes, system-prompt sections, and Client settings/locale slots remain in place. The `ctx.on()` boolean shorthand removed in `0.4.0-alpha.1` was not used.

PowerShell executor validation and Node version validation are cached by executable identity for at most five minutes. Explicit refresh, manual validation and apply bypass the cache; changed executable identities revalidate, and transient validation failures are retried rather than cached.

## Repeatable verification entry points

Run from the repository root in a DSH session on Windows:

```powershell
npm run check
npm test
npm run test:integration
npm run test:compat
npm run test:all
npm run pack:check
```

- `check` — syntax check of Host and Client entries.
- `test` — unit rules, configuration/migration, probes and projections.
- `test:integration` — real DSH contract tests using disposable profiles and the current host.
- `test:compat` — release metadata plus the full-feature packed-package lifecycle test (install, all features, remove/re-add, runtime cleanup).
- `test:all` — every unit and integration test; the release gate.
- `pack:check` — inspect the files npm would publish without creating a release.

Tests create a temporary `DSH_HOME`, install through DSH's own plugin command, and start real DSH Web hosts with token authentication. They never edit the desktop profile or the user's nvm/PATH. PowerShell takeover tests additionally use the test-only probe fixture in `tests/fixtures/pwsh-takeover-probe`.

## Contract coverage

| Area | Primary real-host contract |
| --- | --- |
| Install, settings section, authenticated Host routes, GET-only status | `tests/integration/host-contract.test.js` |
| Python UTF-8 policy, external values, settings persistence and cleanup | `tests/integration/host-contract.test.js` |
| Read rejection, warning annotation and toggle | `tests/integration/encoding-tools.test.js` |
| Node/nvm facts, backup validation and restart persistence | `tests/integration/node-environment.test.js` |
| Guidance and dynamic Node summary in assembled prompts | `tests/integration/guidance-prompt.test.js` |
| PowerShell facts, non-7 display and manual validation | `tests/integration/powershell-display.test.js` |
| PowerShell takeover, external modification, invalid saved path, restore, restart and uninstall retention | `tests/integration/powershell-takeover.test.js` |
| Packed version install, all features together, disable/uninstall runtime cleanup, re-enable | `tests/integration/release-lifecycle.test.js` |
| Configuration migration, missing fields and explicit-intent preservation | `tests/unit/config.test.js`, `tests/unit/release.test.js` |

## Capability degradation

- If the official `pwsh-sandbox` executor or its `pwshPath` field cannot be confirmed, status reports PowerShell takeover as unsupported/unavailable with a reason. Detection, manual validation, Python policy, encoding protection and guidance remain independent.
- On a profile without the optional PowerShell integration, no setting is reported as applied or taken over.
- DSH versions outside the declared `^0.4.0-rc.1` range are rejected by the package engine gate. Versions inside the range load; if an optional official executor or configuration field cannot be confirmed, only that capability degrades. In-range versions other than the last verified baseline are marked unverified in the settings page rather than refused.

## Known limits

- Windows on ARM, other Windows builds, non-x64 hosts and DSH versions outside `^0.4.0-rc.1` (`0.5.0` and later, or anything before `0.4.0-rc.1`) are not declared supported. Versions inside `0.4.x` other than the verified baseline are declared compatible but not individually regression-tested.
- Python guarantees apply to new child processes and do not override explicit command-line/environment/code choices.
- Encoding protection is a byte-level preflight for confirmed invalid UTF-8 plus advisory signals; already-decoded valid mojibake is not guaranteed to be recognized.
- A path can change between validation and use; validation is not an atomic filesystem boundary.
- PowerShell takeover relies on the public `configEditor` and official executor shape; it passed the complete real-host suite on DSH `0.4.0-rc.2`. If a later DSH version changes those surfaces, takeover is reported unavailable and the range must be re-verified.

Upgrade steps are in [UPGRADING.md](UPGRADING.md). Release notes are in [CHANGELOG.md](../CHANGELOG.md).
