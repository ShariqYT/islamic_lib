use serde::{Deserialize, Serialize};
use tauri::{plugin::{Builder, TauriPlugin}, Manager, Runtime};

#[cfg(target_os = "android")]
struct Playback<R: Runtime>(tauri::plugin::PluginHandle<R>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PlayRequest { uri: String, title: String, artist: String, playback_id: String, artwork_uri: Option<String>, volume: f32 }
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct NativeQueueItem { id: String, uri: String, title: String, artist: String, artwork_uri: Option<String> }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct NativeQueueRequest { items: Vec<NativeQueueItem>, current_id: String, position_ms: u64, volume: f32, shuffle: bool, repeat_mode: String, crossfade_seconds: u8, start_playback: bool }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SeekRequest { position_ms: u64 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SleepRequest { duration_ms: i64 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct EqualizerRequest { bands: Vec<i16>, enabled: bool }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SpeedRequest { speed: f32 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct VolumeRequest { volume: i32 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ExternalUrlRequest { url: String }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AndroidUpdateRequest { version: String, url: String, digest: String, size: u64 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AndroidUpdateInstallRequest { version: String, digest: String, size: u64 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ExcludedAudioRequest { uri: String, excluded: bool }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CredentialsRequest { email: String, password: String }
#[derive(Deserialize)]
struct SavedCredentials { saved: bool, email: Option<String>, password: Option<String> }

pub async fn save_account_credentials<R: Runtime>(app: tauri::AppHandle<R>, email: String, password: String) -> Result<(), String> {
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async::<serde_json::Value>("saveCredentials", CredentialsRequest { email, password }).await.map(|_| ()).map_err(|_| "Could not save sign-in securely on this device".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, email, password); Err("Secure Android storage is unavailable".into()) }
}

pub async fn load_account_credentials<R: Runtime>(app: tauri::AppHandle<R>) -> Result<Option<(String, String)>, String> {
    #[cfg(target_os = "android")]
    {
        let handle = app.state::<Playback<R>>().0.clone();
        let result = handle.run_mobile_plugin_async("loadCredentials", ()).await.map_err(|_| "Could not access secure sign-in storage")?;
        let saved: SavedCredentials = serde_json::from_value(result).map_err(|_| "Invalid secure sign-in data")?;
        return if saved.saved { Ok(Some((saved.email.unwrap_or_default(), saved.password.unwrap_or_default()))) } else { Ok(None) };
    }
    #[cfg(not(target_os = "android"))]
    { let _ = app; Ok(None) }
}

pub async fn clear_account_credentials<R: Runtime>(app: tauri::AppHandle<R>) -> Result<(), String> {
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async::<serde_json::Value>("clearCredentials", ()).await.map(|_| ()).map_err(|_| "Could not clear secure sign-in data".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = app; Ok(()) }
}

#[tauri::command]
async fn play<R: Runtime>(app: tauri::AppHandle<R>, uri: String, title: String, artist: String, playback_id: String, artwork_uri: Option<String>, volume: Option<f32>) -> Result<serde_json::Value, String> {
    let volume = volume.unwrap_or(0.72);
    if !volume.is_finite() || !(0.0..=1.0).contains(&volume) { return Err("Invalid playback volume".into()); }
    #[cfg(target_os = "android")]
    {
        let handle = app.state::<Playback<R>>().0.clone();
        return handle.run_mobile_plugin_async("play", PlayRequest { uri, title, artist, playback_id, artwork_uri, volume }).await.map_err(|_| "Could not start Android playback".into());
    }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, uri, title, artist, playback_id, artwork_uri, volume); Err("Android playback is unavailable".into()) }
}

#[tauri::command]
async fn set_native_queue<R: Runtime>(app: tauri::AppHandle<R>, items: Vec<NativeQueueItem>, current_id: String, position_ms: u64, volume: f32, shuffle: bool, repeat_mode: String, crossfade_seconds: u8, start_playback: bool) -> Result<serde_json::Value, String> {
    if items.is_empty() || items.len() > 1000 || !volume.is_finite() || !(0.0..=1.0).contains(&volume) || position_ms > 86_400_000 || !["off", "all", "one"].contains(&repeat_mode.as_str()) || crossfade_seconds > 12 {
        return Err("Invalid playback queue".into());
    }
    if current_id.is_empty() || current_id.len() > 400 || !items.iter().any(|item| item.id == current_id) || items.iter().any(|item| item.id.is_empty() || item.id.len() > 400 || item.title.len() > 300 || item.artist.len() > 300 || item.uri.len() > 2048 || item.artwork_uri.as_ref().is_some_and(|uri| uri.len() > 2048)) {
        return Err("Invalid playback queue item".into());
    }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("setQueue", NativeQueueRequest { items, current_id, position_ms, volume, shuffle, repeat_mode, crossfade_seconds, start_playback }).await.map_err(|_| "Could not update Android playback queue".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, items, current_id, position_ms, volume, shuffle, repeat_mode, crossfade_seconds, start_playback); Err("Android playback is unavailable".into()) }
}

macro_rules! control {
    ($name:ident, $mobile_name:literal) => {
        #[tauri::command]
        async fn $name<R: Runtime>(app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
            #[cfg(target_os = "android")]
            { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async($mobile_name, ()).await.map_err(|_| "Android playback command failed".into()); }
            #[cfg(not(target_os = "android"))]
            { let _ = app; Err("Android playback is unavailable".into()) }
        }
    };
}
control!(get_device_location, "getDeviceLocation");
control!(open_app_settings, "openAppSettings");
control!(pause, "pause");
control!(resume, "resume");
control!(stop, "stop");
control!(status, "status");
control!(visualizer_start, "visualizerStart");
control!(visualizer_read, "visualizerRead");
control!(visualizer_stop, "visualizerStop");
control!(open_equalizer, "openEqualizer");
control!(open_cast_picker, "openCastPicker");
control!(open_output_picker, "openOutputPicker");
control!(enter_picture_in_picture, "enterPictureInPicture");
control!(scan_music_folders, "scanMusicFolders");
control!(open_update_release_page, "openUpdateReleasePage");

fn valid_update_version(version: &str) -> bool {
    let parts: Vec<&str> = version.split('.').collect();
    parts.len() == 3 && parts.iter().all(|part| !part.is_empty() && part.bytes().all(|byte| byte.is_ascii_digit()))
}

fn validate_update_metadata(version: &str, digest: &str, size: u64) -> Result<(), String> {
    if !valid_update_version(version) || !digest.strip_prefix("sha256:").is_some_and(|hash| hash.len() == 64 && hash.bytes().all(|byte| byte.is_ascii_hexdigit())) || !(1..=250 * 1024 * 1024).contains(&size) {
        return Err("Invalid Android update metadata".into());
    }
    Ok(())
}

fn validate_update_url(raw: &str, version: &str) -> Result<(), String> {
    let parsed = url::Url::parse(raw).map_err(|_| "Invalid Android update URL")?;
    let prefix = format!("/ShariqYT/islamic_lib/releases/download/v{version}/");
    if parsed.scheme() != "https" || parsed.host_str() != Some("github.com") || !parsed.username().is_empty() || parsed.password().is_some() || parsed.port().is_some() || parsed.query().is_some() || parsed.fragment().is_some() || !valid_update_version(version) || ![format!("{prefix}IslamicLib-Tauri-Android-latest.apk"), format!("{prefix}IslamicLib-Tauri-Android-v{version}-arm64.apk")].contains(&parsed.path().to_string()) || raw.len() > 2048 {
        return Err("Untrusted Android update URL".into());
    }
    Ok(())
}

#[tauri::command]
async fn download_android_update<R: Runtime>(app: tauri::AppHandle<R>, version: String, url: String, digest: String, size: u64) -> Result<serde_json::Value, String> {
    validate_update_metadata(&version, &digest, size)?;
    validate_update_url(&url, &version)?;
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("downloadAndroidUpdate", AndroidUpdateRequest { version, url, digest, size }).await.map_err(|_| "Could not download the Android update".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, version, url, digest, size); Err("Android updates are unavailable".into()) }
}

#[tauri::command]
async fn cancel_android_update<R: Runtime>(app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("cancelAndroidUpdate", ()).await.map_err(|_| "Could not cancel the Android update download".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = app; Err("Android updates are unavailable".into()) }
}

#[tauri::command]
async fn install_android_update<R: Runtime>(app: tauri::AppHandle<R>, version: String, digest: String, size: u64) -> Result<serde_json::Value, String> {
    validate_update_metadata(&version, &digest, size)?;
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("installAndroidUpdate", AndroidUpdateInstallRequest { version, digest, size }).await.map_err(|_| "Could not open the Android installer".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, version, digest, size); Err("Android updates are unavailable".into()) }
}

#[tauri::command]
async fn choose_music_folder<R: Runtime>(app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("chooseMusicFolder", ()).await.map_err(|_| "Could not open Android folder picker".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = app; Err("Android folder selection is unavailable".into()) }
}

#[tauri::command]
async fn choose_audio_files<R: Runtime>(app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("chooseAudioFiles", ()).await.map_err(|_| "Could not open Android audio picker".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = app; Err("Android audio selection is unavailable".into()) }
}

#[tauri::command]
async fn remove_music_folder<R: Runtime>(app: tauri::AppHandle<R>, uri: String) -> Result<serde_json::Value, String> {
    if !uri.starts_with("content://") || uri.len() > 2048 { return Err("Invalid folder selection".into()); }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("removeMusicFolder", FolderRequest { uri }).await.map_err(|_| "Could not remove the selected folder".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, uri); Err("Android folder selection is unavailable".into()) }
}

