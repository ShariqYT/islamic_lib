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

- `msi\IslamicLib_<version>_x64_en-US.msi` → `dist-releases\IslamicLib-Windows.msi`
- `nsis\IslamicLib_<version>_x64-setup.exe` → `dist-releases\IslamicLib-Windows-Setup.exe`

**Android (on a machine with the Android SDK):**

```bat
apps\mobile-rn\build-android-release.bat
```

Produces `app-release.apk` → `dist-releases\IslamicLib-Android-latest.apk`. The build checks that the generated native project's version and versionCode match `app.json`.

The stable filenames in `dist-releases` are overwritten by subsequent successful builds. Each builder records the app version in its own marker; the local publisher requires both markers to match the release version. A marker only records the successful build version, not artifact integrity or signing. The operating system still controls installation.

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

Both builders stage the three installers in `dist-releases\`; no manual copying is needed. `publish-release.bat` uploads `latest.json` with the release notes and then finalizes it using the published release metadata.

**Or let CI build them:** publishing the release triggers
`.github/workflows/native-apps.yml`; its `check` job skips any platform whose
installers are already attached, native builds are skipped. The finalization job still runs to publish the manifest and clean older assets.

> **Check CI billing first.** GitHub Actions does not start jobs on an account
> with a failed payment or a spent-included-minutes spending limit — the v1.0.0
> run failed with *“The job was not started because recent account payments
> have failed or your spending limit needs to be increased.”* When that happens
> the workflow cannot build anything, so build locally with the two scripts
> above and publish with `publish-release.bat`.

## Download count protection

The publisher saves GitHub installer download counts in MongoDB before replacing any assets, and the cleanup script refreshes each installer count immediately before deletion. If the snapshot or database fails, the publisher/cleanup stops rather than deleting the affected assets. The database must be the **same one used by the website**:

- Local Windows publishing: install the root dependencies and set `MONGODB_URI` in the environment or your ignored `.env.local` (never commit it).
- GitHub Actions publishing: configure `MONGODB_URI` as a repository Actions secret. The workflow fails closed if it is missing or unreachable.

After deploying the statistics feature, use **Refresh download counts** on the admin dashboard once to capture existing assets, then verify the counts on the home page. The daily download-count sync also snapshots them when configured. Counts saved by asset ID remain in the database after deletion or replacement and are not counted twice. Back up the database as usual; losing the database loses the saved history.

Deleting or replacing an asset or release directly in GitHub bypasses these safeguards. In that case only the last successful snapshot survives; downloads between that snapshot and manual deletion cannot be recovered. Counts for assets deleted before snapshotting began cannot be reconstructed. Downloads may arrive between a final API read and deletion, so even guarded deletion cannot guarantee the exact last increment. Counts reflect downloads, not installations or unique people.

## 3. Publish

**Locally, zero Actions minutes:**

```bat
publish-release.bat 1.1.0
```

It:

1. reads the installers from `dist-releases\`;
2. rewrites `public\releases\latest.json`;
3. creates (or updates) `vX.Y.Z`, marks it *latest*, and applies
   `RELEASE_NOTES_v<version>.md` (the publisher stops if the file is missing or fails its format check);
4. runs `scripts/finalize-release.cjs`, which requires the latest stable release, three nonempty installers and valid release notes, snapshots counts, uploads `latest.json` containing the actual published notes, then deletes assets from earlier published releases. Tags and release entries are retained.

If any required installer is missing from the latest release, cleanup fails and **leaves older releases untouched**. The publisher does not substitute a debug APK. Build and test all three installers and `latest.json` before publishing.

**After publishing manually with `gh release create`:** the `gh` command alone does not delete older assets. Run the finalizer from a checkout containing this script:

```bat
node scripts\finalize-release.cjs vX.Y.Z
```

It uses the published release's actual notes and publication time. It stops if the latest release, installers, notes, database snapshot, or manifest upload cannot be verified. A failed cleanup can leave some older assets already removed; review the output before retrying. If GitHub Actions are enabled and configured, the release workflow also runs finalization; a manual `gh` release alone cannot guarantee that a disabled or failed workflow will run.

**Through CI:** create the release yourself (GitHub UI or `gh release create
vX.Y.Z --notes-file RELEASE_NOTES_vX.Y.Z.md`) and the workflow attaches the
installers it builds. Its final step runs the same stale-asset cleanup, verifying GitHub’s latest stable release and all three required nonempty installers and `latest.json` before deleting earlier assets.

## 4. Verify

```bash
gh release view v1.1.0 --json assets --jq '.assets[].name'
# IslamicLib-Windows-Setup.exe, IslamicLib-Windows.msi,
# IslamicLib-Android-latest.apk, latest.json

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
