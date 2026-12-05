//! IslamicLib desktop shell.
//!
//! The window loads the deployed IslamicLib website directly, so the app
//! always shows the current site (catalogue, library, Qur'an, reminders)
//! with no bundled copy to keep in sync. Everything the website already
//! provides keeps working inside the app:
//!
//! * streaming playback with lock-screen / media-key controls
//!   (Media Session API — on Windows this surfaces in the system media
//!   overlay and hardware media keys),
//! * offline listening: recordings saved in the website's "Offline
//!   recordings" page live in the WebView2 profile's IndexedDB storage,
//!   which persists between app launches like a browser profile,
//! * signed-in queue/history sync, themes and languages.
//!
//! The remote site intentionally receives **no** Tauri IPC access (see
//! `capabilities/default.json`): website content can never call native
//! commands. The only native behaviour layered on top is window management
//! and handing unrelated external links to the system browser.
//!
//! The site address is configured at build time with the
//! `ISLAMICLIB_WEB_URL` environment variable (GitHub Actions sets it from
//! the repository variable of the same name), and can be overridden at
//! launch with the same variable for portable/dev use.

use std::process::Command;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use url::Url;

/// Compile-time fallback baked in by CI (`option_env!` reads the environment
/// while this crate is compiled).
const BUILD_TIME_WEB_URL: Option<&str> = option_env!("ISLAMICLIB_WEB_URL");

const DEFAULT_WEB_URL: &str = "https://islamiclib.example";

/// Hosts that must be allowed to navigate inside the window so that
/// "Sign in with Google / GitHub" (Auth.js OAuth) can complete and return
/// to the site. Everything else off-site is handed to the system browser.
const AUTH_HOSTS: &[&str] = &["accounts.google.com", "github.com"];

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
/// URLs the page tried to navigate to, and scheme-checked so a hostile page
/// cannot turn this into a local-protocol handler invocation.
fn open_externally(url: &Url) {
    if !matches!(url.scheme(), "http" | "https") {
        return;
    }
    let target = url.to_string();
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &target])
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open").arg(&target).spawn();
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let _ = Command::new("xdg-open").arg(&target).spawn();
    }
}

pub fn run() {
    let site_url = web_url();
    let site_host = site_url
        .host_str()
        .unwrap_or("islamiclib.example")
        .to_owned();

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .setup(move |app| {
            let nav_host = site_host.clone();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(site_url.clone()))
                .title("IslamicLib")
                .inner_size(1280.0, 800.0)
                .min_inner_size(360.0, 520.0)
                .center()
                .on_navigation(move |url| {
                    if is_site_url(url, &nav_host) {
                        true
                    } else {
                        open_externally(url);
                        false
                    }
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the IslamicLib desktop app");
}
