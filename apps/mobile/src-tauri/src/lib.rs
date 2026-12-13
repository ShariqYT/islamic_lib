use std::time::Duration;
use std::io::Write;
use tauri::Manager;

/// Read-only catalog endpoint. Never accepts a caller-provided URL or credentials.
#[tauri::command]
async fn catalog_search(query: String, page: u32) -> Result<serde_json::Value, String> {
    let query = query.trim();
    if query.chars().count() > 100 || page == 0 || page > 10_000 {
        return Err("Invalid search request".into());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::none())
        .build().map_err(|_| "Could not initialize network client")?;
    let response = client.get("https://islamiclib.vercel.app/api/catalog/tracks")
        .query(&[("q", query), ("page", &page.to_string()), ("limit", "30")])
        .send().await.map_err(|_| "Could not connect to the catalog")?;
    if !response.status().is_success() { return Err("The catalog is temporarily unavailable".into()); }
    response.json().await.map_err(|_| "The catalog returned an invalid response".into())
}

/// Public discovery endpoints, restricted to fixed routes and validated identifiers.
#[tauri::command]
async fn catalog_discovery(kind: String, id: Option<String>, page: u32) -> Result<serde_json::Value, String> {
    if page == 0 || page > 10_000 { return Err("Invalid page".into()); }
    let path = match kind.as_str() {
        "trending" => "trending".to_string(),
        "new-releases" => "new-releases".to_string(),
        "public-playlists" => "public-playlists".to_string(),
        "playlist" => {
            let value = id.ok_or("Missing playlist identifier")?;
            if value.len() != 24 || !value.bytes().all(|b| b.is_ascii_hexdigit()) { return Err("Invalid playlist identifier".into()); }
            format!("public-playlists/{value}")
        },
        _ => return Err("Unknown catalog endpoint".into()),
    };
    let client = reqwest::Client::builder().timeout(Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "Could not initialize network client")?;
    let response = client.get(format!("https://islamiclib.vercel.app/api/catalog/{path}"))
        .query(&[("page", page.to_string()), ("limit", "24".to_string())])
        .send().await.map_err(|_| "Could not load discovery")?;
    if !response.status().is_success() { return Err("Discovery is temporarily unavailable".into()); }
    let mut response = response;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not load discovery")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid catalog response".into())
}

/// Read a published catalog detail via a fixed HTTPS origin and safe URL segments.
#[tauri::command]
async fn catalog_detail(kind: String, slug: String, page: u32) -> Result<serde_json::Value, String> {
    if !["track", "artist", "album"].contains(&kind.as_str()) || !valid_slug(&slug) || page == 0 || page > 10_000 { return Err("Invalid catalog item".into()); }
    let mut url = reqwest::Url::parse("https://islamiclib.vercel.app/api/catalog/detail/").map_err(|_| "Invalid service URL")?;
    url.path_segments_mut().map_err(|_| "Invalid service URL")?.pop_if_empty().push(&kind).push(&slug);
    let client = reqwest::Client::builder().timeout(Duration::from_secs(15)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "Could not initialize network client")?;
    let mut response = client.get(url).query(&[("page", page)]).send().await.map_err(|_| "Could not load catalog item")?;
    if !response.status().is_success() { return Err("Catalog item unavailable".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not read catalog item")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Catalog response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid catalog response".into())
}

/// Fetch only a known Hisn chapter; callers cannot select an arbitrary host.
#[tauri::command]
async fn hisn_chapter(id: u32) -> Result<serde_json::Value, String> {
    if !(1..=132).contains(&id) { return Err("Invalid chapter".into()); }
    let client = reqwest::Client::builder().timeout(Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::none()).build()
        .map_err(|_| "Could not initialize network client")?;
    let response = client.get(format!("https://islamiclib.vercel.app/api/worship/hisn/{id}"))
        .send().await.map_err(|_| "Could not load the chapter")?;
    if !response.status().is_success() { return Err("Chapter temporarily unavailable".into()); }
    if response.content_length().unwrap_or(0) > 1_000_000 { return Err("Chapter response too large".into()); }
    let mut response = response;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not load the chapter")? {
        if bytes.len() + chunk.len() > 1_000_000 { return Err("Chapter response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid chapter response".into())
}

// Authentication is scoped to the catalog origin. The cookie jar is held in
// memory, never returned to the WebView, and is discarded on sign-out.
struct AccountClient(std::sync::Mutex<reqwest::Client>);

fn new_account_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .cookie_store(true)
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(20))
        .build().map_err(|_| "Could not initialize account client".into())
}

