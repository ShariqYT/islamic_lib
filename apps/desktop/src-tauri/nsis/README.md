# Windows setup template

`installer.nsi` is based on the Tauri CLI **2.13.0** NSIS template. It keeps
Tauri's installation, migration/reinstall, WebView2, passive/silent and
uninstall logic and uses `premium-pages.nsh` for the welcome, preferences and
finish screens. The installation progress remains the real native NSIS page,
with a coordinated title and colors; upgrade/migration and uninstall screens
also remain native Tauri/NSIS pages. They are not the browser mockup.
The MSI remains a native WiX wizard with coordinated artwork.

When upgrading the Tauri CLI, compare this vendored template with that CLI's
upstream template and carry forward upstream security and behavior changes.
After any installer change, build and test on Windows: fresh install, alternate
install location, desktop shortcut checked/unchecked, launch, same-format
upgrade, MSI migration, cancellation, passive/silent modes, uninstall and
Open with / Default apps. Test at multiple DPI scales. The custom page layout
has not yet been verified on a Windows device.
