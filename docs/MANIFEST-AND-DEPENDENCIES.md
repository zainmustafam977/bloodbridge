# BloodBridge — Merged-manifest and dependency verification note (RB-030)

Recorded 2027-01-01 (round-2 packet 3), by source inspection in this
workspace. A true merged manifest is produced by the Android Gradle
build (`processDebugMainManifest` / `processReleaseMainManifest`
outputs); no Java/Android SDK exists in this environment, so the
merged result below is derived from every contributing source
manifest, not from a built APK. Re-verify against the merged output
on the owner's Windows build before any distribution claim.

## Permissions by source manifest

| Source | Permissions declared |
|---|---|
| `android/app/src/main/AndroidManifest.xml` (release + debug base) | **None.** No `INTERNET`, no location/contacts/SMS. `allowBackup="false"`, `supportsRtl="true"`, single exported launcher activity. `usesCleartextTraffic` is a manifest placeholder (`${usesCleartextTraffic}` from the RN template build config), not a permission. |
| `android/app/src/debug/AndroidManifest.xml` (debug only) | `android.permission.INTERNET` — Metro dev-bundle loading only (BB-018). |
| `react-native` library (`ReactAndroid/src/main`) | None found by grep of its main manifest. |
| `react-native` library (`ReactAndroid/src/debug`, debug only) | `SYSTEM_ALERT_WINDOW`, `ACCESS_LOCAL_NETWORK` (dev overlay / dev-server discovery). |
| `react-native-screens`, `react-native-safe-area-context`, `react-native-svg`, `@react-native-async-storage/async-storage` (main manifests) | No `uses-permission` entries found by grep. |

Derived merged result: **release = zero permissions**; debug =
`INTERNET` + `SYSTEM_ALERT_WINDOW` + `ACCESS_LOCAL_NETWORK` (all
dev-only). The app's only external action remains the `tel:` dialer
intent, which needs no permission. If a future dependency adds a
permission, this note and the release claim must be re-derived from
the actual merged manifest, not assumed.

## Dependency inventory (package.json, exact as recorded)

Runtime (9): `@react-native-async-storage/async-storage ^3.2.1`,
`@react-navigation/bottom-tabs ^7.24.0`, `@react-navigation/native
^7.5.5`, `@react-navigation/native-stack ^7.22.0`, `react 19.3.0`,
`react-native 0.89.1`, `react-native-safe-area-context ^5.5.2`
(installed 5.11.1), `react-native-screens ^4.31.0` (installed
4.31.0), `react-native-svg ^15.16.2` (installed 15.16.2).

Dev (18): Babel core/preset-env/runtime, `@react-native-community/cli
21.1.2`, RN 0.89.1 babel/eslint/jest/metro/typescript presets,
`@types/jest`, `@types/react`, `@types/react-test-renderer`,
`eslint ^8.19.0`, `jest ^29.6.3`, `prettier 2.8.8`,
`react-test-renderer 19.3.0`, `typescript ^6.0.3`.

`package-lock.json`: lockfileVersion 3, 896 package entries — the
lockfile, not the `^` ranges, is what `npm ci` (local and CI)
installs. No new dependency was added by round-2 packet 3 (backup
import is paste-based precisely to avoid a file-picker dependency).

## Vulnerability audit — honest limit

`npm audit` was run 2027-01-01 in this workspace and **could not
complete**: the registry audit endpoint returned `403 Forbidden …
policy_denied` (managed-registry policy), so no advisory result —
clean or otherwise — is claimed. No network installs were performed.
Unblock: run `npm audit` (and `npm audit --omit=dev` for the runtime
tree) on a networked machine / in CI after the approved push, record
the result here, and triage anything above low before distribution.
Until then the dependency risk position is "inventory known, advisory
status unverified", not "audited clean".

## RC-015 re-verification (2027-01-01, round-3 packet 3)

Manifest permissions re-derived by fresh grep of every contributing
source manifest, same result as above: app `main` = **zero
permissions** (`allowBackup="false"`, single exported launcher
activity); app `debug` = `INTERNET` only; `react-native`
`ReactAndroid/src/main` = none, its `src/debug` and
`src/debugOptimized` = `SYSTEM_ALERT_WINDOW` +
`ACCESS_LOCAL_NETWORK`; `react-native-screens`,
`react-native-safe-area-context`, `react-native-svg` and
`@react-native-async-storage/async-storage` main manifests = no
`uses-permission` entries; `@react-navigation/*` ship no Android
native code. Derived merged result unchanged: **release = zero
permissions**, debug = the three dev-only permissions above. Still
source-derived, not a built merged manifest (no Android SDK here);
re-verify on the owner's build / CI `processReleaseMainManifest`
output before any distribution claim.

Dependency inventory re-checked exactly: 9 runtime + 18 dev
dependencies (`npm ls --depth=0`, all installed, no missing/extraneous
reported); installed runtime versions: async-storage 3.2.1,
bottom-tabs 7.24.0, native 7.5.5, native-stack 7.22.0, react 19.3.0,
react-native 0.89.1, safe-area-context 5.11.1, screens 4.31.0,
svg 15.16.2. `package-lock.json` lockfileVersion 3, 896 package
entries.

Vulnerability audit — **BLOCKED, exact proof**: `npm audit` and
`npm audit --omit=dev` were both run 2027-01-01 and both failed
identically (exit 1):

```
npm warn audit 403 Forbidden - POST https://registry.npmjs.org/-/npm/v1/security/audits/quick - policy_denied
{ detail: 'POST /-/npm/v1/security/audits/quick not permitted by policy',
  error: 'policy_denied',
  policy: 'zz_managed_internal_spaces_package_registries',
  rule: 'POST /-/npm/v1/security/audits/quick' }
npm error audit endpoint returned an error
```

