# Releasing IslamicLib

Two ways to publish a release. Both end with the same state: one GitHub Release
tagged `vX.Y.Z` carrying the Windows installers, the Android APK and
`latest.json`, with **older published releases stripped of their assets**, but only after the latest release has all three installers and `latest.json`.

You are right that the installers must be built before a release: GitHub does
not build them for you unless you let the `native-apps` workflow do it.

---

## 1. Bump the version (this repo)

Every place the version lives:

| File | Field |
| --- | --- |
| `package.json` | `version` |
| `apps/desktop/package.json` | `version` |
| `apps/desktop/src-tauri/tauri.conf.json` | `version` |
| `apps/desktop/src-tauri/Cargo.toml` | `version` |
| `apps/desktop/src/lib/version.ts` | `APP_VERSION` |
| `apps/mobile-rn/package.json` | `version` |
| `apps/mobile-rn/app.json` | `expo.version` (and bump `android.versionCode`) |
| `apps/mobile-rn/src/updater.ts` | `APP_VERSION` |
| `lib/releases.ts` | `FALLBACK_RELEASE_VERSION` |
| `public/releases/latest.json` | `version`, `tagName`, `name`, `notes` |

Add `RELEASE_NOTES_v<version>.md` at the repo root — both release paths pick it
up automatically.

## 2. Build the installers

**Windows (on a Windows machine, recommended):**

```bat
apps\desktop\build-windows.bat
```

Produces, in `apps/desktop/src-tauri/target/release/bundle/`:

- `msi\IslamicLib_<version>_x64_en-US.msi` → staged with the same versioned filename
- `nsis\IslamicLib_<version>_x64-setup.exe` → staged with the same versioned filename

**Android (on a machine with the Android SDK):**

```bat
apps\mobile-rn\build-android-release.bat
```

Produces `app-release.apk` → stage as `IslamicLib-Android-v<version>.apk`. The build checks that the generated native project's version and versionCode match `app.json`.

Versioned installers and fixed-name compatibility copies are uploaded to GitHub. The fixed names let older updaters find the files; the operating system still controls installation. The fixed-name copies are staged in a temporary folder, not in `dist-releases`.

If `android/` already exists, configuration changes such as the new orientation
setting are not applied automatically by the build script. Back up any manual
native edits, then run `cd apps\mobile-rn` and
`npx expo prebuild --platform android --no-install` before rebuilding. Do not use
`--clean` unless you have backed up any native changes.

Pull the latest packages before the first build after a dependency change.
`expo-location` and `expo-sensors` are declared as `app.json` config plugins, so
a `node_modules` without them fails Gradle's `createReleaseExpoConfig` task with
`PluginError: Failed to resolve plugin for module "expo-location"`. The build
script now checks this up front and stops with the fix:

```bat
cd apps\mobile-rn && npm install
```

Keep `package-lock.json` and never install with pnpm or yarn here: the lockfile
is what pins `react-native-reanimated` 4.8.1 with `react-native-worklets` 0.13.2.

Copy all three (plus `latest.json`) into `dist-releases\` at the repo root.
`publish-release.bat` reads exactly that folder.

**Or let CI build them:** publishing the release triggers
`.github/workflows/native-apps.yml`; its `check` job skips any platform whose
installer is already attached, so attach them locally and CI stays idle.

> **Check CI billing first.** GitHub Actions does not start jobs on an account
> with a failed payment or a spent-included-minutes spending limit — the v1.0.0
> run failed with *“The job was not started because recent account payments
> have failed or your spending limit needs to be increased.”* When that happens
> the workflow cannot build anything, so build locally with the two scripts
> above and publish with `publish-release.bat`.

## 3. Publish

**Locally, zero Actions minutes:**

```bat
publish-release.bat 1.1.0
```

It:

1. reads the installers from `dist-releases\`;
2. rewrites `public\releases\latest.json`;
3. creates (or updates) `vX.Y.Z`, marks it *latest*, and applies
   `RELEASE_NOTES_v<version>.md` (`--generate-notes` when the notes file is
   missing, so a release never ships without Release Notes);
4. **only then** deletes assets from earlier published releases, provided GitHub confirms this is the latest stable release and all three named installers and `latest.json` are uploaded and nonempty. Tags and release entries are retained.

If any required installer is missing from the latest release, cleanup fails and **leaves older releases untouched**. The publisher does not substitute a debug APK. Build and test all three installers and `latest.json` before publishing.

**Through CI:** create the release yourself (GitHub UI or `gh release create
vX.Y.Z --notes-file RELEASE_NOTES_vX.Y.Z.md`) and the workflow attaches the
installers it builds. Its final step runs the same stale-asset cleanup, verifying GitHub’s latest stable release and all three required nonempty installers and `latest.json` before deleting earlier assets.

## 4. Verify

```bash
gh release view v1.1.0 --json assets --jq '.assets[].name'
# IslamicLib_1.1.0_x64-setup.exe, IslamicLib_1.1.0_x64_en-US.msi,
# IslamicLib-Android-v1.1.0.apk, latest.json

gh release view v1.0.0 --json assets --jq '.assets[].name'
# expected: (no installer assets)

curl -s "https://islamiclib.vercel.app/api/releases/download/windows-msi?format=json"
# {"ok":true,"url":"..."}  — or a 404/409/503 with a reason, never a dead link
```

The website `/app` page and both in-app update checkers read the newest release
automatically; nothing else needs publishing.

## 5. Notes on older releases

Deleting a release's assets does **not** delete the tag or the release entry, so
notes, source archives and links stay valid — only the (large) binaries move to
the newest tag. If you ever must keep a historical build available, download it
before publishing the next version.
