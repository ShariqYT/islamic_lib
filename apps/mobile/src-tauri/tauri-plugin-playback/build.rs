fn main() {
    tauri_plugin::Builder::new(&["play", "set_native_queue", "get_device_location", "open_app_settings", "pause", "resume", "stop", "status", "visualizer_start", "visualizer_read", "visualizer_stop", "check_permissions", "request_permissions", "seek", "sleep_timer", "open_equalizer", "open_cast_picker", "open_output_picker", "open_external_url", "open_update_release_page", "download_android_update", "cancel_android_update", "install_android_update", "enter_picture_in_picture", "set_equalizer", "set_playback_speed", "set_volume", "choose_music_folder", "choose_audio_files", "scan_music_folders", "remove_music_folder", "set_music_item_excluded", "save_credentials", "load_credentials", "clear_credentials", "register_listener", "remove_listener"])
        .android_path("android")
        .build();
}