fn account_client(state: &tauri::State<'_, AccountClient>) -> Result<reqwest::Client, String> {
    state.0.lock().map(|client| client.clone()).map_err(|_| "Account service unavailable".into())
}

async fn csrf(client: &reqwest::Client) -> Result<String, String> {
    let response = client.get("https://islamiclib.vercel.app/api/auth/csrf").send().await
        .map_err(|_| "Unable to connect to sign-in service")?;
    if !response.status().is_success() { return Err("Unable to contact sign-in service".into()); }
    let data: serde_json::Value = response.json().await.map_err(|_| "Invalid sign-in response")?;
    data.get("csrfToken").and_then(|value| value.as_str()).filter(|value| !value.is_empty())
        .map(str::to_owned).ok_or_else(|| "Invalid sign-in response".into())
}

#[tauri::command]
async fn account_sign_in(state: tauri::State<'_, AccountClient>, email: String, password: String) -> Result<(), String> {
    if email.trim().is_empty() || email.len() > 320 || password.is_empty() || password.len() > 1024 {
        return Err("Enter a valid email and password".into());
    }
    // Start a fresh jar so a failed login cannot retain an earlier session.
    let client = new_account_client()?;
    let token = csrf(&client).await?;
    let response = client.post("https://islamiclib.vercel.app/api/auth/callback/credentials")
        .header("Origin", "https://islamiclib.vercel.app")
        .header("X-Auth-Return-Redirect", "1")
        .form(&[("csrfToken", token.as_str()), ("email", email.trim()), ("password", password.as_str()), ("callbackUrl", "/")])
        .send().await.map_err(|_| "Unable to sign in")?;
    if !response.status().is_success() { return Err("Sign in failed. Check your credentials.".into()); }
    let verified = client.get("https://islamiclib.vercel.app/api/library/player-state").send().await
        .map_err(|_| "Could not verify the account")?;
    if !verified.status().is_success() { return Err("Sign in failed. Check your credentials and email verification.".into()); }
    *state.0.lock().map_err(|_| "Account service unavailable")? = client;
    Ok(())
}

#[tauri::command]
fn account_sign_out(state: tauri::State<'_, AccountClient>) -> Result<(), String> {
    *state.0.lock().map_err(|_| "Account service unavailable")? = new_account_client()?;
    Ok(())
}

/// Read account player state without exposing cookies or modifying another device's queue.
#[tauri::command]
async fn account_player_state(state: tauri::State<'_, AccountClient>) -> Result<serde_json::Value, String> {
    let client = account_client(&state)?;
    let mut response = client.get("https://islamiclib.vercel.app/api/library/player-state")
        .send().await.map_err(|_| "Could not load saved player state")?;
    if !response.status().is_success() { return Err("Could not load saved player state. Sign in again if your session expired.".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not load saved player state")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Player state response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid player state response".into())
}

/// Account favorites use fixed routes and never expose session cookies to the webview.
#[tauri::command]
async fn account_favorites(state: tauri::State<'_, AccountClient>, page: u32) -> Result<serde_json::Value, String> {
    if page == 0 || page > 10_000 { return Err("Invalid page".into()); }
    let client = account_client(&state)?;
    let response = client.get("https://islamiclib.vercel.app/api/library/favorites")
        .query(&[("page", page.to_string()), ("limit", "50".to_string())])
        .send().await.map_err(|_| "Could not load favorites")?;
    if !response.status().is_success() { return Err("Could not load favorites. Sign in again if your session expired.".into()); }
    let mut response = response;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not load favorites")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Favorites response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid favorites response".into())
}

