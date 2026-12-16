use std::time::Duration;
use std::io::Write;
use tauri::Manager;

async fn post_public_api(path: &str, body: serde_json::Value, fallback: &str) -> Result<serde_json::Value, String> {
    let url = format!("https://islamiclib.vercel.app{path}");
    let client = reqwest::Client::builder().timeout(Duration::from_secs(20)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "Could not initialize network client")?;
    let mut response = client.post(url).header("Origin", "https://islamiclib.vercel.app").header("Referer", "https://islamiclib.vercel.app/app").json(&body).send().await.map_err(|_| "Could not connect to IslamicLib")?;
    let status = response.status();
    if response.content_length().unwrap_or(0) > 1_000_000 { return Err("The service response was too large".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| fallback)? {
        if bytes.len() + chunk.len() > 1_000_000 { return Err("The service response was too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    let result: serde_json::Value = serde_json::from_slice(&bytes).map_err(|_| fallback)?;
    if !status.is_success() { return Err(result.get("error").and_then(|value| value.as_str()).unwrap_or(fallback).to_owned()); }
    Ok(result)
}

#[tauri::command]
async fn send_feedback(kind: String, message: String, email: Option<String>) -> Result<serde_json::Value, String> {
    const KINDS: &[&str] = &["QURAN_TEXT", "QURAN_TRANSLATION", "TAFSIR", "NASHEED_LYRICS", "NASHEED_DETAILS", "AUDIO", "REMINDERS", "SITE", "OTHER"];
    let message = message.trim();
    let email = email.unwrap_or_default().trim().to_owned();
    if !KINDS.contains(&kind.as_str()) || !(10..=2000).contains(&message.chars().count()) { return Err("Check the feedback category and message".into()); }
    if email.len() > 254 || (!email.is_empty() && (!email.contains('@') || email.contains(' ') || !email.rsplit('@').next().unwrap_or("").contains('.'))) { return Err("Enter a valid reply email".into()); }
    let mut body = serde_json::json!({
        "kind": kind,
        "target": { "type": "page", "ref": "/app", "label": "IslamicLib Android app — Support" },
        "message": message,
        "pageUrl": "https://islamiclib.vercel.app/app"
    });
    if !email.is_empty() { body["email"] = serde_json::Value::String(email); }
    post_public_api("/api/feedback", body, "Could not send feedback").await
}

#[tauri::command]
async fn send_copyright_report(track_id: Option<String>, claimant_name: String, claimant_email: String, work_description: String) -> Result<serde_json::Value, String> {
    let name = claimant_name.trim();
    let email = claimant_email.trim();
    let description = work_description.trim();
    if !(2..=160).contains(&name.chars().count()) || !(20..=4000).contains(&description.chars().count()) || email.len() > 254 || !email.contains('@') || email.contains(' ') || !email.rsplit('@').next().unwrap_or("").contains('.') {
        return Err("Enter your contact details and a work description of at least 20 characters".into());
    }
    let track_id = track_id.map(|value| value.trim().to_owned()).filter(|value| !value.is_empty());
    if track_id.as_ref().is_some_and(|value| value.len() != 24 || !value.bytes().all(|byte| byte.is_ascii_hexdigit())) { return Err("Enter a valid recording ID".into()); }
    let mut body = serde_json::json!({
        "claimantName": name,
        "claimantEmail": email,
        "workDescription": description,
        "claimOfAuthority": true
    });
    if let Some(track_id) = track_id { body["trackId"] = serde_json::Value::String(track_id); }
    post_public_api("/api/copyright/reports", body, "Could not submit the copyright report").await
}

/// Read-only catalog endpoint. Never accepts a caller-provided URL or credentials.
#[tauri::command]
async fn catalog_search(query: String, page: u32, lyrics: Option<bool>, mood: Option<String>) -> Result<serde_json::Value, String> {
    let query = query.trim();
    if query.chars().count() > 100 || page == 0 || page > 10_000 {
        return Err("Invalid search request".into());
    }
    let mood = mood.as_deref().unwrap_or("");
    if !["", "CALM", "SLEEP", "FOCUS", "KIDS", "RAMADAN", "EID"].contains(&mood) { return Err("Invalid station".into()); }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::none())
        .build().map_err(|_| "Could not initialize network client")?;
    let response = client.get("https://islamiclib.vercel.app/api/catalog/tracks")
        .query(&[(if lyrics.unwrap_or(false) { "lyrics" } else { "q" }, query), ("mood", mood), ("page", &page.to_string()), ("limit", "30")])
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
    // Trending is not paginated. Match the desktop request URL so identical
    // public feeds can share the CDN cache instead of fragmenting it by page.
    let request = client.get(format!("https://islamiclib.vercel.app/api/catalog/{path}"));
    let request = if kind == "trending" {
        request.query(&[("limit", "24".to_string())])
    } else {
        request.query(&[("page", page.to_string()), ("limit", "24".to_string())])
    };
    let response = request.send().await.map_err(|_| "Could not load discovery")?;
    if !response.status().is_success() { return Err("Discovery is temporarily unavailable".into()); }
    let mut response = response;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not load discovery")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid catalog response".into())
}

/// Fetch the same published lyrics used by the website player.
#[tauri::command]
async fn catalog_lyrics(slug: String) -> Result<serde_json::Value, String> {
    if !valid_slug(&slug) { return Err("Invalid recording identifier".into()); }
    let mut url = reqwest::Url::parse("https://islamiclib.vercel.app/api/catalog/tracks/").map_err(|_| "Invalid service URL")?;
    url.path_segments_mut().map_err(|_| "Invalid service URL")?.pop_if_empty().push(&slug).push("lyrics");
    let client = reqwest::Client::builder().timeout(Duration::from_secs(15)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "Could not initialize network client")?;
    let mut response = client.get(url).send().await.map_err(|_| "Could not load lyrics")?;
    if !response.status().is_success() { return Err("Lyrics are temporarily unavailable".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not read lyrics")? {
        if bytes.len() + chunk.len() > 2_000_000 { return Err("Lyrics response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid lyrics response".into())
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

/// Public recommendations for one validated recording; the host and route are fixed.
#[tauri::command]
async fn catalog_related(id: String) -> Result<serde_json::Value, String> {
    if !valid_object_id(&id) { return Err("Invalid recording identifier".into()); }
    let client = reqwest::Client::builder().timeout(Duration::from_secs(15)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "Could not initialize network client")?;
    let mut response = client.get("https://islamiclib.vercel.app/api/catalog/autoplay").query(&[("after", id.as_str()), ("exclude", id.as_str()), ("limit", "5")]).send().await.map_err(|_| "Could not load recommendations")?;
    if !response.status().is_success() { return Err("Recommendations unavailable".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not load recommendations")? {
        if bytes.len() + chunk.len() > 1_000_000 { return Err("Catalog response too large".into()); }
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
struct AccountClient(std::sync::Mutex<reqwest::Client>, std::sync::atomic::AtomicBool);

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

async fn authenticate(email: &str, password: &str) -> Result<reqwest::Client, String> {
    let client = new_account_client()?;
    let token = csrf(&client).await?;
    let response = client.post("https://islamiclib.vercel.app/api/auth/callback/credentials")
        .header("Origin", "https://islamiclib.vercel.app")
        .header("X-Auth-Return-Redirect", "1")
        .form(&[("csrfToken", token.as_str()), ("email", email.trim()), ("password", password), ("callbackUrl", "/")])
        .send().await.map_err(|_| "Unable to sign in")?;
    if !response.status().is_success() { return Err("Sign in failed. Check your credentials.".into()); }
    let verified = client.get("https://islamiclib.vercel.app/api/library/player-state").send().await
        .map_err(|_| "Could not verify the account")?;
    if !verified.status().is_success() { return Err("Sign in failed. Check your credentials and email verification.".into()); }
    Ok(client)
}

#[tauri::command]
async fn account_sign_in(app: tauri::AppHandle, state: tauri::State<'_, AccountClient>, email: String, password: String) -> Result<(), String> {
    if email.trim().is_empty() || email.len() > 320 || password.is_empty() || password.len() > 1024 {
        return Err("Enter a valid email and password".into());
    }
    let client = authenticate(email.trim(), &password).await?;
    tauri_plugin_playback::save_account_credentials(app, email.trim().to_owned(), password).await?;
    *state.0.lock().map_err(|_| "Account service unavailable")? = client;
    state.1.store(true, std::sync::atomic::Ordering::Release);
    Ok(())
}

#[tauri::command]
async fn account_sign_out(app: tauri::AppHandle, state: tauri::State<'_, AccountClient>) -> Result<(), String> {
    *state.0.lock().map_err(|_| "Account service unavailable")? = new_account_client()?;
    state.1.store(false, std::sync::atomic::Ordering::Release);
    tauri_plugin_playback::clear_account_credentials(app).await
}

#[tauri::command]
async fn account_status(app: tauri::AppHandle, state: tauri::State<'_, AccountClient>) -> Result<bool, String> {
    if state.1.load(std::sync::atomic::Ordering::Acquire) { return Ok(true); }
    let Some((email, password)) = tauri_plugin_playback::load_account_credentials(app.clone()).await? else { return Ok(false); };
    if email.trim().is_empty() || password.is_empty() { return Ok(false); }
    match authenticate(&email, &password).await {
        Ok(client) => {
            *state.0.lock().map_err(|_| "Account service unavailable")? = client;
            state.1.store(true, std::sync::atomic::Ordering::Release);
            Ok(true)
        }
        // A network outage should not erase encrypted credentials. The next
        // launch can retry authentication when the device is online.
        Err(_) => Ok(false),
    }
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

/// Read and update account notifications through the fixed IslamicLib endpoint.
#[tauri::command]
async fn account_notifications(state: tauri::State<'_, AccountClient>, action: String, notification_id: Option<String>) -> Result<serde_json::Value, String> {
    let client = account_client(&state)?;
    let endpoint = "https://islamiclib.vercel.app/api/notifications";
    let request = match action.as_str() {
        "list" => client.get(endpoint).query(&[("page", "1"), ("limit", "50")]),
        "read-all" => client.patch(endpoint).json(&serde_json::json!({"all": true})),
        "read" => {
            let id = notification_id.as_deref().unwrap_or("");
            if !valid_object_id(id) { return Err("Invalid notification identifier".into()); }
            client.patch(endpoint).json(&serde_json::json!({"notificationId": id}))
        },
        _ => return Err("Invalid notification operation".into()),
    };
    let mut response = request.header("Origin", "https://islamiclib.vercel.app").send().await.map_err(|_| "Could not access account notifications")?;
    if !response.status().is_success() { return Err("Could not update notifications. Sign in again if your session expired.".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not read notifications")? {
        if bytes.len() + chunk.len() > 1_000_000 { return Err("Notification response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    if bytes.is_empty() { return Ok(serde_json::json!({"ok": true})); }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid notification response".into())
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

/// Account reminders use fixed routes; the server validates reminder fields.
#[tauri::command]
async fn account_reminders(state: tauri::State<'_, AccountClient>, action: String, id: Option<String>, data: Option<serde_json::Value>) -> Result<serde_json::Value, String> {
    let client = account_client(&state)?;
    let base = "https://islamiclib.vercel.app/api/reminders";
    let reminder_id = id.as_deref().unwrap_or("");
    let request = match action.as_str() {
        "list" => client.get(base),
        "create" => {
            let body = data.ok_or("Missing reminder")?;
            if body.to_string().len() > 4096 || !body.is_object() { return Err("Invalid reminder".into()); }
            client.post(base).json(&body)
        },
        "toggle" if valid_object_id(reminder_id) => {
            let enabled = data.as_ref().and_then(|v| v.get("enabled")).and_then(|v| v.as_bool()).ok_or("Invalid reminder status")?;
            client.patch(format!("{base}/{reminder_id}")).json(&serde_json::json!({"enabled": enabled}))
        },
        "delete" if valid_object_id(reminder_id) => client.delete(format!("{base}/{reminder_id}")),
        _ => return Err("Invalid reminder operation".into()),
    };
    let mut response = request.header("Origin", "https://islamiclib.vercel.app").send().await.map_err(|_| "Could not access account reminders")?;
    if !response.status().is_success() { return Err("Could not update reminders. Check your account and try again.".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not read reminders")? {
        if bytes.len() + chunk.len() > 1_000_000 { return Err("Reminder response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    if bytes.is_empty() { return Ok(serde_json::json!({"ok": true})); }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid reminder response".into())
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

fn quran_audio_directory(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let directory = app.path().app_data_dir().map_err(|_| "Could not access app storage")?.join("quran-audio");
    std::fs::create_dir_all(&directory).map_err(|_| "Could not access offline recitations")?;
    Ok(directory)
}

fn valid_reciter(reciter: &str) -> bool {
    matches!(reciter, "ar.alafasy" | "ar.husary" | "ar.abdurrahmaansudais" | "ar.abdullahbasfar" | "ar.hudhaify")
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct QuranAudioInfo { id: String, path: String, size: u64, surah: u32, reciter: String }

#[tauri::command]
async fn quran_audio_download(app: tauri::AppHandle, surah: u32, reciter: String) -> Result<QuranAudioInfo, String> {
    if !(1..=114).contains(&surah) || !valid_reciter(&reciter) { return Err("Invalid Qur’an recitation request".into()); }
    let bitrate = if matches!(reciter.as_str(), "ar.abdurrahmaansudais" | "ar.abdullahbasfar") { 192 } else { 128 };
    let id = format!("{reciter}-{surah}");
    let directory = quran_audio_directory(&app)?;
    let destination = directory.join(format!("{id}.mp3"));
    if destination.is_file() { return Ok(QuranAudioInfo { id, path: destination.to_string_lossy().into_owned(), size: destination.metadata().map(|m| m.len()).unwrap_or(0), surah, reciter }); }
    let client = reqwest::Client::builder().timeout(Duration::from_secs(180)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "Could not initialize download client")?;
    let url = format!("https://cdn.islamic.network/quran/audio-surah/{bitrate}/{reciter}/{surah}.mp3");
    let mut response = client.get(url).send().await.map_err(|_| "Could not download this recitation")?;
    if !response.status().is_success() { return Err("This reciter does not have a full-surah recording available".into()); }
    if response.content_length().unwrap_or(0) > 300 * 1024 * 1024 { return Err("This recitation is too large to store".into()); }
    let partial = directory.join(format!("{id}.mp3.partial"));
    let guard = PartialDownload(partial.clone());
    let mut output = std::fs::File::create(&partial).map_err(|_| "Could not create an offline recitation")?;
    let mut total = 0_u64;
    while let Some(chunk) = response.chunk().await.map_err(|_| "Recitation download was interrupted")? {
        total += chunk.len() as u64;
        if total > 300 * 1024 * 1024 { return Err("This recitation is too large to store".into()); }
        output.write_all(&chunk).map_err(|_| "Could not save the recitation")?;
    }
    output.sync_all().map_err(|_| "Could not finish saving the recitation")?;
    drop(output);
    std::fs::rename(&partial, &destination).map_err(|_| "Could not finish saving the recitation")?;
    drop(guard);
    Ok(QuranAudioInfo { id, path: destination.to_string_lossy().into_owned(), size: total, surah, reciter })
}

#[tauri::command]
fn quran_audio_downloads(app: tauri::AppHandle) -> Result<Vec<QuranAudioInfo>, String> {
    let directory = quran_audio_directory(&app)?;
    let mut items = Vec::new();
    for entry in std::fs::read_dir(directory).map_err(|_| "Could not list offline recitations")? {
        let entry = entry.map_err(|_| "Could not list offline recitations")?;
        if !entry.file_type().map(|kind| kind.is_file()).unwrap_or(false) { continue; }
        let file_name = entry.file_name().to_string_lossy().into_owned();
        let Some(id) = file_name.strip_suffix(".mp3") else { continue; };
        let Some((reciter, surah_text)) = id.rsplit_once('-') else { continue; };
        let Ok(surah) = surah_text.parse::<u32>() else { continue; };
        if !valid_reciter(reciter) || !(1..=114).contains(&surah) { continue; }
        items.push(QuranAudioInfo { id: id.to_string(), path: entry.path().to_string_lossy().into_owned(), size: entry.metadata().map(|m| m.len()).unwrap_or(0), surah, reciter: reciter.to_string() });
    }
    items.sort_by_key(|item| (item.surah, item.reciter.clone()));
    Ok(items)
}

#[tauri::command]
fn remove_quran_audio_download(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let Some((reciter, surah_text)) = id.rsplit_once('-') else { return Err("Invalid recitation identifier".into()); };
    let Ok(surah) = surah_text.parse::<u32>() else { return Err("Invalid recitation identifier".into()); };
    if !valid_reciter(reciter) || !(1..=114).contains(&surah) { return Err("Invalid recitation identifier".into()); }
    let path = quran_audio_directory(&app)?.join(format!("{id}.mp3"));
    match std::fs::remove_file(path) { Ok(()) => Ok(()), Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()), Err(_) => Err("Could not remove the offline recitation".into()) }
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
        .manage(AccountClient(std::sync::Mutex::new(new_account_client().expect("account client")), std::sync::atomic::AtomicBool::new(false)))
        .invoke_handler(tauri::generate_handler![catalog_search, catalog_discovery, catalog_detail, catalog_related, catalog_lyrics, hisn_chapter, account_favorites, account_favorite, account_notifications, account_playlists, account_settings, account_player_state, account_history_write, account_reminders, account_sign_in, account_sign_out, account_status, account_media_url, account_download, remove_download, quran_audio_download, quran_audio_downloads, remove_quran_audio_download, send_feedback, send_copyright_report])
        .run(tauri::generate_context!())
        .expect("error while running IslamicLib");
}
