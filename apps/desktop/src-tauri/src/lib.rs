//! IslamicLib desktop player (Tauri 2).
//!
//! IslamicLib desktop player (Tauri 2): a local-folder player that also
//! streams the IslamicLib website catalog. Local media plays through a
//! token-protected loopback HTTP server with range support; online features
//! (catalog, account library, downloads) go through the reqwest bridge
//! above against the website's JSON APIs — there is no embedded webview.

use std::fs::File;
use std::hash::{BuildHasher, Hash, Hasher, RandomState};
use std::io::{Read, Seek, SeekFrom, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::{Emitter, Manager};
mod audio_tag_editor;

const AUDIO_EXTENSIONS: &[&str] = &[
    "mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac", "wma",
];
const IMAGE_EXTENSIONS: &[&str] = &[
    "jpg", "jpeg", "png", "webp", "gif", "bmp", "tif",
];

// ---------------------------------------------------------------------------
// Outbound / path safety helpers
// ---------------------------------------------------------------------------

/// Only the IslamicLib backend and GitHub (release asset probes) may be
/// reached by an absolute URL from the frontend. Everything else is routed
/// through the configured API base, which is itself validated on the JS side.
fn is_allowed_outbound_url(url: &str) -> bool {
    let lower = url.trim().to_ascii_lowercase();
    if lower.len() > 4096 || (!lower.starts_with("https://") && !lower.starts_with("http://")) {
        return false;
    }
    let without_scheme = lower.split_once("://").map(|(_, rest)| rest).unwrap_or("");
    let authority = without_scheme
        .split(['/', '?', '#'])
        .next()
        .unwrap_or("");
    let host = authority.rsplit('@').next().unwrap_or("");
    let host = host.split(':').next().unwrap_or("");
    matches!(
        host,
        "islamiclib.vercel.app"
            | "www.islamiclib.vercel.app"
            | "github.com"
            | "objects.githubusercontent.com"
            | "release-assets.githubusercontent.com"
    )
}

/// Short-lived Cloudflare R2 signed GET links are issued by the catalog API.
/// Never attach the app session cookie to these storage hosts.
fn is_signed_r2_download_url(raw: &str) -> bool {
    let Ok(url) = reqwest::Url::parse(raw) else { return false; };
    let Some(host) = url.host_str() else { return false; };
    if url.scheme() != "https" || url.username() != "" || url.password().is_some()
        || url.port().is_some() || !host.ends_with(".r2.cloudflarestorage.com") {
        return false;
    }
    let prefix = host.trim_end_matches(".r2.cloudflarestorage.com");
    let account = prefix.rsplit('.').next().unwrap_or("");
    if account.len() != 32 || !account.chars().all(|c| c.is_ascii_hexdigit()) { return false; }
    let pairs: Vec<_> = url.query_pairs().collect();
    ["X-Amz-Algorithm", "X-Amz-Credential", "X-Amz-Signature"].iter()
        .all(|key| pairs.iter().any(|(name, value)| name.eq_ignore_ascii_case(key) && !value.is_empty()))
}

/// True when the URL targets the IslamicLib catalog API (the only host that
/// may receive the stored session cookies).
fn is_catalog_api_url(url: &str) -> bool {
    let lower = url.trim().to_ascii_lowercase();
    let without_scheme = lower.split_once("://").map(|(_, rest)| rest).unwrap_or("");
    let authority = without_scheme.split(['/', '?', '#']).next().unwrap_or("");
    let host = authority.rsplit('@').next().unwrap_or("");
    let host = host.split(':').next().unwrap_or("");
    matches!(host, "islamiclib.vercel.app" | "www.islamiclib.vercel.app")
}

/// Caller-supplied headers are limited to the ones the API actually needs.
/// Cookie, Host, Content-Length, Authorization and friends are set by the
/// bridge or the HTTP client, never by the page.
fn is_allowed_extra_header(name: &str) -> bool {
    matches!(
        name.trim().to_ascii_lowercase().as_str(),
        "origin" | "referer" | "accept" | "x-auth-return-redirect" | "accept-language"
    )
}

/// Rejects `..`, absolute prefixes and any other component that could escape
/// the directory a relative path is meant to stay inside.
fn has_traversal_segments(raw: &str) -> bool {
    raw.split(['/', '\\'])
        .any(|segment| segment == ".." || segment.contains('\0'))
}

/// Trimmed, extension-checked audio path for the loopback stream endpoint.
fn safe_media_path(raw: &str) -> Option<PathBuf> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 8192 || has_traversal_segments(trimmed) {
        return None;
    }
    let path = PathBuf::from(trimmed);
    if !path.is_absolute() {
        return None;
    }
    let ext = path
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_lowercase();
    if AUDIO_EXTENSIONS.contains(&ext.as_str()) || IMAGE_EXTENSIONS.contains(&ext.as_str()) {
        Some(path)
    } else {
        None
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
    /// Absolute path of the cached embedded cover, if the file had one.
    /// The frontend turns this into a loopback-media URL.
    pub artwork: Option<String>,
}

/// Pick the best cover extension for a picture. Lofty maps known MIME
/// types; anything else (WebP, RAW, odd APIC strings) falls back to a
/// magic-byte sniff so the media server always gets a sane extension.
fn image_extension(picture: &lofty::picture::Picture) -> String {
    if let Some(ext) = picture.mime_type().and_then(|mime| mime.ext()) {
        return ext.to_ascii_lowercase();
    }
    if let Some(mime) = picture.mime_type() {
        let value = mime.as_str().to_ascii_lowercase();
        if value.contains("webp") {
            return "webp".to_string();
        }
        if value.contains("jpeg") || value.contains("jpg") {
            return "jpg".to_string();
        }
        if value.contains("png") {
            return "png".to_string();
        }
    }
    let data = picture.data();
    const SIGNATURES: &[(&[u8], &str)] = &[
        (b"\xFF\xD8\xFF", "jpg"),
        (b"\x89PNG\r\n\x1a\n", "png"),
        (b"GIF8", "gif"),
        (b"BM", "bmp"),
        (b"II*\0", "tif"),
        (b"MM\0*", "tif"),
    ];
    for (signature, ext) in SIGNATURES {
        if data.starts_with(signature) {
            return (*ext).to_string();
        }
    }
    if data.len() >= 12 && data.starts_with(b"RIFF") && data[8..].starts_with(b"WEBP") {
        return "webp".to_string();
    }
    // Embedded covers are overwhelmingly JPEGs — last resort.
    "jpg".to_string()
}

/// Persist the embedded cover (if any) to the app artwork cache and return
/// the cached absolute path. Covers are content-hashed, so identical art
/// is stored once no matter how many files embed it.
fn extract_artwork(
    tagged: &lofty::file::TaggedFile,
    cache_dir: &Path,
) -> Option<String> {
    use lofty::file::TaggedFileExt;
    let tag = tagged.primary_tag().or_else(|| tagged.first_tag())?;
    let pictures = tag.pictures();
    if pictures.is_empty() {
        return None;
    }
    let picture = pictures
        .iter()
        .find(|picture| picture.pic_type() == lofty::picture::PictureType::CoverFront)
        .unwrap_or(&pictures[0]);
    const MAX_ARTWORK_BYTES: usize = 4 * 1024 * 1024;
    if picture.data().is_empty() || picture.data().len() > MAX_ARTWORK_BYTES {
        return None;
    }
    let mut hasher = std::hash::DefaultHasher::new();
    picture.data().hash(&mut hasher);
    let hash = hasher.finish();
    if std::fs::create_dir_all(cache_dir).is_err() {
        return None;
    }
    let target = cache_dir.join(format!("art-{hash:016x}.{}", image_extension(picture)));
    if !target.exists() && std::fs::write(&target, picture.data()).is_err() {
        return None;
    }
    Some(target.to_string_lossy().into_owned())
}

fn track_from_path(path: &Path, artwork_cache: Option<&Path>) -> Track {
    let mut title = path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Unknown title".to_string());
    let mut artist = String::new();
    let mut album = String::new();
    let mut duration_secs = 0.0;
    let mut lyrics = String::new();

    let mut artwork = None;
    if let Ok(tagged) = lofty::read_from_path(path) {
        use lofty::file::{AudioFile, TaggedFileExt};
        duration_secs = tagged.properties().duration().as_secs_f64();
        if let Some(cache) = artwork_cache {
            artwork = extract_artwork(&tagged, cache);
        }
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
        artwork,
    }
}

fn scan_folder_blocking(root: &str, artwork_cache: Option<&Path>) -> Result<Vec<Track>, String> {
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
                // Safety backups are recoverable, but are not library recordings.
                if path.file_name().is_some_and(|name| name.eq_ignore_ascii_case(".islamiclib-backups")) { continue; }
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
                out.push(track_from_path(&path, artwork_cache));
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

fn artwork_cache_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().app_cache_dir().ok().map(|dir| dir.join("artwork"))
}

#[tauri::command]
async fn scan_folder(app: tauri::AppHandle, path: String) -> Result<Vec<Track>, String> {
    let cache = artwork_cache_dir(&app);
    tauri::async_runtime::spawn_blocking(move || scan_folder_blocking(&path, cache.as_deref()))
        .await
        .map_err(|err| err.to_string())?
}

/// Scan an explicit list of file paths (used by drag & drop). Directories are
/// skipped — dropping a folder goes through `scan_folder` instead. Missing or
/// unreadable files are dropped silently so one bad path never sinks a drop.
#[tauri::command]
async fn scan_files(app: tauri::AppHandle, paths: Vec<String>) -> Vec<Track> {
    let cache = artwork_cache_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        paths
            .into_iter()
            .filter_map(|path| {
                let path = PathBuf::from(path);
                let is_audio = path
                    .extension()
                    .and_then(|ext| ext.to_str())
                    .map(|ext| {
                        AUDIO_EXTENSIONS
                            .iter()
                            .any(|known| known.eq_ignore_ascii_case(ext))
                    })
                    .unwrap_or(false);
                if path.is_file() && is_audio {
                    Some(track_from_path(&path, cache.as_deref()))
                } else {
                    None
                }
            })
            .collect()
    })
    .await
    .unwrap_or_default()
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
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "tif" => "image/tiff",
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
mod outbound_safety_tests {
    use super::{
        is_allowed_extra_header, is_allowed_outbound_url, is_catalog_api_url, is_signed_r2_download_url, safe_media_path,
    };