#[tauri::command]
async fn set_music_item_excluded<R: Runtime>(app: tauri::AppHandle<R>, uri: String, excluded: bool) -> Result<serde_json::Value, String> {
    if !uri.starts_with("content://") || uri.len() > 2048 { return Err("Invalid audio source".into()); }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("setMusicItemExcluded", ExcludedAudioRequest { uri, excluded }).await.map_err(|_| "Could not update the hidden recording list".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, uri, excluded); Err("Android library controls are unavailable".into()) }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FolderRequest { uri: String }

#[tauri::command]
async fn seek<R: Runtime>(app: tauri::AppHandle<R>, position_ms: u64) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("seek", SeekRequest { position_ms }).await.map_err(|_| "Android playback command failed".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, position_ms); Err("Android playback is unavailable".into()) }
}

#[tauri::command]
async fn sleep_timer<R: Runtime>(app: tauri::AppHandle<R>, duration_ms: i64) -> Result<serde_json::Value, String> {
    if !(-1..=14_400_000).contains(&duration_ms) { return Err("Invalid sleep timer".into()); }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("sleepTimer", SleepRequest { duration_ms }).await.map_err(|_| "Sleep timer unavailable".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = app; Err("Android playback is unavailable".into()) }
}

#[tauri::command]
async fn set_equalizer<R: Runtime>(app: tauri::AppHandle<R>, bands: Vec<i16>, enabled: bool) -> Result<serde_json::Value, String> {
    if bands.len() != 5 || bands.iter().any(|gain| !(-12..=12).contains(gain)) { return Err("Invalid equalizer settings".into()); }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("setEqualizer", EqualizerRequest { bands, enabled }).await.map_err(|_| "Android equalizer is unavailable".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, bands, enabled); Err("Android equalizer is unavailable".into()) }
}

