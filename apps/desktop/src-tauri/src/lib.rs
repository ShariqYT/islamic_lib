//! IslamicLib desktop player (Tauri 2).
//!
//! A proper offline-first nasheed player, not just a website wrapper:
//!
//! * The main window is a local React player UI (see `../../src/`) that opens
//!   instantly with no network. It scans folders of audio files (the user's
//!   Music folder by default, plus folders added in the app), reads each
//!   file's title/artist/album/duration tags, and keeps the library index
//!   in the WebView profile's local storage.
//! * Playback streams local files through a token-protected loopback HTTP
//!   server with HTTP Range support, matching WebView2's native media pipeline
//!   while keeping large reads bounded. The player UI provides play/pause,
//!   seek, volume, shuffle, repeat, sleep timer, search and a playlist — and
//!   the Media Session API in the page
//!   surfaces controls in the Windows media overlay / hardware media keys.
//! * "Online Library" opens a second window on demand, loading the deployed
//!   IslamicLib website (streaming, sign-in, saved offline recordings from
//!   the website itself). It is not created at player startup, saving the
//!   memory cost of an idle remote WebView. That window receives **no** Tauri
//!   IPC access (see `capabilities/default.json`): website content can never
//!   call native commands, and off-site navigations (other than Google/GitHub
//!   sign-in) are handed to the system browser.
//!
//! The site address for the online window is configured at build time with
//! the `ISLAMICLIB_WEB_URL` environment variable (and can be overridden at
//! launch with the same variable).

use std::fs::File;
use std::hash::{BuildHasher, Hash, Hasher, RandomState};
use std::io::{Read, Seek, SeekFrom, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use url::Url;

/// Compile-time fallback baked in by the build (`option_env!` reads the
/// environment while this crate is compiled).
const BUILD_TIME_WEB_URL: Option<&str> = option_env!("ISLAMICLIB_WEB_URL");

const DEFAULT_WEB_URL: &str = "https://islamiclib.example";

/// Hosts that must be allowed to navigate inside the online window so that
/// "Sign in with Google / GitHub" (Auth.js OAuth) can complete and return
/// to the site. Everything else off-site goes to the system browser.
const AUTH_HOSTS: &[&str] = &["accounts.google.com", "github.com"];

const AUDIO_EXTENSIONS: &[&str] = &[
    "mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac", "wma",
];

fn web_url() -> Url {
    if let Ok(value) = std::env::var("ISLAMICLIB_WEB_URL") {
        if let Ok(url) = value.trim().trim_end_matches('/').parse::<Url>() {
            return url;
        }
    }
    if let Some(value) = BUILD_TIME_WEB_URL {
        if let Ok(url) = value.trim().trim_end_matches('/').parse::<Url>() {
            return url;
        }
    }
    Url::parse(DEFAULT_WEB_URL).expect("default web URL must be valid")
}

fn is_site_url(url: &Url, site_host: &str) -> bool {
    match url.host_str() {
        Some(host) => {
            host == site_host
                || host.ends_with(&format!(".{site_host}"))
                || AUTH_HOSTS.contains(&host)
        }
        None => false,
    }
}

/// Open an http(s) URL in the user's default browser. Only ever called with
/// URLs the online window tried to navigate to, and scheme-checked so a
/// hostile page cannot turn this into a local-protocol handler invocation.
fn open_externally(url: &Url) {
    if !matches!(url.scheme(), "http" | "https") {
        return;
    }
    let target = url.to_string();
    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &target])
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("open").arg(&target).spawn();
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let _ = std::process::Command::new("xdg-open").arg(&target).spawn();
    }
}

// ---------------------------------------------------------------------------
// Local media library
// ---------------------------------------------------------------------------

#[derive(serde::Serialize, Clone)]
pub struct Track {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_secs: f64,
    pub path: String,
    pub lyrics: String,
}

fn track_from_path(path: &Path) -> Track {
    let mut title = path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Unknown title".to_string());
    let mut artist = String::new();
    let mut album = String::new();
    let mut duration_secs = 0.0;
    let mut lyrics = String::new();

    if let Ok(tagged) = lofty::read_from_path(path) {
        use lofty::file::{AudioFile, TaggedFileExt};
        duration_secs = tagged.properties().duration().as_secs_f64();
        if let Some(tag) = tagged.primary_tag().or_else(|| tagged.first_tag()) {
            use lofty::tag::Accessor;
            if let Some(value) = tag.title() {
                title = value.to_string();
            }
            if let Some(value) = tag.artist() {
                artist = value.to_string();
            }
            if let Some(value) = tag.album() {
                album = value.to_string();
            }
            // Lofty 0.22 exposes generic lyric text via ItemKey rather than Accessor.
            if let Some(value) = tag.get_string(&lofty::tag::ItemKey::Lyrics) {
                lyrics = value.to_string();
            }
        }
    }

    // Sidecar lyrics: <same name>.lrc (timed) or .txt next to the audio file.
    if lyrics.trim().is_empty() {
        for ext in ["lrc", "txt"] {
            let sidecar = path.with_extension(ext);
            if let Ok(text) = std::fs::read_to_string(&sidecar) {
                if !text.trim().is_empty() {
                    lyrics = text;
                    break;
                }
            }
        }
    }

    if artist.trim().is_empty() {
        artist = "Unknown artist".to_string();
    }
    let id = path.to_string_lossy().into_owned();
    Track {
        id: id.clone(),
        title,
        artist,
        album,
        duration_secs,
        path: id,
        lyrics,
    }
}