    #[test]
    fn only_backend_and_github_hosts_are_reachable() {
        assert!(is_allowed_outbound_url("https://islamiclib.vercel.app/api/catalog/tracks?page=2"));
        assert!(is_allowed_outbound_url("https://github.com/ShariqYT/islamic_lib/releases"));
        // Credential leaks and internal addresses must never be reachable.
        assert!(!is_allowed_outbound_url("https://attacker.example/collect"));
        assert!(!is_allowed_outbound_url("http://169.254.169.254/latest/meta-data"));
        assert!(!is_allowed_outbound_url("http://127.0.0.1:8080/admin"));
        assert!(!is_allowed_outbound_url("file:///C:/Windows/System32/config"));
        // Userinfo cannot smuggle another host past the check.
        assert!(!is_allowed_outbound_url("https://islamiclib.vercel.app@evil.example/x"));
        assert!(!is_allowed_outbound_url("https://evil.example/?u=islamiclib.vercel.app"));
    }

    #[test]
    fn session_cookies_stay_on_the_catalog_host() {
        assert!(is_catalog_api_url("https://islamiclib.vercel.app/api/library/favorites"));
        assert!(!is_catalog_api_url("https://github.com/ShariqYT/islamic_lib"));
        assert!(!is_catalog_api_url("https://islamiclib.vercel.app.evil.example/"));
    }

    #[test]
    fn signed_downloads_are_restricted_to_r2_and_never_accept_local_hosts() {
        let signed = "https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/bucket/audio?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=test&X-Amz-Signature=test";
        assert!(is_signed_r2_download_url(signed));
        assert!(is_signed_r2_download_url("https://bucket.0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/audio?X-Amz-Algorithm=x&X-Amz-Credential=x&X-Amz-Signature=x"));
        assert!(!is_catalog_api_url(signed));
        assert!(!is_signed_r2_download_url("http://127.0.0.1/audio?X-Amz-Algorithm=x&X-Amz-Credential=x&X-Amz-Signature=x"));
        assert!(!is_signed_r2_download_url("https://evil.example/audio?X-Amz-Algorithm=x&X-Amz-Credential=x&X-Amz-Signature=x"));
        assert!(!is_signed_r2_download_url("https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/audio"));
    }

    #[test]
    fn caller_cannot_set_restricted_headers() {
        assert!(is_allowed_extra_header("Origin"));
        assert!(is_allowed_extra_header("x-auth-return-redirect"));
        assert!(!is_allowed_extra_header("Cookie"));
        assert!(!is_allowed_extra_header("Host"));
        assert!(!is_allowed_extra_header("Authorization"));
        assert!(!is_allowed_extra_header("Content-Length"));
    }