The managed-registry policy in this environment denies the audit
endpoint, so **no advisory result — clean or otherwise — is claimed**
and no workaround registry was used to circumvent the policy.
Unblock: run `npm audit` + `npm audit --omit=dev` on the owner's
networked machine or in CI after the approved push (RD-031), record
the exact counts here, triage anything above low before
distribution. Until then: "inventory known, advisory status
unverified", not "audited clean".

## RD-015 audit gate + triage policy (2027-01-01, round-4 packet 3)

CI now enforces this policy in `.github/workflows/ci.yml` (quality
job, after `npm ci`): a non-blocking full `npm audit` report step,
then a blocking gate `npm audit --audit-level=high`. Critical/high
advisories fail the build and are fixed by a reviewed lockfile
update — never `npm audit fix --force` blindly. Moderate/low
advisories do not auto-block; each is recorded here with
reachability (runtime vs dev-only) and either fixed or accepted
with a dated rationale, re-checked on the next dependency change.
If the audit endpoint errors, the gate fails closed: advisory
status unknown, never "audited clean".

Local re-check for RD-015 (one attempt, 2027-01-01):
`npm audit --audit-level=high` still fails with the same
`403 Forbidden … policy_denied` on
`POST /-/npm/v1/security/audits/quick` (exit 1) in this workspace.
No workaround registry was used. The first real audit result will
be the CI gate after the approved push (RD-031); until then the
position remains "inventory known, advisory status unverified".

The same CI job asserts the `docs/PERFORMANCE.md` P-1 bundle
budget: production Android JS bundle ≤ 3.2 MiB (3,355,443 B).
Locally re-measured for RD-015: `npm run bundle:android` exit 0,
bundle 3,060,103 B (2.918 MiB) — within the ceiling the CI step
asserts.

## RD-016 packageManager pin + install-script gate (2027-01-01)

`package.json` now pins `"packageManager": "npm@10.9.4"` — the exact
version verified locally (`npm --version` → 10.9.4, Node v24.22.1 in
this workspace; CI uses Node 22, whose bundled npm is the 10.9.x
line). Bump the pin deliberately with the lockfile, not by drift.

Install scripts are gated by the repo `.npmrc`
(`ignore-scripts=true`), which both local installs and CI `npm ci`
inherit; CI additionally asserts the gate line exists before
installing, so removing it fails loudly. Evidence it does not break
this app: `package-lock.json` (896 entries) has exactly one
`hasInstallScript` package — `fsevents 2.3.3`, optional and
macOS-only (not built on Windows/Linux; Metro/Jest fall back
without it). No root `prepare`/`preinstall`/`postinstall` script
exists. `npm run` scripts are unaffected by `ignore-scripts`
(verified in a scratch project and by the packet-3 test/typecheck/
lint/bundle runs with the gate in place). A fresh `npm ci` was NOT
run locally to prove the install path end-to-end: this workspace's
registry policy blocks audit and no network install was attempted
against the working `node_modules`; the first clean-room proof is
CI `npm ci` after the approved push (RD-031), or the owner's
Windows `npm install`.

Allowlist procedure if a future dependency genuinely needs its
install script: record the package + why here, then rebuild only
that package explicitly
(`npm rebuild <package> --ignore-scripts=false`). Never delete or
globally flip the `.npmrc` gate to make an install "just work".

## First real CI audit result + resolution (2027-01-02)

The first CI run (PR #1, branch `feat/full-tree-ci-appetize`) produced
the first real `npm audit` result, exactly as RD-015 predicted. The
blocking gate `npm audit --audit-level=high` **failed**: 4
vulnerabilities (2 moderate, 2 high), all in one transitive chain —
`react-native-svg@15.16.2 > css-select@5.2.2 > domutils@3.2.2` —
with 6 high GHSA advisories against `domutils <=4.0.2`. npm's
suggested fix was a breaking downgrade to `react-native-svg@10`,
rejected: 15.16.2 is already the latest release, and downgrading a
runtime dependency five majors to satisfy a transitive advisory is
worse than the advisory.

Resolution (reviewed lockfile update, per policy — no
`npm audit fix --force`): `package.json` now carries

```json
"overrides": { "css-select": "^7.0.0", "domutils": "^4.2.0" }
```

Lockfile proof (`npm ls`): `react-native-svg@15.16.2 >
css-select@7.0.0 overridden > domutils@4.2.0 overridden` — outside
the vulnerable `<=4.0.2` range. Reachability: this app imports only
`Svg`, `Circle`, `Path` from `react-native-svg`
(`src/components/ui.tsx`); `css-select` is used only by the
library's `SvgCss`/`inlineStyles` module, which is not in the main
entry and not imported here. Both overridden packages are ESM-only
at these majors, which is another reason the unused-module fact
matters; if `SvgCss` is ever adopted, re-verify Metro bundling of
that path first. Post-override verification 2027-01-02: tests
348/348 (34 suites), typecheck clean, lint clean, production Android
bundle 3,060,103 B (unchanged size, within the 3,355,443 B P-1
ceiling).

Moderate vulnerabilities (2, per RD-015 record-here policy): they
were reported in the same first-CI audit run; the excerpt available
locally does not name them separately from the domutils chain
above. They are not auto-blocking. Status: recorded, presumed
covered by the same override if chain-related, to be confirmed by
name from the next CI full-report step output and updated here with
reachability + fix/accept rationale. Until that confirmation, do
not describe the tree as audited clean.

Local limit unchanged: `npm audit` in this workspace still returns
`403 policy_denied`, so the override is proven by lockfile versions
+ `npm ls`, not by a local audit pass. The confirming proof is the
next CI gate run.
