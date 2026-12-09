# Isolated v1.1.0 updater test build

This produces a **test-only** build with version 1.1.0 and versioned-asset
updater code from the current commit. It is not the original historical v1.1.0.
It can detect the actual latest GitHub release (currently v1.2.0), verify its
release checksum and hand its installer to the operating system. This does not
change the repository, its dist-releases folder, Git tags or release assets.

From the repository root in PowerShell after pulling the latest commit:

```powershell
.\prepare-update-test.ps1
```

The script prints a unique temporary `source` directory. Open a **new terminal**
there (do not copy the placeholder literally), then:

```powershell
# In the printed test-only source directory:
.\apps\desktop\build-windows.bat
cd apps\mobile-rn
npm install
npx expo prebuild --platform android --no-install
.\build-android-release.bat
```

Both installers are written to **that temporary source directory's**
`dist-releases`, not the production checkout. Do not run the release publisher
or upload the test files. The snapshot is made from committed HEAD, not local
uncommitted edits. Build tools, SDKs, dependencies, and any custom native
signing configuration are not copied from the original checkout.

**Signing:** Android updates require the *same signing key* as the v1.2.0 APK.
A newly generated debug keystore will generally differ. Configure the test build
with the same existing key using your normal secure signing procedure; never
commit or share private keystores. If signing differs, Android will reject the
update. Back up data and use a spare device or isolated test account; Android
may refuse to install an older version over a newer one. Do not uninstall an
existing installation without understanding potential data loss. The Windows
updater downloads NSIS; an MSI-installed app may not upgrade in place using it.

The 1.2.0 release binaries must exist with the versioned asset names and SHA-256
metadata. A successful handoff still requires user confirmation; verify data,
permissions, cancellation and installer behavior on real Windows and Android.
The currently published v1.2.0 binary predates the updater filename fix, so it
may itself need replacement or a later update before it can download future
versioned installers in-app. This test build is not a fix for already installed
historical v1.1.0 apps.