    #[test]
    fn media_paths_must_be_absolute_with_media_extension() {
        assert!(safe_media_path("/home/user/Music/nasheed.mp3").is_some());
        assert!(safe_media_path("C:\\Music\\nasheed.flac").is_some());
        assert!(safe_media_path("nasheed.mp3").is_none());
        assert!(safe_media_path("/home/user/../../etc/passwd").is_none());
        assert!(safe_media_path("/home/user/Music/../secret.mp3").is_none());
        assert!(safe_media_path("/home/user/.ssh/id_rsa").is_none());
        assert!(safe_media_path("").is_none());
    }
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
    let mut requested_url = None;
    for (key, value) in url::form_urlencoded::parse(query.as_bytes()) {
        match key.as_ref() {
            "path" => requested_path = Some(value.into_owned()),
            "token" => request_token = Some(value.into_owned()),
            "url" => requested_url = Some(value.into_owned()),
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
    if let Some(remote_url) = requested_url {
        // Remote proxy: stream a signed https URL through the loopback so
        // the WebView sees a CORS-clean, range-capable media source (which
        // is what lets the analyser/EQ react to online catalog audio).
        serve_remote_request(&mut stream, &remote_url, method, &range_header, &cors_headers, &origin);
        return;
    }
    let Some(path_value) = requested_path else {
        write_plain_response(&mut stream, 400, "Bad Request", b"missing path", &origin);
        return;
    };
    let Some(path) = safe_media_path(&path_value) else {
        write_plain_response(&mut stream, 415, "Unsupported Media Type", b"unsupported media type", &origin);
        return;
    };
    let ext = path.extension().and_then(|value| value.to_str()).unwrap_or("").to_lowercase();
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
    // Seek instead of buffering: stream the requested span in bounded
    // 64 KiB chunks below, so even full-file playback of a large FLAC
    // never allocates more than 64 KiB for the body.
    if file.seek(SeekFrom::Start(if status == 206 { start } else { 0 })).is_err() {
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
    // Bounded streaming: at most 64 KiB in flight, whatever the file size.
    let mut limited = (&file).take(content_length);
    let mut buf = [0u8; 64 * 1024];
    loop {
        match limited.read(&mut buf) {
            Ok(0) | Err(_) => break,
            Ok(n) => {
                if stream.write_all(&buf[..n]).is_err() {
                    break;
                }
            }
        }
    }
}

/// Proxy a signed remote media URL through the loopback server, preserving
/// single-range semantics and replying with the limiter's own CORS headers.
/// Bodies stream in bounded 64 KiB chunks, exactly like local files.
fn serve_remote_request(
    stream: &mut TcpStream,
    remote_url: &str,
    method: &str,
    range_header: &str,
    cors_headers: &str,
    origin: &str,
) {
    let trimmed = remote_url.trim();
    if trimmed.len() > 4096 || !trimmed.to_ascii_lowercase().starts_with("https://") {
        write_plain_response(stream, 400, "Bad Request", b"only https remote media can be proxied", origin);
        return;
    }
    // No overall timeout: a listened-to stream stays open for as long as the
    // user keeps it open. Only connect is bounded.
    let client = match reqwest::blocking::Client::builder()
        .user_agent("IslamicLibDesktop/0.2 (Tauri; Windows)")
        .connect_timeout(Duration::from_secs(15))
        .build()
    {
        Ok(client) => client,
        Err(_) => {
            write_plain_response(stream, 502, "Bad Gateway", b"remote audio unavailable", origin);
            return;
        }
    };
    let mut request = if method == "HEAD" { client.head(trimmed) } else { client.get(trimmed) };
    if !range_header.is_empty() {
        request = request.header(reqwest::header::RANGE, range_header);
    }
    let response = match request.send() {
        Ok(response) => response,
        Err(_) => {
            write_plain_response(stream, 502, "Bad Gateway", b"remote audio unavailable", origin);
            return;
        }
    };
    let status_code = response.status().as_u16();
    if !response.status().is_success() {
        // Typically an expired signature (403) or a missing object (404).
        write_plain_response(stream, status_code, "Upstream Error", b"remote audio unavailable", origin);
        return;
    }
    let upstream_headers = response.headers().clone();
    let content_length = upstream_headers
        .get(reqwest::header::CONTENT_LENGTH)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let content_range = upstream_headers
        .get(reqwest::header::CONTENT_RANGE)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let content_type = upstream_headers
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("audio/mpeg")
        .to_string();
    let reason = if status_code == 206 { "Partial Content" } else { "OK" };
    let mut head = format!(
        "HTTP/1.1 {status_code} {reason}\r\n{cors_headers}Content-Type: {content_type}\r\nAccept-Ranges: bytes\r\nCache-Control: no-store\r\nConnection: close\r\n"
    );
    if let Some(length) = &content_length {
        head.push_str(&format!("Content-Length: {length}\r\n"));
    }
    if let Some(range) = &content_range {
        head.push_str(&format!("Content-Range: {range}\r\n"));
    }
    head.push_str("\r\n");
    if stream.write_all(head.as_bytes()).is_err() || method == "HEAD" {
        return;
    }
    let limit = content_length.as_deref().and_then(|value| value.parse::<u64>().ok()).unwrap_or(u64::MAX);
    let mut limited = response.take(limit);
    let mut buf = [0u8; 64 * 1024];
    loop {
        match limited.read(&mut buf) {
            Ok(0) | Err(_) => break,
            Ok(n) => {
                if stream.write_all(&buf[..n]).is_err() {
                    break;
                }
            }
        }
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
// Online catalog bridge: HTTP client with a persisted session-cookie jar,
// offline downloads, native file picking and presigned uploads.
//
// The website (islamiclib.vercel.app) is the account/catalog backend. The
// desktop app talks to its JSON APIs from here (reqwest) so requests are
// not subject to WebView CORS, and the Auth.js session cookie is kept in a
// small JSON file inside the app-data folder so sign-in survives restarts
// (the website session itself lives up to 7 days).
// ---------------------------------------------------------------------------

use std::collections::HashMap;

struct CookieJar {
    map: Mutex<HashMap<String, String>>,
    file: PathBuf,
}

static COOKIE_JAR: OnceLock<CookieJar> = OnceLock::new();
static HTTP_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

#[derive(serde::Serialize)]
pub struct HttpResult {
    pub status: u16,
    pub body: String,
}

#[derive(serde::Serialize)]
pub struct DownloadedFileInfo {
    pub filename: String,
    pub path: String,
    #[serde(rename = "sizeBytes")]
    pub size_bytes: u64,
}

#[derive(serde::Serialize)]
pub struct PickedFileInfo {
    pub path: String,
    pub name: String,
    #[serde(rename = "sizeBytes")]
    pub size_bytes: u64,
}

fn app_data_dir(app: &tauri::AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("islamiclib-desktop"))
}

fn downloads_dir(app: &tauri::AppHandle) -> PathBuf {
    let dir = app_data_dir(app).join("downloads");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

fn http_client() -> &'static reqwest::Client {
    HTTP_CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("IslamicLibDesktop/0.2 (Tauri; Windows)")
            .timeout(Duration::from_secs(120))
            .build()
            .expect("could not build HTTP client")
    })
}

fn cookie_jar(app: &tauri::AppHandle) -> &'static CookieJar {
    COOKIE_JAR.get_or_init(|| {
        let file = app_data_dir(app).join("session-cookies.json");
        let mut map: HashMap<String, String> = HashMap::new();
        if let Ok(text) = std::fs::read_to_string(&file) {
            if let Ok(parsed) = serde_json::from_str::<HashMap<String, String>>(&text) {
                map = parsed;
            }
        }
        CookieJar {
            map: Mutex::new(map),
            file,
        }
    })
}

impl CookieJar {
    fn header(&self) -> String {
        let jar = self.map.lock().unwrap_or_else(|poison| poison.into_inner());
        jar.iter()
            .map(|(name, value)| format!("{name}={value}"))
            .collect::<Vec<_>>()
            .join("; ")
    }