#[tauri::command]
async fn account_favorite(state: tauri::State<'_, AccountClient>, track_id: String, favorite: bool) -> Result<(), String> {
    if track_id.len() != 24 || !track_id.bytes().all(|b| b.is_ascii_hexdigit()) { return Err("Invalid recording identifier".into()); }
    let client = account_client(&state)?;
    let endpoint = "https://islamiclib.vercel.app/api/library/favorites";
    let request = if favorite { client.post(endpoint) } else { client.delete(endpoint) };
    let response = request.header("Origin", "https://islamiclib.vercel.app")
        .json(&serde_json::json!({"trackId": track_id}))
        .send().await.map_err(|_| "Could not update favorites")?;
    if !response.status().is_success() { return Err("Could not update favorites. Sign in again if your session expired.".into()); }
    Ok(())
}

/// Account data access is restricted to specific endpoints, with a bounded response.
#[tauri::command]
async fn account_settings(state: tauri::State<'_, AccountClient>, action: String, page: u32, name: Option<String>, weekly_digest: Option<bool>) -> Result<serde_json::Value, String> {
    if page == 0 || page > 10_000 { return Err("Invalid page".into()); }
    let client = account_client(&state)?;
    let root = "https://islamiclib.vercel.app/api";
    let request = match action.as_str() {
        "history" => client.get(format!("{root}/library/history")).query(&[("page", page.to_string()), ("limit", "30".to_string())]),
        "get-email" => client.get(format!("{root}/account/email-preferences")),
        "set-email" => client.patch(format!("{root}/account/email-preferences")).json(&serde_json::json!({"weeklyDigest": weekly_digest.ok_or("Missing preference")?})),
        "profile" => {
            let value = name.as_deref().unwrap_or("").trim();
            if value.chars().count() < 2 || value.chars().count() > 100 { return Err("Invalid name".into()); }
            client.patch(format!("{root}/account/profile")).json(&serde_json::json!({"name": value}))
        },
        _ => return Err("Invalid account operation".into()),
    };
    let mut response = request.header("Origin", "https://islamiclib.vercel.app").send().await.map_err(|_| "Could not access account")?;
    if !response.status().is_success() { return Err("Could not access account. Sign in again if your session expired.".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not access account")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Account response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid account response".into())
}

/// Record account listening sessions with validated identifiers and fixed endpoints.
#[tauri::command]
async fn account_history_write(state: tauri::State<'_, AccountClient>, action: String, track_id: Option<String>, session_id: String, seconds: f64, completed: bool) -> Result<(), String> {
    let valid_uuid = session_id.len() == 36 && session_id.bytes().enumerate().all(|(index, c)| if [8, 13, 18, 23].contains(&index) { c == b'-' } else { c.is_ascii_hexdigit() });
    if !valid_uuid || !seconds.is_finite() || !(0.0..=7200.0).contains(&seconds) { return Err("Invalid listening session".into()); }
    let client = account_client(&state)?;
    let base = "https://islamiclib.vercel.app/api/library/history";
    let request = match action.as_str() {
        "start" => { let track = track_id.as_deref().unwrap_or(""); if !valid_object_id(track) { return Err("Invalid recording identifier".into()); } client.post(base).json(&serde_json::json!({"trackId": track, "sessionId": session_id})) },
        "update" => client.patch(format!("{base}/{session_id}")).json(&serde_json::json!({"secondsPlayed": seconds, "completed": completed})),
        _ => return Err("Invalid listening session action".into()),
    };
    let response = request.header("Origin", "https://islamiclib.vercel.app").send().await.map_err(|_| "Could not sync listening history")?;
    if !response.status().is_success() { return Err("Could not sync listening history".into()); }
    Ok(())
}

fn valid_object_id(id: &str) -> bool { id.len() == 24 && id.bytes().all(|b| b.is_ascii_hexdigit()) }

/// Restrict account playlist operations to known routes and validate every path component.
#[tauri::command]
async fn account_playlists(state: tauri::State<'_, AccountClient>, action: String, page: u32, playlist_id: Option<String>, track_id: Option<String>, title: Option<String>) -> Result<serde_json::Value, String> {
    if page == 0 || page > 10_000 { return Err("Invalid page".into()); }
    let client = account_client(&state)?;
    let base = "https://islamiclib.vercel.app/api/library/playlists";
    let playlist = playlist_id.as_deref().unwrap_or("");
    let track = track_id.as_deref().unwrap_or("");
    let request = match action.as_str() {
        "list" => client.get(base).query(&[("page", page.to_string()), ("limit", "50".to_string())]),
        "create" => {
            let name = title.as_deref().unwrap_or("").trim();
            if name.is_empty() || name.chars().count() > 120 { return Err("Invalid playlist title".into()); }
            client.post(base).json(&serde_json::json!({"title": name, "visibility": "PRIVATE"}))
        },
        "get" if valid_object_id(playlist) => client.get(format!("{base}/{playlist}")),
        "delete" if valid_object_id(playlist) => client.delete(format!("{base}/{playlist}")),
        "add" if valid_object_id(playlist) && valid_object_id(track) => client.post(format!("{base}/{playlist}/tracks")).json(&serde_json::json!({"trackId": track})),
        "remove" if valid_object_id(playlist) && valid_object_id(track) => client.delete(format!("{base}/{playlist}/tracks")).query(&[("trackId", track)]),
        _ => return Err("Invalid playlist operation".into()),
    };
    let mut response = request.header("Origin", "https://islamiclib.vercel.app").send().await.map_err(|_| "Could not access account playlists")?;
    if !response.status().is_success() { return Err("Could not update account playlists. Sign in again if your session expired.".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not read account playlists")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Playlist response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid playlist response".into())
}

fn valid_slug(slug: &str) -> bool {
    !slug.is_empty() && slug.len() <= 300 && slug.chars().all(|ch| ch.is_alphanumeric() || ch == '-' || ('\u{300}'..='\u{36f}').contains(&ch))
}

#[tauri::command]
async fn account_media_url(state: tauri::State<'_, AccountClient>, slug: String) -> Result<String, String> {
    if !valid_slug(&slug) {
        return Err("Invalid recording identifier".into());
    }
    let client = account_client(&state)?;
    let mut url = reqwest::Url::parse("https://islamiclib.vercel.app/api/catalog/tracks/").map_err(|_| "Invalid service URL")?;
    url.path_segments_mut().map_err(|_| "Invalid service URL")?.pop_if_empty().push(&slug).push("media");
    let response = client.get(url).send().await.map_err(|_| "Unable to load recording")?;
    if response.status().as_u16() == 401 || response.status().as_u16() == 403 { return Err("Sign in to listen to this recording".into()); }
    if !response.status().is_success() { return Err("Recording is unavailable".into()); }
    let data: serde_json::Value = response.json().await.map_err(|_| "Invalid media response")?;
    let url = data.get("audioUrl").and_then(|value| value.as_str()).ok_or("Invalid media response")?;
    let parsed = reqwest::Url::parse(url).map_err(|_| "Invalid media URL")?;
    let host = parsed.host_str().unwrap_or("");
    if parsed.scheme() != "https" || !host.ends_with(".r2.cloudflarestorage.com") || !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Unsupported media host".into());
    }
    Ok(url.to_owned())
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadInfo { id: String, path: String, filename: String, size: u64 }

// A partially downloaded file is removed even if the task is dropped or fails.
struct PartialDownload(std::path::PathBuf);
impl Drop for PartialDownload {
    fn drop(&mut self) { let _ = std::fs::remove_file(&self.0); }
}

fn downloads_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let base = app.path().app_data_dir().map_err(|_| "Could not access app storage")?;
    let directory = base.join("downloads");
    std::fs::create_dir_all(&directory).map_err(|_| "Could not access downloads")?;
    Ok(directory)
}

#[tauri::command]
async fn account_download(app: tauri::AppHandle, state: tauri::State<'_, AccountClient>, slug: String) -> Result<DownloadInfo, String> {
    if !valid_slug(&slug) { return Err("Invalid recording identifier".into()); }
    let client = account_client(&state)?;
    let mut endpoint = reqwest::Url::parse("https://islamiclib.vercel.app/api/catalog/tracks/").map_err(|_| "Invalid service URL")?;
    endpoint.path_segments_mut().map_err(|_| "Invalid service URL")?.pop_if_empty().push(&slug).push("download");
    endpoint.query_pairs_mut().append_pair("format", "json");
    let response = client.get(endpoint).send().await.map_err(|_| "Could not request download")?;
    if response.status().as_u16() == 401 || response.status().as_u16() == 403 { return Err("Sign in to download this recording".into()); }
    if !response.status().is_success() { return Err("Downloads are not available for this recording".into()); }
    let data: serde_json::Value = response.json().await.map_err(|_| "Invalid download response")?;
    let remote = data.get("url").and_then(|value| value.as_str()).ok_or("Invalid download response")?;
    let url = reqwest::Url::parse(remote).map_err(|_| "Invalid download URL")?;
    if url.scheme() != "https" || !url.host_str().unwrap_or("").ends_with(".r2.cloudflarestorage.com") || !url.username().is_empty() || url.password().is_some() { return Err("Unsupported download host".into()); }
    // Do not send the account cookie to the storage host and do not follow redirects.
    let download_client = reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(600)).build().map_err(|_| "Could not initialize download")?;
    let mut response = download_client.get(url).send().await.map_err(|_| "Could not download recording")?;
    if !response.status().is_success() { return Err("Download failed or expired".into()); }
    const LIMIT: u64 = 500 * 1024 * 1024;
    if response.content_length().is_some_and(|size| size > LIMIT) { return Err("Recording exceeds download size limit".into()); }
    let filename = data.get("filename").and_then(|value| value.as_str()).unwrap_or("Recording").chars().filter(|c| !c.is_control()).take(150).collect::<String>();
    let extension = filename.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    let ext = match extension.as_str() { "mp3" | "m4a" | "aac" | "flac" | "ogg" | "wav" | "webm" => extension, _ => "mp3".to_string() };
    let id = format!("{}-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|_| "Invalid clock")?.as_nanos(), std::process::id());
    let dir = downloads_path(&app)?;
    let partial = PartialDownload(dir.join(format!("{id}.part")));
    let target = dir.join(format!("{id}.{ext}"));
    let mut file = std::fs::OpenOptions::new().write(true).create_new(true).open(&partial.0).map_err(|_| "Could not create download")?;
    let mut size: u64 = 0;
    while let Some(chunk) = response.chunk().await.map_err(|_| "Download interrupted")? {
        size = size.checked_add(chunk.len() as u64).ok_or("Download too large")?;
        if size > LIMIT { return Err("Recording exceeds download size limit".into()); }
        file.write_all(&chunk).map_err(|_| "Could not save download; check device storage")?;
    }
    if size == 0 { return Err("Downloaded recording was empty".into()); }
    file.flush().map_err(|_| "Could not save download")?;
    drop(file);
    std::fs::rename(&partial.0, &target).map_err(|_| "Could not finish download")?;
    Ok(DownloadInfo { id: format!("{id}.{ext}"), path: target.to_string_lossy().into_owned(), filename, size })
}

#[tauri::command]
fn remove_download(app: tauri::AppHandle, id: String) -> Result<(), String> {
    // IDs are generated by this app; never accept a path from the frontend.
    if id.is_empty() || id.len() > 100 || !id.chars().all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '.') || id.starts_with('.') || id.contains("..") {
        return Err("Invalid download identifier".into());
    }
    let path = downloads_path(&app)?.join(id);
    match std::fs::remove_file(path) { Ok(()) => Ok(()), Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()), Err(_) => Err("Could not remove download".into()) }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_playback::init())
        .plugin(tauri_plugin_notification::init())
        .manage(AccountClient(std::sync::Mutex::new(new_account_client().expect("account client"))))
        .invoke_handler(tauri::generate_handler![catalog_search, catalog_discovery, catalog_detail, hisn_chapter, account_favorites, account_favorite, account_playlists, account_settings, account_player_state, account_history_write, account_sign_in, account_sign_out, account_media_url, account_download, remove_download])
        .run(tauri::generate_context!())
        .expect("error while running IslamicLib");
}
