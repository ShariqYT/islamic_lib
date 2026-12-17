# Changelog

## Unreleased

These changes are in the source tree and require a new deployment or app build. They are not a published release announcement.

### Website

- Updated the About page to describe the current catalog, creator submissions, worship resources and platform availability.
- Corrected public recording and album totals to follow catalog visibility, and paginated artist and album details with complete totals.
- Clarified queue limits and report only recordings actually added.
- Added an opt-in five-band equalizer with presets and a playback fallback for unsupported streams.
- Improved artwork-based player colors, lyric highlighting and playback progress movement.
- Corrected lyric sharing controls and content, and redesigned recording share cards to include artwork when available.
- Refined statistics, notification and submission refresh behavior, and creator bulk-notification emails.
- Removed automatic Google lyric translation; provided lyrics and translations remain available.

### Release tooling

- Finalize published releases with a `latest.json` containing the actual release notes, then remove earlier release assets after required-asset checks and download-count snapshots.

- Local builders stage installers with stable filenames and record build versions for the local publisher. Existing files with those names are overwritten.

### Windows desktop

- Added artwork-based backgrounds to the player bar, Now Playing and Zen mode, with the theme as a fallback.
- Added a build-specific change summary alongside published release notes in About & updates.
- Corrected Insights exploration and recent activity, stopped generating new listening-time estimates, and disclosed that older data may contain estimates.

### Android

- Preserve and verify GitHub APK checksum metadata when the update checker falls back to the website.

- Added available recording artwork and artwork-based backgrounds to the mini-player and Now Playing, with the theme as a fallback.
- Added a build-specific change summary alongside published release notes in About & updates.

Artwork effects and playback changes still require visual verification on actual devices and with real streams. Published release notes in the apps come from GitHub Releases; update the release body when publishing the next version.