fn scan_folder_blocking(root: &str) -> Result<Vec<Track>, String> {
    let root_path = PathBuf::from(root);
    if !root_path.is_dir() {
        return Err(format!("Folder not found: {root}"));
    }
    let mut out = Vec::new();
    let mut stack = vec![root_path];
    while let Some(dir) = stack.pop() {
        let entries = match std::fs::read_dir(&dir) {
            Ok(entries) => entries,
            Err(_) => continue,
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                stack.push(path);
                continue;
            }
            let is_audio = path
                .extension()
                .and_then(|ext| ext.to_str())
                .map(|ext| {
                    AUDIO_EXTENSIONS
                        .iter()
                        .any(|known| known.eq_ignore_ascii_case(ext))
                })
                .unwrap_or(false);
            if is_audio {
                out.push(track_from_path(&path));
            }
        }
    }
    out.sort_by(|a, b| a.path.to_lowercase().cmp(&b.path.to_lowercase()));
    Ok(out)
}

/// Reveal a track in the OS file manager (Windows Explorer / Finder).
#[tauri::command]
fn reveal_file(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .args(["/select,", &path])
            .spawn()
            .map_err(|err| err.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|err| err.to_string())?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let parent = PathBuf::from(&path)
            .parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| PathBuf::from("."));
        std::process::Command::new("xdg-open")
            .arg(&parent)
            .spawn()
            .map_err(|err| err.to_string())?;
    }
    Ok(())
}

#[tauri::command]
async fn scan_folder(path: String) -> Result<Vec<Track>, String> {
    tauri::async_runtime::spawn_blocking(move || scan_folder_blocking(&path))
        .await
        .map_err(|err| err.to_string())?
}

/// Native folder picker. Synchronous on purpose: Tauri runs sync commands
/// on the main thread, which the platform file dialog requires.
#[tauri::command]
fn pick_folder() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Choose a folder with nasheeds")
        .pick_folder()
        .map(|path| path.to_string_lossy().into_owned())
}

#[tauri::command]
fn default_music_folder() -> Option<String> {
    let base = std::env::var_os("USERPROFILE")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(PathBuf::from))?;
    let music = base.join("Music");
    if music.is_dir() {
        Some(music.to_string_lossy().into_owned())
    } else {
        None
    }
}

/// Open the online library on demand. Delaying WebView creation avoids
/// loading a second full site instance (and its associated memory) at launch.
#[tauri::command]
fn open_online(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("online") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return Ok(());
    }

    let url = web_url();
    let site_host = url.host_str().unwrap_or("islamiclib.example").to_owned();
    WebviewWindowBuilder::new(&app, "online", WebviewUrl::External(url))
        .title("IslamicLib Online")
        .inner_size(1180.0, 800.0)
        .min_inner_size(360.0, 520.0)
        .center()
        .on_navigation(move |url| {
            if is_site_url(url, &site_host) {
                true
            } else {
                open_externally(url);
                false
            }
        })
        .build()
        .map(|_| ())
        .map_err(|error| format!("Could not open the online library: {error}"))
}

// ---------------------------------------------------------------------------
// Loopback HTTP audio server
// ---------------------------------------------------------------------------

static MEDIA_SERVER_BASE: OnceLock<String> = OnceLock::new();
const MAX_MEDIA_CHUNK: u64 = 8 * 1024 * 1024;
const MAX_HTTP_HEADER_BYTES: usize = 16 * 1024;

fn mime_for(ext: &str) -> &'static str {
    match ext {
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "ogg" | "oga" => "audio/ogg",
        "opus" => "audio/ogg; codecs=opus",
        "flac" => "audio/flac",
        "m4a" => "audio/mp4",
        "aac" => "audio/aac",
        "wma" => "audio/x-ms-wma",
        _ => "application/octet-stream",
    }
}

