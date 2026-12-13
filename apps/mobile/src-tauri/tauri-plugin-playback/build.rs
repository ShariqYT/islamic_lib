fn main() {
    tauri_plugin::Builder::new(&["play", "pause", "resume", "stop", "status", "seek", "sleep_timer", "register_listener", "remove_listener"])
        .android_path("android")
        .build();
}
