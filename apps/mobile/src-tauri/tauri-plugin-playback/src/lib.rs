use serde::Serialize;
use tauri::{plugin::{Builder, TauriPlugin}, Manager, Runtime};

#[cfg(target_os = "android")]
struct Playback<R: Runtime>(tauri::plugin::PluginHandle<R>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PlayRequest { uri: String, title: String, artist: String, playback_id: String }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SeekRequest { position_ms: u64 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SleepRequest { duration_ms: i64 }

#[tauri::command]
async fn play<R: Runtime>(app: tauri::AppHandle<R>, uri: String, title: String, artist: String, playback_id: String) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    {
        let handle = app.state::<Playback<R>>().0.clone();
        return handle.run_mobile_plugin_async("play", PlayRequest { uri, title, artist, playback_id }).await.map_err(|_| "Could not start Android playback".into());
    }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, uri, title, artist, playback_id); Err("Android playback is unavailable".into()) }
}

macro_rules! control {
    ($name:ident) => {
        #[tauri::command]
        async fn $name<R: Runtime>(app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
            #[cfg(target_os = "android")]
            { let handle = app.state::<Playback<R>>().0.clone(); return handle.run_mobile_plugin_async(if stringify!($name) == "open_equalizer" { "openEqualizer" } else { stringify!($name) }, ()).await.map_err(|_| "Android playback command failed".into()); }
            #[cfg(not(target_os = "android"))]
            { let _ = app; Err("Android playback is unavailable".into()) }
        }
    };
}
control!(pause);
control!(resume);
control!(stop);
control!(status);
control!(open_equalizer);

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

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("playback")
        .invoke_handler(tauri::generate_handler![play, pause, resume, stop, status, seek, sleep_timer, open_equalizer])
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _app.manage(Playback(_api.register_android_plugin("app.islamiclib.playback", "PlaybackPlugin")?));
            Ok(())
        })
        .build()
}