/// Parse one `Range: bytes=start-end` or suffix range. Open-ended and large
/// requests are served in bounded chunks; the browser requests more as needed.
/// Returns (status, start, end_inclusive).
fn parse_range(header: &str, total: u64) -> (u16, u64, u64) {
    if total == 0 {
        return (200, 0, 0);
    }
    if let Some(spec) = header.strip_prefix("bytes=") {
        if let Some((start_raw, end_raw)) = spec.split_once('-') {
            if start_raw.trim().is_empty() {
                if let Ok(suffix) = end_raw.trim().parse::<u64>() {
                    if suffix > 0 {
                        let length = suffix.min(total).min(MAX_MEDIA_CHUNK);
                        return (206, total - length, total - 1);
                    }
                }
            } else if let Ok(start) = start_raw.trim().parse::<u64>() {
                if start < total {
                    let requested_end = if end_raw.trim().is_empty() {
                        total - 1
                    } else {
                        end_raw.trim().parse::<u64>().unwrap_or(total - 1).min(total - 1)
                    };
                    if start <= requested_end {
                        let end = requested_end.min(start.saturating_add(MAX_MEDIA_CHUNK - 1));
                        return (206, start, end);
                    }
                }
            }
        }
    }
    (200, 0, total - 1)
}

#[cfg(test)]
mod media_range_tests {
    use super::{parse_range, MAX_MEDIA_CHUNK};

    #[test]
    fn bounded_open_ended_range() {
        assert_eq!(parse_range("bytes=0-", MAX_MEDIA_CHUNK * 3), (206, 0, MAX_MEDIA_CHUNK - 1));
    }

    #[test]
    fn suffix_range_reads_tail() {
        assert_eq!(parse_range("bytes=-10", 100), (206, 90, 99));
    }

    #[test]
    fn explicit_range_and_no_range() {
        assert_eq!(parse_range("bytes=10-19", 100), (206, 10, 19));
        assert_eq!(parse_range("", 100), (200, 0, 99));
    }
}

#[tauri::command]
fn media_server_base() -> Result<String, String> {
    MEDIA_SERVER_BASE
        .get()
        .cloned()
        .ok_or_else(|| "Local audio server has not started".to_string())
}

fn start_media_server() -> Result<String, String> {
    let listener = TcpListener::bind(("127.0.0.1", 0)).map_err(|error| error.to_string())?;
    let port = listener.local_addr().map_err(|error| error.to_string())?.port();

    // A per-launch, process-randomized token prevents unrelated local pages
    // from using the loopback endpoint to read arbitrary audio files.
    let random = RandomState::new();
    let mut hasher = random.build_hasher();
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos()
        .hash(&mut hasher);
    std::process::id().hash(&mut hasher);
    port.hash(&mut hasher);
    let token = format!("{:016x}", hasher.finish());
    let base = format!("http://127.0.0.1:{port}/stream?token={token}");

    std::thread::Builder::new()
        .name("islamiclib-audio-http".to_string())
        .spawn(move || {
            for incoming in listener.incoming() {
                if let Ok(stream) = incoming {
                    let token = token.clone();
                    let _ = std::thread::Builder::new()
                        .name("islamiclib-audio-request".to_string())
                        .spawn(move || serve_media_request(stream, &token));
                }
            }
        })
        .map_err(|error| error.to_string())?;

    Ok(base)
}

