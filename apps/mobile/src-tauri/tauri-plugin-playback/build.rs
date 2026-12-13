fn main() {
    tauri_plugin::Builder::new(&["play", "pause", "resume", "stop", "status", "seek"])
        .android_path("android")
        .build();
}
