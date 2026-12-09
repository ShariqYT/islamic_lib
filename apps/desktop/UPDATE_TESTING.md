# Native update release checks

The in-app updater needs a newer GitHub release containing the exact assets
`IslamicLib-Windows-Setup.exe` and `IslamicLib-Android-latest.apk` (or the matching versioned assets in newer clients), with GitHub's
SHA-256 digest and size populated in the release API. The downloaded bytes
must match that metadata; missing metadata or mismatched content fails closed.
A checksum from the same release service detects corruption but is not an
independent publisher signature. GitHub account security and platform code
signing remain important. The Android install permission may be subject to
store policies; do not assume this flow is appropriate for a Play Store build.

After backing up any manual native project changes, regenerate Android with
`npx expo prebuild --platform android --no-install` from `apps/mobile-rn`;
install dependencies and build both apps. Test on real Windows and Android
with an older version installed and a genuinely newer test release available.
Do not replace production assets just to perform a test.

* Check download progress, cancellation, interrupted/offline downloads,
  insufficient space and a retry. An absent digest, wrong size or checksum must
  never launch an installer. Verify the GitHub release-page fallback is usable.
* On Windows, check NSIS handoff, UAC/security prompts and app-in-use handling.
  MSI and NSIS installations may be separate; test each upgrade path. MSI users
  should use the MSI alternative on the release page rather than assume a cross-format upgrade.
* On Android, check permission denied and allowed for installing unknown apps,
  the OS installer prompt and cancellation. Try again after granting permission.
  A different APK signing key will prevent an in-place update; do not uninstall
  a user's app without warning about potential loss of local data.
* Confirm existing local files and settings survive successful upgrades.

The operating system may show security or publisher warnings. In-app downloads
are not silent installation and do not bypass security prompts. Device and
Windows installer checks have not been run in the sandbox.