fn serve_media_request(mut stream: TcpStream, token: &str) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(10)));

    let mut request = Vec::with_capacity(2048);
    let mut chunk = [0u8; 2048];
    loop {
        match stream.read(&mut chunk) {
            Ok(0) => return,
            Ok(read) => {
                request.extend_from_slice(&chunk[..read]);
                if request.windows(4).any(|window| window == b"\r\n\r\n") {
                    break;
                }
                if request.len() > MAX_HTTP_HEADER_BYTES {
                    write_plain_response(&mut stream, 431, "Request Header Fields Too Large", b"headers too large", "*");
                    return;
                }
            }
            Err(_) => return,
        }
    }

    let request_text = String::from_utf8_lossy(&request);
    let mut lines = request_text.lines();
    let Some(request_line) = lines.next() else { return };
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");
    let mut range_header = String::new();
    let mut origin = "*".to_string();
    for line in lines {
        let Some((name, value)) = line.split_once(':') else { continue };
        match name.trim().to_ascii_lowercase().as_str() {
            "range" => range_header = value.trim().to_string(),
            "origin" => origin = value.trim().to_string(),
            _ => {}
        }
    }

    let query = target.split_once('?').map(|(_, query)| query).unwrap_or("");
    let mut requested_path = None;
    let mut request_token = None;
    for (key, value) in url::form_urlencoded::parse(query.as_bytes()) {
        match key.as_ref() {
            "path" => requested_path = Some(value.into_owned()),
            "token" => request_token = Some(value.into_owned()),
            _ => {}
        }
    }
    if request_token.as_deref() != Some(token) {
        write_plain_response(&mut stream, 403, "Forbidden", b"forbidden", &origin);
        return;
    }

    let cors_headers = format!(
        "Access-Control-Allow-Origin: {origin}\r\n\
         Access-Control-Allow-Methods: GET, HEAD, OPTIONS\r\n\
         Access-Control-Allow-Headers: Range\r\n\
         Access-Control-Allow-Private-Network: true\r\n\
         Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges\r\n\
         Vary: Origin\r\n"
    );
    if method == "OPTIONS" {
        let response = format!(
            "HTTP/1.1 204 No Content\r\n{cors_headers}Content-Length: 0\r\nConnection: close\r\n\r\n"
        );
        let _ = stream.write_all(response.as_bytes());
        return;
    }
    if method != "GET" && method != "HEAD" {
        write_plain_response(&mut stream, 405, "Method Not Allowed", b"method not allowed", &origin);
        return;
    }
    let Some(path_value) = requested_path else {
        write_plain_response(&mut stream, 400, "Bad Request", b"missing path", &origin);
        return;
    };
    let path = PathBuf::from(path_value);
    let ext = path.extension().and_then(|value| value.to_str()).unwrap_or("").to_lowercase();
    if !AUDIO_EXTENSIONS.contains(&ext.as_str()) {
        write_plain_response(&mut stream, 415, "Unsupported Media Type", b"unsupported media type", &origin);
        return;
    }
    let mut file = match File::open(&path) {
        Ok(file) => file,
        Err(_) => {
            write_plain_response(&mut stream, 404, "Not Found", b"audio file not found", &origin);
            return;
        }
    };
    let total = match file.metadata() {
        Ok(metadata) => metadata.len(),
        Err(_) => {
            write_plain_response(&mut stream, 500, "Internal Server Error", b"metadata unavailable", &origin);
            return;
        }
    };
    let is_head = method == "HEAD";
    let (status, start, end) = if is_head { (200, 0, 0) } else { parse_range(&range_header, total) };
    let content_length = if status == 206 { end + 1 - start } else { total };
    let mut body = if !is_head && status == 206 {
        vec![0u8; content_length as usize]
    } else {
        Vec::new()
    };
    if !body.is_empty()
        && (file.seek(SeekFrom::Start(start)).is_err() || file.read_exact(&mut body).is_err())
    {
        write_plain_response(&mut stream, 500, "Internal Server Error", b"audio read failed", &origin);
        return;
    }

    let status_text = if status == 206 { "Partial Content" } else { "OK" };
    let mut response = format!(
        "HTTP/1.1 {status} {status_text}\r\n{cors_headers}Content-Type: {}\r\nAccept-Ranges: bytes\r\nContent-Length: {content_length}\r\nCache-Control: no-store\r\nConnection: close\r\n",
        mime_for(&ext),
    );
    if status == 206 {
        response.push_str(&format!("Content-Range: bytes {start}-{end}/{total}\r\n"));
    }
    response.push_str("\r\n");
    if stream.write_all(response.as_bytes()).is_err() || is_head {
        return;
    }
    if status == 206 {
        let _ = stream.write_all(&body);
    } else if file.seek(SeekFrom::Start(0)).is_ok() {
        // Stream full responses through a tiny std::io::copy buffer rather
        // than allocating a Vec the size of a large audio file.
        let _ = std::io::copy(&mut file, &mut stream);
    }
}

fn write_plain_response(stream: &mut TcpStream, status: u16, reason: &str, body: &[u8], origin: &str) {
    let headers = format!(
        "HTTP/1.1 {status} {reason}\r\nAccess-Control-Allow-Origin: {origin}\r\nAccess-Control-Allow-Private-Network: true\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body.len(),
    );
    if stream.write_all(headers.as_bytes()).is_ok() {
        let _ = stream.write_all(body);
    }
}

// ---------------------------------------------------------------------------
// App entry point
// ---------------------------------------------------------------------------

pub fn run() {
    // Keep the command name `media_server_base` unshadowed: Tauri's
    // generate_handler! resolves the command function by that identifier.
    let media_server_url = start_media_server().expect("could not start local audio server");
    MEDIA_SERVER_BASE
        .set(media_server_url)
        .expect("local audio server may only start once");

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            scan_folder,
            pick_folder,
            reveal_file,
            default_music_folder,
            open_online,
            media_server_base
        ])
        .on_window_event(|window, event| {
            // The on-demand online window may remain open while hidden. Exit
            // the whole process when the user closes the main player window.
            if window.label() == "main"
                && matches!(event, tauri::WindowEvent::CloseRequested { .. })
            {
                window.app_handle().exit(0);
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running the IslamicLib desktop app");
}
