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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![catalog_search])
        .run(tauri::generate_context!())
        .expect("error while running IslamicLib");
}
