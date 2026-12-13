use std::time::Duration;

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

#[tauri::command]
async fn account_media_url(state: tauri::State<'_, AccountClient>, slug: String) -> Result<String, String> {
    if slug.is_empty() || slug.len() > 300 || !slug.chars().all(|ch| ch.is_alphanumeric() || ch == '-' || ('\u{300}'..='\u{36f}').contains(&ch)) {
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AccountClient(std::sync::Mutex::new(new_account_client().expect("account client"))))
        .invoke_handler(tauri::generate_handler![catalog_search, account_sign_in, account_sign_out, account_media_url])
        .run(tauri::generate_context!())
        .expect("error while running IslamicLib");
}