    fn store_set_cookie(&self, header_value: &str) {
        // Keep only the name=value pair; attributes (Path, HttpOnly, ...)
        // are re-sent by us on every request to the same backend.
        let pair = header_value.split(';').next().unwrap_or("").trim();
        let Some((name, value)) = pair.split_once('=') else {
            return;
        };
        let name = name.trim().to_string();
        let value = value.trim().to_string();
        if name.is_empty() {
            return;
        }
        let mut jar = self.map.lock().unwrap_or_else(|poison| poison.into_inner());
        if value.is_empty() {
            jar.remove(&name);
        } else {
            jar.insert(name, value);
        }
        if let Ok(text) = serde_json::to_string(&*jar) {
            if let Some(parent) = self.file.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            write_private_file(&self.file, text.as_bytes());
        }
    }

    fn clear(&self) {
        {
            let mut jar = self.map.lock().unwrap_or_else(|poison| poison.into_inner());
            jar.clear();
        }
        let _ = std::fs::remove_file(&self.file);
    }
}

/// Writes a file readable only by the current user (the session cookie jar).
fn write_private_file(path: &Path, bytes: &[u8]) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        if let Ok(mut file) = std::fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .mode(0o600)
            .open(path)
        {
            let _ = file.write_all(bytes);
            return;
        }
    }
    let _ = std::fs::write(path, bytes);
}

#[tauri::command]
async fn http_request(
    app: tauri::AppHandle,
    method: String,
    url: String,
    body: Option<String>,
    content_type: Option<String>,
    extra_headers: Option<HashMap<String, String>>,
) -> Result<HttpResult, String> {
    if !is_allowed_outbound_url(&url) {
        return Err("refusing to call a host outside the IslamicLib API".to_string());
    }
    let jar = cookie_jar(&app);
    let client = http_client().clone();
    let mut request = match method.to_ascii_uppercase().as_str() {
        "GET" => client.get(&url),
        "POST" => client.post(&url),
        "PUT" => client.put(&url),
        "PATCH" => client.patch(&url),
        "DELETE" => client.delete(&url),
        other => {
            return Err(format!("unsupported HTTP method {other}"));
        }
    };
    // The session cookie belongs to the catalog API only: it is never
    // attached to a GitHub request or to any other allowed host.
    let cookie = jar.header();
    if !cookie.is_empty() && is_catalog_api_url(&url) {
        request = request.header("Cookie", cookie);
    }
    if let Some(headers) = extra_headers {
        for (name, value) in headers {
            // Restricted headers are set by the bridge itself so a caller can
            // never smuggle a second Cookie / Host / Authorization pair.
            if is_allowed_extra_header(&name) {
                request = request.header(&name, &value);
            }
        }
    }
    if let Some(content_type) = content_type {
        request = request.header("Content-Type", content_type);
    }
    request = request.header("Accept", "application/json");
    if let Some(body) = body {
        request = request.body(body);
    }
    let response = request
        .send()
        .await
        .map_err(|err| format!("network request failed: {err}"))?;
    let status = response.status().as_u16();
    for value in response.headers().get_all(reqwest::header::SET_COOKIE).iter() {
        if let Ok(text) = value.to_str() {
            jar.store_set_cookie(text);
        }
    }
    let text = response
        .text()
        .await
        .map_err(|err| format!("could not read response: {err}"))?;
    Ok(HttpResult {
        status,
        body: text,
    })
}

