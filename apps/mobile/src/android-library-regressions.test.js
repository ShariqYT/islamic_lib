import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Android library configuration', () => {
  it('registers and grants the command used to hide and restore device recordings', () => {
    const build = readFileSync('src-tauri/tauri-plugin-playback/build.rs', 'utf8');
    const permissions = readFileSync('src-tauri/tauri-plugin-playback/permissions/default.toml', 'utf8');
    expect(build).toContain('"set_music_item_excluded"');
    expect(permissions).toContain('"allow-set-music-item-excluded"');
  });
  it('allows artwork extracted to Android filesDir', () => {
    const config = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
    expect(config.app.security.assetProtocol.scope).toContain('$APPDATA/files/recording-artwork/*');
  });
});

describe('Android playback and location regressions', () => {
  it('prepares an idle player again when the user retries', () => {
    const plugin = readFileSync('src-tauri/tauri-plugin-playback/android/src/main/java/app/islamiclib/playback/PlaybackPlugin.kt', 'utf8');
    expect(plugin).toMatch(/controller\.playbackState == Player\.STATE_IDLE && controller\.mediaItemCount > 0\) controller\.prepare\(\)/);
    expect(plugin).toContain('event.put("message", error.errorCodeName)');
  });
  it('shows the active device location rather than the previous city', () => {
    const main = readFileSync('src/main.tsx', 'utf8');
    expect(main).toContain("value={deviceLocation ? 'device' : city}");
    expect(main).toContain("{ value: 'device', label: 'Current device location' }");
    expect(main).toContain('latitude: deviceLocation.latitude, longitude: deviceLocation.longitude');
  });
});

it('does not restart playback when the native queue or settings are synchronized', () => {
  const main = readFileSync('src/main.tsx', 'utf8');
  const bridge = readFileSync('src/native-player.ts', 'utf8');
  const rust = readFileSync('src-tauri/tauri-plugin-playback/src/lib.rs', 'utf8');
  const plugin = readFileSync('src-tauri/tauri-plugin-playback/android/src/main/java/app/islamiclib/playback/PlaybackPlugin.kt', 'utf8');
  expect(main.match(/playerSettings\.crossfadeSeconds : 0, false\);/g)).toHaveLength(2);
  expect(main).not.toContain('[nativeActive, isPlaying, castConnected, playerSettings.shuffle');
  expect(bridge).toContain('startPlayback = true');
  expect(rust).toContain('start_playback: bool');
  expect(plugin).toContain('if (args.startPlayback) controller.play()');
  expect(plugin).toContain('else controller.currentPosition.coerceAtLeast(0)');
  expect(plugin).toContain('if (!sameQueue)');
  expect(plugin).toContain('Playback changed during queue update');
});

it('opens Cast route dialogs with an AppCompat theme and logs failures', () => {
  const plugin = readFileSync('src-tauri/tauri-plugin-playback/android/src/main/java/app/islamiclib/playback/PlaybackPlugin.kt', 'utf8');
  expect(plugin).toContain('ContextThemeWrapper(activity, androidx.appcompat.R.style.Theme_AppCompat_DayNight_Dialog_Alert)');
  expect(plugin).toContain('MediaRouteChooserDialog(dialogContext)');
  expect(plugin).toContain('MediaRouteControllerDialog(dialogContext)');
  expect(plugin).toContain('Log.e("IslamicLibPlayback", "Could not open Cast picker", error)');
});

it('does not announce ordinary playback with a toast', () => {
  const main = readFileSync('src/main.tsx', 'utf8');
  expect(main).not.toContain('notify(`Playing ');
  expect(main).not.toContain('announcedNativePlayback');
});

it('provides a native launch background and early WebView fallback before React mounts', () => {
  const base = 'src-tauri/tauri-plugin-playback/android/src/main/';
  const manifest = readFileSync(`${base}AndroidManifest.xml`, 'utf8');
  const theme = readFileSync(`${base}res/values/islamiclib_launch.xml`, 'utf8');
  const theme31 = readFileSync(`${base}res/values-v31/islamiclib_launch.xml`, 'utf8');
  const html = readFileSync('index.html', 'utf8');
  const config = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  expect(manifest).toContain('android:theme="@style/Theme.IslamicLib.Launch"');
  expect(theme).toContain('@drawable/islamiclib_launch_background');
  const emblem = readFileSync(`${base}res/drawable/islamiclib_launch_emblem.xml`, 'utf8');
  expect(emblem).toContain('M111,337');
  expect(html).toContain('M111 337');
  expect(theme31).toContain('android:windowSplashScreenAnimatedIcon');
  expect(theme31).toContain('android:windowSplashScreenBackground');
  expect(config.app.windows[0].backgroundColor.toLowerCase()).toBe('#1b234b');
  expect(html).toContain('class="launch-fallback"');
  expect(html).toContain('IslamicLib is starting');
});

it('constrains release notes and wraps table content on small screens', () => {
  const css = readFileSync('src/style.css', 'utf8');
  expect(css).toContain('.android-update-card,.update-release-notes,.update-release-markdown,.update-release-table{min-width:0;max-width:100%');
  expect(css).toContain('.update-release-table table{width:100%;min-width:0;table-layout:fixed}');
  expect(css).toContain('overflow-wrap:anywhere;word-break:break-word');
});