#[tauri::command]
async fn set_playback_speed<R: Runtime>(app: tauri::AppHandle<R>, speed: f32) -> Result<serde_json::Value, String> {
    if !speed.is_finite() || !(0.25..=2.0).contains(&speed) { return Err("Invalid playback speed".into()); }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("setPlaybackSpeed", SpeedRequest { speed }).await.map_err(|_| "Could not change playback speed".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, speed); Err("Android playback is unavailable".into()) }
}

#[tauri::command]
async fn set_volume<R: Runtime>(app: tauri::AppHandle<R>, volume: i32) -> Result<serde_json::Value, String> {
    if !(0..=100).contains(&volume) { return Err("Invalid playback volume".into()); }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("setVolume", VolumeRequest { volume }).await.map_err(|_| "Could not change playback volume".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, volume); Err("Android playback is unavailable".into()) }
}

#[tauri::command]
async fn open_external_url<R: Runtime>(app: tauri::AppHandle<R>, url: String) -> Result<serde_json::Value, String> {
    let parsed = url::Url::parse(&url).map_err(|_| "Invalid link")?;
    if parsed.scheme() != "https" || parsed.host_str() != Some("islamiclib.vercel.app") || !parsed.username().is_empty() || parsed.password().is_some() || parsed.port().is_some_and(|port| port != 443) || url.len() > 2048 {
        return Err("Unsupported link".into());
    }
    #[cfg(target_os = "android")]
    { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async("openExternalUrl", ExternalUrlRequest { url }).await.map_err(|_| "Could not open this link".into()); }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, url); Err("External links are unavailable".into()) }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("playback")
        .invoke_handler(tauri::generate_handler![play, set_native_queue, get_device_location, open_app_settings, pause, resume, stop, status, visualizer_start, visualizer_read, visualizer_stop, seek, sleep_timer, open_equalizer, open_cast_picker, open_output_picker, enter_picture_in_picture, set_equalizer, set_playback_speed, set_volume, open_external_url, open_update_release_page, download_android_update, cancel_android_update, install_android_update, choose_music_folder, choose_audio_files, scan_music_folders, remove_music_folder, set_music_item_excluded])
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _app.manage(Playback(_api.register_android_plugin("app.islamiclib.playback", "PlaybackPlugin")?));
            Ok(())
        })
        .build()
}