/// Fetch the current user's private avatar without exposing session cookies to
/// the webview or to the signed storage host. Never follow untrusted redirects.
#[tauri::command]
async fn fetch_account_avatar(app: tauri::AppHandle, base_url: String) -> Result<Option<Vec<u8>>, String> {
    let parsed = reqwest::Url::parse(&base_url).map_err(|_| "Invalid account host".to_string())?;
    if parsed.scheme() != "https" || !parsed.username().is_empty() || parsed.password().is_some()
        || parsed.port().is_some() || parsed.path() != "/" || parsed.query().is_some() || parsed.fragment().is_some()
        || !matches!(parsed.host_str(), Some("islamiclib.vercel.app" | "www.islamiclib.vercel.app")) {
        return Err("Untrusted account host".to_string());
    }
    let client = reqwest::Client::builder().redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(30)).build().map_err(|_| "Could not create avatar client".to_string())?;
    let cookie = cookie_jar(&app).header();
    if cookie.is_empty() { return Err("Sign in to load your profile photo".to_string()); }
    let response = client.get(format!("{}/api/account/avatar", parsed.origin().ascii_serialization()))
        .header(reqwest::header::COOKIE, cookie).send().await.map_err(|_| "Could not fetch profile photo".to_string())?;
    if response.status() == reqwest::StatusCode::NOT_FOUND { return Ok(None); }
    if response.status() != reqwest::StatusCode::FOUND { return Err("Could not load profile photo".to_string()); }
    let url = response.headers().get(reqwest::header::LOCATION).and_then(|value| value.to_str().ok()).ok_or("Missing profile photo URL")?;
    if !is_signed_r2_download_url(url) { return Err("Untrusted profile photo URL".to_string()); }
    let mut image = client.get(url).send().await.map_err(|_| "Could not load profile photo".to_string())?;
    if !image.status().is_success() { return Err("Could not load profile photo".to_string()); }
    let content_type = image.headers().get(reqwest::header::CONTENT_TYPE).and_then(|value| value.to_str().ok()).unwrap_or("").split(';').next().unwrap_or("");
    if !matches!(content_type, "image/jpeg" | "image/png" | "image/webp") { return Err("Unsupported profile photo".to_string()); }
    const MAX_AVATAR_BYTES: usize = 3 * 1024 * 1024;
    if image.content_length().is_some_and(|length| length > MAX_AVATAR_BYTES as u64) { return Err("Profile photo is too large".to_string()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = image.chunk().await.map_err(|_| "Could not read profile photo".to_string())? {
        if bytes.len() + chunk.len() > MAX_AVATAR_BYTES { return Err("Profile photo is too large".to_string()); }
        bytes.extend_from_slice(&chunk);
    }
    Ok(Some(bytes))
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct AudioTagEdit {
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    genre: Option<String>,
    year: Option<u32>,
    artwork_jpeg: Option<Vec<u8>>,
    remove_artwork: bool,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct AudioTagSaveResult { path: String, backup_path: Option<String> }

/// Save an edited copy or replace the original only after preserving a backup.
#[tauri::command]
async fn export_tagged_audio(path: String, edit: AudioTagEdit, save_mode: String) -> Result<Option<AudioTagSaveResult>, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<Option<AudioTagSaveResult>, String> {
        let source = safe_media_path(&path).ok_or("Invalid audio file path")?;
        let ext = source.extension().and_then(|x| x.to_str()).unwrap_or("").to_ascii_lowercase();
        if !["mp3", "flac", "m4a", "ogg", "opus", "wav"].contains(&ext.as_str()) { return Err("This audio format is not supported by the editor.".into()); }
        if [&edit.title, &edit.artist, &edit.album, &edit.genre].iter().filter_map(|value| value.as_ref()).any(|value| value.len() > 1000 || value.contains('\0')) { return Err("A tag is too long or invalid.".into()); }
        if edit.year.is_some_and(|year| year == 0 || year > 9999) { return Err("Invalid year.".into()); }
        if edit.remove_artwork && edit.artwork_jpeg.is_some() { return Err("Choose either a new cover or remove the existing cover.".into()); }
        if let Some(bytes) = &edit.artwork_jpeg {
            if bytes.len() > 3 * 1024 * 1024 || !bytes.starts_with(b"\xff\xd8\xff") { return Err("Invalid or oversized artwork.".into()); }
        }
        if save_mode == "original" {
            let backup = audio_tag_editor::replace_original(&source, edit)?;
            return Ok(Some(AudioTagSaveResult { path: source.to_string_lossy().into_owned(), backup_path: Some(backup.to_string_lossy().into_owned()) }));
        }
        if save_mode != "copy" { return Err("Choose a valid save option.".into()); }
        let original = std::fs::File::open(&source).map_err(|_| "Could not open the original recording.")?;
        let filename = source.file_stem().and_then(|s| s.to_str()).unwrap_or("recording");
        let suggested = format!("{filename} - edited.{ext}");
        let destination = match rfd::FileDialog::new().set_title("Save an edited copy")
            .set_file_name(&suggested).add_filter("Audio", &[ext.as_str()]).save_file() {
                Some(path) => path,
                None => return Ok(None),
            };
        if destination.extension().and_then(|s| s.to_str()).map(|s| s.to_ascii_lowercase()).as_deref() != Some(ext.as_str()) {
            return Err("The edited copy must use the same file extension as the original.".into());
        }
        drop(original);
        audio_tag_editor::write_edited_copy(&source, &destination, edit)?;
        Ok(Some(AudioTagSaveResult { path: destination.to_string_lossy().into_owned(), backup_path: None }))
    }).await.map_err(|_| "The metadata editor stopped unexpectedly.".to_string())?
}

#[tauri::command]
fn http_clear_cookies(app: tauri::AppHandle) {
    cookie_jar(&app).clear();
}

#[tauri::command]
async fn download_file(
    app: tauri::AppHandle,
    url: String,
    filename: String,
) -> Result<DownloadedFileInfo, String> {
    if !is_catalog_api_url(&url) && !is_signed_r2_download_url(&url) {
        return Err("refusing an untrusted download URL".to_string());
    }
    // Keep the last path component only: the download must land directly in
    // the app's downloads folder, never in a sub-path or the parent directory.
    let leaf = filename
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("")
        .trim()
        .trim_start_matches('.');
    let safe_name: String = leaf
        .chars()
        .map(|ch| {
            if matches!(ch, ':' | '*' | '?' | '"' | '<' | '>' | '|') || ch.is_control() {
                ' '
            } else {
                ch
            }
        })
        .collect();
    let safe_name = safe_name.trim().to_string();
    if safe_name.is_empty() || safe_name == "." || safe_name == ".." {
        return Err("invalid download filename".to_string());
    }
    let dir = downloads_dir(&app);
    let target = dir.join(&safe_name);
    if target.parent() != Some(dir.as_path()) {
        return Err("invalid download destination".to_string());
    }
    // Download links are already signed; never follow redirects to an
    // unvalidated host or forward the session cookie to object storage.
    let download_client = reqwest::Client::builder()
        .user_agent("IslamicLibDesktop/0.2 (Tauri; Windows)")
        .timeout(Duration::from_secs(120))
        .redirect(reqwest::redirect::Policy::none())
        .build().map_err(|err| format!("could not start download: {err}"))?;
    let mut request = download_client.get(&url);
    let cookie = cookie_jar(&app).header();
    if !cookie.is_empty() && is_catalog_api_url(&url) {
        request = request.header("Cookie", cookie);
    }
    let mut response = request
        .send()
        .await
        .map_err(|err| format!("download request failed: {err}"))?;
    if !response.status().is_success() {
        return Err(format!("download failed with status {}", response.status()));
    }
    // Write incrementally instead of holding the entire recording in RAM.
    use std::io::Write;
    let temp = target.with_extension("download-part");
    let result: Result<u64, String> = async {
        let mut file = std::fs::File::create(&temp).map_err(|err| format!("could not create download: {err}"))?;
        let mut size = 0u64;
        while let Some(chunk) = response.chunk().await.map_err(|err| format!("download failed: {err}"))? {
            file.write_all(&chunk).map_err(|err| format!("could not save download: {err}"))?;
            size += chunk.len() as u64;
        }
        drop(file);
        std::fs::rename(&temp, &target).map_err(|err| format!("could not finish download: {err}"))?;
        Ok(size)
    }.await;
    if result.is_err() { let _ = std::fs::remove_file(&temp); }
    let size = result?;
    Ok(DownloadedFileInfo {
        filename: safe_name,
        path: target.to_string_lossy().into_owned(),
        size_bytes: size,
    })
}

#[tauri::command]
fn list_downloads(app: tauri::AppHandle) -> Result<Vec<DownloadedFileInfo>, String> {
    let dir = downloads_dir(&app);
    let mut out = Vec::new();
    let entries = std::fs::read_dir(&dir).map_err(|err| err.to_string())?;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);
        out.push(DownloadedFileInfo {
            filename: path
                .file_name()
                .map(|name| name.to_string_lossy().into_owned())
                .unwrap_or_default(),
            path: path.to_string_lossy().into_owned(),
            size_bytes,
        });
    }
    out.sort_by(|a, b| a.filename.cmp(&b.filename));
    Ok(out)
}

