# Releasing IslamicLib

Two ways to publish a release. Both end with the same state: one GitHub Release
tagged `vX.Y.Z` carrying the Windows installers, the Android APK and
`latest.json`, with **older published releases stripped of their assets**, but only after the latest release has all three installers and `latest.json`.

Build the installers before publishing. CI can build Windows, but it does not build or sign the active Android app.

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
| `apps/mobile/package.json` and `package-lock.json` | `version` |
| `apps/mobile/src-tauri/tauri.conf.json` and `Cargo.toml` | `version` |
| `apps/mobile/src-tauri/Cargo.lock` | mobile package version |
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

**Android (on a Windows machine with Android SDK/NDK):**

Configure signing and prerequisites as documented in [`apps/mobile/README.md`](../apps/mobile/README.md), then run:

```bat
apps\mobile\build-android-release.bat
```

This builds and signs the active Tauri app and stages `IslamicLib-Tauri-Android-latest.apk` and `IslamicLib-Tauri-Android-v<version>-arm64.apk` in `dist-releases`. It writes `tauri-android-build-version.txt`; the publisher also checks the Windows marker. These markers are not proof of artifact integrity or source commit. Never publish a stale build. The Tauri app has a distinct application ID and does not update the old React Native app.

`publish-release.bat` uploads the installers and release manifest with notes, then runs the guarded finalizer. **Finalization removes assets from older published releases** after verification and download-count preservation; review the warning in `RELEASE_COMMANDS.md` first. Android CI no longer builds the obsolete app: attach the locally signed Tauri APK before CI finalization. CI Android signing is not configured.

## Download count protection

The publisher saves GitHub installer download counts in MongoDB before replacing any assets, and the cleanup script refreshes each installer count immediately before deletion. If the snapshot or database fails, the publisher/cleanup stops rather than deleting the affected assets. The database must be the **same one used by the website**:

- Local Windows publishing: install the root dependencies and set `MONGODB_URI` in the environment or your ignored `.env.local` (never commit it).
- GitHub Actions publishing: configure `MONGODB_URI` as a repository Actions secret. The workflow fails closed if it is missing or unreachable.

After deploying the statistics feature, use **Refresh download counts** on the admin dashboard once to capture existing assets, then verify the counts on the home page. No automatic download-count sync is scheduled; invoke its protected route manually when a refresh is needed. Counts saved by asset ID remain in the database after deletion or replacement and are not counted twice. Back up the database as usual; losing the database loses the saved history.

Deleting or replacing an asset or release directly in GitHub bypasses these safeguards. In that case only the last successful snapshot survives; downloads between that snapshot and manual deletion cannot be recovered. Counts for assets deleted before snapshotting began cannot be reconstructed. Downloads may arrive between a final API read and deletion, so even guarded deletion cannot guarantee the exact last increment. Counts reflect downloads, not installations or unique people.

After publishing a new release, use **Refresh release information** on the admin dashboard to expire the cached release metadata. CDN propagation and clients holding previously cached data can delay visibility; confirm the app page and update endpoint afterward.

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

**Through CI:** attach the locally signed Tauri APK when creating the release. The workflow can build and attach missing Windows installers; it does not build Android. Its final step runs the same stale-asset cleanup, verifying GitHub’s latest stable release and all three required nonempty installers and `latest.json` before deleting earlier assets.

## 4. Verify

```bash
gh release view v1.1.0 --json assets --jq '.assets[].name'
# IslamicLib-Windows-Setup.exe, IslamicLib-Windows.msi,
# IslamicLib-Tauri-Android-latest.apk, latest.json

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
