# Build and release commands

This guide is for **Windows PowerShell**, run from the repository root. Replace the example version with the next unused version. Commands using `$Version` assume you keep the same PowerShell window open.

## Website setup, development and checks

Requirements: Node.js 22.12+ and pnpm 12. From the repository root, install dependencies and create the local environment file **only if it does not already exist**:

```powershell
node --version
pnpm --version
pnpm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
notepad .env.local
pnpm dev
```

Fill in the services needed for the features you are working on; see `.env.example` and `README.md`. Keep credentials private and never commit `.env.local`. Open the local address printed by the server. Stop it with Ctrl+C.

Run these checks from the repository root:

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm test
pnpm build
pnpm start
```

`pnpm start` serves a previously built production website; stop it with Ctrl+C. For browser tests, install Playwright browsers first and configure the environment described by the tests:

```powershell
pnpm exec playwright install
pnpm test:e2e
```

See `README.md` for desktop and mobile development commands. The mobile project uses its own npm lockfile; do not install it with pnpm.

# Windows and Android release

## 1. Prepare the checkout

Check your changes before switching branches or pulling. Do not discard uncommitted work.

```powershell
git status
git branch --show-current
git log -1 --oneline
gh auth status
gh release list --limit 10
```

If needed, save your work before switching to the intended branch. For example, `git stash push -u -m "work before release"` saves tracked and untracked changes, but **not ignored files** such as `dist-releases` or the generated Android project. Inspect `git stash list` before restoring anything.

For a release from `main`, after your work is safely committed or stashed:

```powershell
git switch main
git pull --ff-only origin main
git status
```

Ensure the release source and notes are actually merged and the working tree is clean. Install the required Node.js, Rust, Android SDK and JDK tools; see `docs/RELEASING.md` and the platform build scripts for prerequisites.

## 2. Choose a version and prepare notes

The following is an **example**, not a command to overwrite an existing release. Check the release list first and choose a version newer than the installed versions.

```powershell
$Version = "1.2.3"
node scripts/bump-version.cjs $Version
```

Create `RELEASE_NOTES_v<version>.md` using `docs/RELEASE_NOTES_TEMPLATE.md`. Write the changes that are actually included; don't reuse old version claims unchanged. Then check the required format:

```powershell
notepad "RELEASE_NOTES_v$Version.md"
node scripts/check-release-notes.cjs $Version
```

The version bump changes website, Windows and Android configuration. Review `git diff` and any lockfile changes; it does **not** update an existing generated Android project's Gradle file. It also changes the local release manifest's version; the publisher fills in the release notes when publishing.

## 3. Check Android native version and signing

If `apps/mobile-rn/android` already exists, back up manual native and signing changes. Compare `apps/mobile-rn/app.json` with `apps/mobile-rn/android/app/build.gradle` in `defaultConfig`:

```powershell
notepad .\apps\mobile-rn\app.json
notepad .\apps\mobile-rn\android\app\build.gradle
Push-Location .\apps\mobile-rn
node .\scripts\verify-native-version.cjs
Pop-Location
```

If verification reports a mismatch, set the generated Gradle `versionName` and `versionCode` to the values from `app.json`, then run the check again. For example, **v1.2.3 uses `versionName "1.2.3"` and `versionCode 10203`**. Do not run a clean prebuild without backing up native changes and the signing configuration.

**Release signing is essential.** Configure the existing production signing key before building; the generated project may otherwise use a debug key. An APK must be signed compatibly with the installed app to update it. Never commit a keystore, password or signing secret, and never share them in chat.

If the build reports stale or missing mobile dependencies, install them in the mobile directory and review the resulting lockfile changes:

```powershell
Push-Location .\apps\mobile-rn
npm install
Pop-Location
```

## 4. Build both platforms

```powershell
.\apps\desktop\build-windows.bat
.\apps\mobile-rn\build-android-release.bat
```

The release builder places these files in `dist-releases` and overwrites those names on later successful builds:

- `IslamicLib-Windows-Setup.exe`
- `IslamicLib-Windows.msi`
- `IslamicLib-Android-latest.apk`

It also writes platform version markers checked by the local publisher. A marker is **not** proof of the file's signature, integrity, or exact source commit.

```powershell
Get-Item dist-releases\IslamicLib-Windows-Setup.exe, dist-releases\IslamicLib-Windows.msi, dist-releases\IslamicLib-Android-latest.apk
Get-Content dist-releases\windows-build-version.txt
Get-Content dist-releases\android-build-version.txt
```

Both markers should match `$Version`. If a build fails, fix the error and rebuild; don't publish an older installer under the new tag. Tauri's internal bundle directory can still contain versioned filenames.

## 5. Verify the builds

Before release, back up important device data and test the APK as an update on Android, plus both relevant Windows installer paths. MSI and NSIS may install separately. Do not uninstall an existing installation just to bypass an update error.

To print file hashes:

```powershell
Get-FileHash -Algorithm SHA256 dist-releases\IslamicLib-Windows-Setup.exe, dist-releases\IslamicLib-Windows.msi, dist-releases\IslamicLib-Android-latest.apk
```

To compare the Android APK signing certificate with a previously installed APK, locate `apksigner.bat` in your Android SDK's `build-tools` and run:

```powershell
$Sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }
$Signer = Get-ChildItem (Join-Path $Sdk "build-tools") -Filter apksigner.bat -Recurse | Select-Object -First 1 -ExpandProperty FullName
if (-not $Signer) { throw "Android apksigner.bat not found in $Sdk" }
& $Signer verify --print-certs dist-releases\IslamicLib-Android-latest.apk
```

Run the same command with your previous APK's actual path and compare the signer certificate SHA-256 digests. A file checksum alone does not establish publisher identity. Do not publish an APK signed with an unintended key.

## 6. Commit the exact release source

Review the changes, including release notes, versions and any lockfiles. Add only files you intend to release; `git add -u` stages **all tracked modifications**, so use it only after reviewing a clean-start checkout.

```powershell
git status
git diff
git add -u
git add "RELEASE_NOTES_v$Version.md"
git diff --cached
git commit -m "chore: prepare v$Version release"
git push origin main
git status
git log -1 --oneline
```

Make sure the pushed commit corresponds to the source used for **both** builds. If source files changed after building, rebuild and verify again. Native files under the ignored Android directory are not captured by the Git commit; preserve and verify their version and signing configuration separately.

## 7. Publish and finalize

**Warning: finalization removes assets from older published releases.** Their tags and release entries remain, but removed files cannot be restored automatically. Download counts are snapshotted first; increments after the snapshot or data never recorded may be lost. The process requires GitHub CLI access and the website's MongoDB connection configured locally, such as in the ignored `.env.local`. Do not paste credentials into chat or commit them. Test all installers before continuing.

The local publisher uses the staged default filenames, checks version markers, applies the versioned release notes, uploads `latest.json`, and finalizes the release:

```powershell
.\publish-release.bat $Version
```

Read the output. It can stop on missing installers, invalid notes, database or GitHub errors. It may have already published the release or removed some older assets before a later failure; inspect the release and error before retrying. Never assume a failure rolled back prior operations.

If you created the GitHub release manually instead, `gh release create` alone does **not** perform the cleanup. After all three correct installers and the formatted notes are attached, run:

```powershell
node scripts/finalize-release.cjs "v$Version"
```

The finalizer verifies that this is the latest stable release, checks the three installers and published notes, snapshots counts, uploads `latest.json` containing those notes, and removes older assets. GitHub Actions can also run finalization if enabled, successful, and configured; a disabled or failed workflow does not guarantee cleanup.

## 8. Verify the published release

```powershell
gh release view "v$Version"
gh release view "v$Version" --json assets --jq '.assets[] | [.name, .size] | @tsv'
git status
```

Confirm the release contains all three nonempty installers and `latest.json`, and that its notes are correct. Compare downloaded file checksums with the release's GitHub asset digests, and test the update on real devices. The publisher also updates the local `public/releases/latest.json`; review any resulting tracked changes separately rather than assuming they were included in the release tag.

Deploy the website when the release includes web changes. A new Android updater cannot fix an already installed app until that app is updated; a manual, correctly signed install may be needed once. Android still asks the user to confirm installation.