#[tauri::command]
fn delete_download(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let dir = downloads_dir(&app);
    let dir_canonical = dir
        .canonicalize()
        .map_err(|err| format!("downloads folder unavailable: {err}"))?;
    let target = PathBuf::from(&path);
    let target_canonical = target
        .canonicalize()
        .map_err(|err| format!("file not found: {err}"))?;
    if !target_canonical.starts_with(&dir_canonical) {
        return Err("refusing to delete a file outside the downloads folder".to_string());
    }
    std::fs::remove_file(&target_canonical).map_err(|err| err.to_string())
}

#[tauri::command]
fn pick_file(kind: String) -> Option<PickedFileInfo> {
    let dialog = rfd::FileDialog::new();
    let dialog = if kind == "artwork" {
        dialog
            .set_title("Choose artwork")
            .add_filter("Images", &["jpg", "jpeg", "png", "webp"])
    } else {
        dialog
            .set_title("Choose an audio recording")
            .add_filter("Audio", &["mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac", "webm"])
    };
    let path = dialog.pick_file()?;
    let size_bytes = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
    Some(PickedFileInfo {
        name: path
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default(),
        path: path.to_string_lossy().into_owned(),
        size_bytes,
    })
}

#[tauri::command]
async fn upload_file(
    url: String,
    path: String,
    content_type: String,
) -> Result<(), String> {
    if !url.trim().to_ascii_lowercase().starts_with("https://") {
        return Err("uploads must use https".to_string());
    }
    let bytes = std::fs::read(&path).map_err(|err| format!("could not read file: {err}"))?;
    let response = http_client()
        .put(&url)
        .header("Content-Type", &content_type)
        .body(bytes)
        .send()
        .await
        .map_err(|err| format!("upload failed: {err}"))?;
    if !response.status().is_success() {
        return Err(format!("upload failed with status {}", response.status()));
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// App entry point
// ---------------------------------------------------------------------------

/// Native OS-level backdrop blur. CSS backdrop-filter cannot blur what is
/// behind a transparent window on Windows/Linux (it only affects DOM inside
/// the WebView), so the desktop/apps behind the window stay sharp. The
/// window-vibrancy crate applies the real OS blur: Acrylic on Windows
/// live-blurs everything behind the window (desktop, other apps, text) — the
/// Windows 11 equivalent of iOS liquid glass. Mica only samples the
/// wallpaper, so Acrylic is preferred; fall back to Mica (Win11 22H2+), then
/// to no-op. On macOS use the native NSVisualEffect (HudWindow).
#[cfg(target_os = "windows")]
fn apply_native_effects_with_options(
    window: &tauri::WebviewWindow,
    mode: Option<&str>,
    power_mode: Option<&str>,
    surface_material: Option<&str>,
) {
    use window_vibrancy::{apply_acrylic, apply_mica, clear_acrylic, clear_mica};
    let is_light = matches!(mode, Some("light"));
    let is_opaque = matches!(power_mode, Some("power-saver"))
        || matches!(surface_material, Some("solid"));
    if is_opaque {
        let _ = clear_acrylic(window);
        let _ = clear_mica(window);
        // The webview paints an opaque theme surface in power saving mode.
        // Do not re-enable Acrylic here: an opaque tint still activates DWM blur.
        return;
    }
    let tint = if is_light {
        // Warm high-clarity ivory tint for Light Mode so dark text stays crisp
        (246, 244, 239, 215)
    } else {
        // Deep translucent tint for Dark Mode
        (20, 24, 32, 125)
    };
    // Balanced mode prefers wallpaper-backed Mica; Full Effects keeps live
    // Acrylic when the platform supports it.
    let result = if matches!(power_mode, Some("performance")) {
        apply_acrylic(window, Some(tint)).or_else(|_| apply_mica(window, Some(!is_light)))
    } else {
        apply_mica(window, Some(!is_light)).or_else(|_| apply_acrylic(window, Some(tint)))
    };
    let _ = result;
}

#[cfg(target_os = "windows")]
fn apply_native_effects(window: &tauri::WebviewWindow) {
    apply_native_effects_with_options(window, Some("dark"), Some("balanced"), Some("acrylic"));
}

#[cfg(target_os = "macos")]
fn apply_native_effects_with_options(
    window: &tauri::WebviewWindow,
    _mode: Option<&str>,
    _power_mode: Option<&str>,
    _surface_material: Option<&str>,
) {
    apply_native_effects(window);
}

#[cfg(target_os = "macos")]
fn apply_native_effects(window: &tauri::WebviewWindow) {
    use window_vibrancy::{
        apply_vibrancy, NSVisualEffectMaterial, NSVisualEffectState,
    };
    let _ = apply_vibrancy(
        window,
        NSVisualEffectMaterial::HudWindow,
        Some(NSVisualEffectState::Active),
        Some(16.0),
    );
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn apply_native_effects_with_options(
    _window: &tauri::WebviewWindow,
    _mode: Option<&str>,
    _power_mode: Option<&str>,
    _surface_material: Option<&str>,
) {
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn apply_native_effects(_window: &tauri::WebviewWindow) {}

/// The DWM/acrylic composition can be dropped when a frameless transparent
/// window toggles maximize/fullscreen or changes light/dark mode or power mode.
#[tauri::command]
fn reapply_window_effects(
    window: tauri::WebviewWindow,
    mode: Option<String>,
    power_mode: Option<String>,
    surface_material: Option<String>,
) {
    apply_native_effects_with_options(
        &window,
        mode.as_deref(),
        power_mode.as_deref(),
        surface_material.as_deref(),
    );
}

/// Query Windows master output volume as a percentage (0.0..=100.0) using
/// Core Audio `IAudioEndpointVolume::GetMasterVolumeLevelScalar`.
#[tauri::command]
fn get_system_volume() -> Option<f32> {
    #[cfg(target_os = "windows")]
    unsafe {
        use std::ffi::c_void;
        #[repr(C)]
        struct Guid {
            data1: u32,
            data2: u16,
            data3: u16,
            data4: [u8; 8],
        }
        #[link(name = "ole32")]
        extern "system" {
            fn CoInitializeEx(pv_reserved: *mut c_void, dw_co_init: u32) -> i32;
            fn CoCreateInstance(
                rclsid: *const Guid,
                p_unk_outer: *mut c_void,
                dw_cls_context: u32,
                riid: *const Guid,
                ppv: *mut *mut c_void,
            ) -> i32;
        }
        const CLSID_MMDEVICE_ENUMERATOR: Guid = Guid {
            data1: 0xBCDE0395,
            data2: 0xE52F,
            data3: 0x467C,
            data4: [0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E],
        };
        const IID_IMMDEVICE_ENUMERATOR: Guid = Guid {
            data1: 0xA95664D2,
            data2: 0x9614,
            data3: 0x4F35,
            data4: [0xA7, 0x46, 0xDE, 0x8D, 0xB6, 0x36, 0x17, 0xE6],
        };
        const IID_IAUDIO_ENDPOINT_VOLUME: Guid = Guid {
            data1: 0x5CDF2C82,
            data2: 0x841E,
            data3: 0x4546,
            data4: [0x97, 0x22, 0x0C, 0xF7, 0x40, 0x78, 0x22, 0x9A],
        };
        let _ = CoInitializeEx(std::ptr::null_mut(), 0x2); // COINIT_APARTMENTTHREADED
        let mut enumerator: *mut c_void = std::ptr::null_mut();
        let hr = CoCreateInstance(
            &CLSID_MMDEVICE_ENUMERATOR,
            std::ptr::null_mut(),
            0x17, // CLSCTX_ALL
            &IID_IMMDEVICE_ENUMERATOR,
            &mut enumerator,
        );
        if hr < 0 || enumerator.is_null() {
            return Some(100.0);
        }
        type ReleaseFn = unsafe extern "system" fn(*mut c_void) -> u32;
        type GetDefaultAudioEndpointFn =
            unsafe extern "system" fn(*mut c_void, u32, u32, *mut *mut c_void) -> i32;
        type ActivateFn = unsafe extern "system" fn(
            *mut c_void,
            *const Guid,
            u32,
            *const c_void,
            *mut *mut c_void,
        ) -> i32;
        type GetMasterVolumeLevelScalarFn =
            unsafe extern "system" fn(*mut c_void, *mut f32) -> i32;

        let enum_vtbl = *(enumerator as *const *const usize);
        let get_endpoint: GetDefaultAudioEndpointFn =
            std::mem::transmute(*enum_vtbl.add(4));
        let release_enum: ReleaseFn = std::mem::transmute(*enum_vtbl.add(2));

        let mut device: *mut c_void = std::ptr::null_mut();
        // eRender = 0, eMultimedia = 1
        let hr_dev = get_endpoint(enumerator, 0, 1, &mut device);
        if hr_dev < 0 || device.is_null() {
            release_enum(enumerator);
            return Some(100.0);
        }

        let dev_vtbl = *(device as *const *const usize);
        let activate: ActivateFn = std::mem::transmute(*dev_vtbl.add(3));
        let release_dev: ReleaseFn = std::mem::transmute(*dev_vtbl.add(2));

        let mut endpoint_vol: *mut c_void = std::ptr::null_mut();
        let hr_act = activate(
            device,
            &IID_IAUDIO_ENDPOINT_VOLUME,
            0x17,
            std::ptr::null(),
            &mut endpoint_vol,
        );
        if hr_act < 0 || endpoint_vol.is_null() {
            release_dev(device);
            release_enum(enumerator);
            return Some(100.0);
        }

        let vol_vtbl = *(endpoint_vol as *const *const usize);
        let get_scalar: GetMasterVolumeLevelScalarFn =
            std::mem::transmute(*vol_vtbl.add(9));
        let release_vol: ReleaseFn = std::mem::transmute(*vol_vtbl.add(2));

        let mut scalar: f32 = 1.0;
        let hr_vol = get_scalar(endpoint_vol, &mut scalar);

        release_vol(endpoint_vol);
        release_dev(device);
        release_enum(enumerator);

        if hr_vol >= 0 {
            return Some((scalar * 100.0).clamp(0.0, 100.0));
        }
        Some(100.0)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Some(100.0)
    }
}

#[tauri::command]
fn show_main_window(window: tauri::WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();
}

// The update path intentionally obtains its own GitHub release metadata rather
// than accepting a URL, filename or checksum from the webview.
static UPDATE_RUNNING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
static UPDATE_CANCELLED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

#[derive(Clone, serde::Serialize)]
struct UpdateProgress { downloaded: u64, total: u64 }

#[tauri::command]
fn cancel_installer_download() {
    UPDATE_CANCELLED.store(true, std::sync::atomic::Ordering::SeqCst);
}

#[tauri::command]
async fn download_and_open_installer(app: tauri::AppHandle) -> Result<(), String> {
    use std::sync::atomic::Ordering;
    if UPDATE_RUNNING.compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst).is_err() {
        return Err("An update download is already running.".into());
    }
    UPDATE_CANCELLED.store(false, Ordering::SeqCst);
    let result = tauri::async_runtime::spawn_blocking(move || download_installer_inner(&app)).await;
    UPDATE_RUNNING.store(false, Ordering::SeqCst);
    result.map_err(|e| format!("Update worker failed: {e}"))?
}

fn download_installer_inner(app: &tauri::AppHandle) -> Result<(), String> {
    use sha2::{Digest, Sha256};
    use std::sync::atomic::Ordering;
    const MAX: u64 = 250 * 1024 * 1024;
    let client = reqwest::blocking::Client::builder()
        .user_agent("IslamicLib-Desktop-Updater")
        .timeout(Duration::from_secs(600))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            let u = attempt.url();
            if attempt.previous().len() < 8 && u.scheme() == "https" &&
                matches!(u.host_str(), Some("github.com" | "release-assets.githubusercontent.com" | "objects.githubusercontent.com")) {
                attempt.follow()
            } else { attempt.stop() }
        }))
        .build().map_err(|e| e.to_string())?;
    let response = client.get("https://api.github.com/repos/ShariqYT/islamic_lib/releases/latest")
        .header("Accept", "application/vnd.github+json")
        .send().map_err(|e| format!("Release check failed: {e}"))?
        .error_for_status().map_err(|e| format!("Release check failed: {e}"))?;
    let release: serde_json::Value = response.json().map_err(|e| format!("Invalid release metadata: {e}"))?;
    let tag = release["tag_name"].as_str().ok_or("Release tag is missing.")?;
    let version = tag.strip_prefix('v').ok_or("Invalid release tag.")?;
    let components: Vec<&str> = version.split('.').collect();
    if components.len() != 3 || components.iter().any(|part| part.is_empty() || !part.bytes().all(|b| b.is_ascii_digit())) {
        return Err("Invalid release version.".into());
    }
    let versioned_name = format!("IslamicLib_{version}_x64-setup.exe");
    let asset = release["assets"].as_array().and_then(|assets| {
        assets.iter().find(|a| a["name"].as_str() == Some("IslamicLib-Windows-Setup.exe"))
            .or_else(|| assets.iter().find(|a| a["name"].as_str() == Some(versioned_name.as_str())))
    }).ok_or("The latest release has no NSIS setup installer.")?;
    let expected_name = asset["name"].as_str().ok_or("Installer name is missing.")?;
    let url = asset["browser_download_url"].as_str().ok_or("NSIS setup download URL is missing.")?;
    let parsed = url::Url::parse(url).map_err(|_| "Invalid NSIS setup download URL.")?;
    let expected_path = format!("/ShariqYT/islamic_lib/releases/download/{tag}/{expected_name}");
    if parsed.scheme() != "https" || parsed.host_str() != Some("github.com") || parsed.port().is_some() ||
       !parsed.username().is_empty() || parsed.password().is_some() || parsed.query().is_some() || parsed.fragment().is_some() ||
       parsed.path() != expected_path {
        return Err("The NSIS setup URL is not an official release asset.".into());
    }
    let digest = asset["digest"].as_str().and_then(|s| s.strip_prefix("sha256:"))
        .filter(|s| s.len() == 64 && s.bytes().all(|c| c.is_ascii_hexdigit()))
        .ok_or("The NSIS setup release checksum is missing.")?.to_ascii_lowercase();
    let total = asset["size"].as_u64().filter(|n| *n > 0 && *n <= MAX).ok_or("Invalid NSIS setup size.")?;
    if UPDATE_CANCELLED.load(Ordering::SeqCst) { return Err("Download cancelled.".into()); }
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("updates");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis();
    let target = dir.join(format!("IslamicLib-update-{stamp}.exe"));
    let result = (|| -> Result<(), String> {
        let mut response = client.get(parsed).send().map_err(|e| format!("Download failed: {e}"))?
            .error_for_status().map_err(|e| format!("Download failed: {e}"))?;
        let mut output = File::create(&target).map_err(|e| e.to_string())?;
        let mut hasher = Sha256::new();
        let mut written = 0u64;
        let mut buffer = [0u8; 65536];
        loop {
            if UPDATE_CANCELLED.load(Ordering::SeqCst) { return Err("Download cancelled.".into()); }
            let n = response.read(&mut buffer).map_err(|e| e.to_string())?;
            if n == 0 { break; }
            written += n as u64;
            if written > total || written > MAX { return Err("NSIS setup exceeds the expected size.".into()); }
            output.write_all(&buffer[..n]).map_err(|e| e.to_string())?;
            hasher.update(&buffer[..n]);
            let _ = app.emit("installer-download-progress", UpdateProgress { downloaded: written, total });
        }
        output.flush().map_err(|e| e.to_string())?;
        drop(output);
        let actual_digest: String = hasher.finalize().iter().map(|byte| format!("{byte:02x}")).collect();
        if written != total || actual_digest != digest { return Err("The NSIS setup did not match the release checksum.".into()); }
        if UPDATE_CANCELLED.load(Ordering::SeqCst) { return Err("Download cancelled.".into()); }
        #[cfg(target_os = "windows")]
        {
            std::process::Command::new(&target)
                .spawn().map_err(|e| format!("Could not open the NSIS setup: {e}"))?;
            Ok(())
        }
        #[cfg(not(target_os = "windows"))]
        { Err("The NSIS setup installer can only be opened on Windows.".into()) }
    })();
    if result.is_err() { let _ = std::fs::remove_file(target); }
    result
}

// Explorer launches the same executable for each Open with action. Keep the
// files until the frontend has subscribed and finished restoring its library.
#[derive(Default)]
struct PendingOpenFiles(Mutex<Vec<String>>);

fn open_audio_arguments(args: &[String], cwd: &str) -> Vec<String> {
    args.iter().skip(1).filter_map(|arg| {
        if arg.starts_with('-') || arg.contains('\0') { return None; }
        let path = PathBuf::from(arg);
        let path = if path.is_absolute() { path } else { PathBuf::from(cwd).join(path) };
        let extension = path.extension()?.to_str()?.to_ascii_lowercase();
        if !AUDIO_EXTENSIONS.contains(&extension.as_str()) || !path.is_file() { return None; }
        let value = path.to_string_lossy().into_owned();
        safe_media_path(&value).map(|_| value)
    }).take(100).collect()
}

#[cfg(test)]
mod open_file_tests {
    use super::*;

    #[test]
    fn ignores_flags_directories_and_non_audio_files() {
        let cwd = std::env::temp_dir();
        let file = cwd.join(format!("islamiclib-open-test-{}.MP3", std::process::id()));
        std::fs::write(&file, b"test").unwrap();
        let args = vec!["app".into(), "--flag".into(), cwd.to_string_lossy().into_owned(), file.to_string_lossy().into_owned()];
        let result = open_audio_arguments(&args, &cwd.to_string_lossy());
        assert_eq!(result, vec![file.to_string_lossy().into_owned()]);
        std::fs::remove_file(file).unwrap();
    }
}

#[tauri::command]
fn take_open_files(state: tauri::State<'_, PendingOpenFiles>) -> Vec<String> {
    match state.0.lock() {
        Ok(mut pending) => std::mem::take(&mut *pending),
        Err(_) => Vec::new(),
    }
}

pub fn run() {
    // Keep the command name `media_server_base` unshadowed: Tauri's
    // generate_handler! resolves the command function by that identifier.
    let media_server_url = start_media_server().expect("could not start local audio server");
    MEDIA_SERVER_BASE
        .set(media_server_url)
        .expect("local audio server may only start once");

    let initial_args: Vec<String> = std::env::args().collect();
    let initial_cwd = std::env::current_dir().unwrap_or_default().to_string_lossy().into_owned();
    let pending = PendingOpenFiles(Mutex::new(open_audio_arguments(&initial_args, &initial_cwd)));
    tauri::Builder::default()
        .manage(pending)
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            let files = open_audio_arguments(&args, &cwd);
            if !files.is_empty() {
                if let Ok(mut pending) = app.state::<PendingOpenFiles>().0.lock() {
                    pending.extend(files.into_iter().take(100));
                }
                let _ = app.emit("open-files-available", ());
            }
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            scan_folder,
            scan_files,
            take_open_files,
            download_and_open_installer,
            cancel_installer_download,
            pick_folder,
            reveal_file,
            default_music_folder,
            media_server_base,
            http_request,
            fetch_account_avatar,
            export_tagged_audio,
            http_clear_cookies,
            download_file,
            list_downloads,
            delete_download,
            pick_file,
            upload_file,
            reapply_window_effects,
            get_system_volume,
            show_main_window
        ])
        .on_window_event(|window, event| {
            // Exit the whole process when the user closes the player window.
            if window.label() == "main"
                && matches!(event, tauri::WindowEvent::CloseRequested { .. })
            {
                window.app_handle().exit(0);
            }
        })


        .setup(|app| {
            let window = app
                .get_webview_window("main")
                .expect("main window is missing");

            apply_native_effects(&window);

            // Safety fallback: if the frontend hasn't called show_main_window
            // within 900ms, show the window automatically so it never stays hidden.
            let win_clone = window.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(900));
                if !win_clone.is_visible().unwrap_or(true) {
                    let _ = win_clone.show();
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the IslamicLib desktop app");
}
