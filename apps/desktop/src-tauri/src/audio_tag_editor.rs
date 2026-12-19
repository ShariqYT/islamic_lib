use std::path::Path;
use lofty::config::WriteOptions;
use lofty::file::TaggedFileExt;
use lofty::picture::{Picture, PictureType};
use lofty::prelude::*;
use lofty::tag::Tag;
use super::AudioTagEdit;

/// Write to a newly created destination only. Failure removes the incomplete copy.
pub(super) fn write_edited_copy(source: &Path, destination: &Path, edit: AudioTagEdit) -> Result<(), String> {
    let mut original = std::fs::File::open(source).map_err(|_| "Could not open the original recording.")?;
    let mut output = std::fs::OpenOptions::new().write(true).create_new(true).open(destination)
        .map_err(|_| "Choose a new file name. Existing files are never overwritten.")?;
    let expected_title = edit.title.clone();
    let expected_artist = edit.artist.clone();
    let expected_album = edit.album.clone();
    let expected_genre = edit.genre.clone();
    let expected_year = edit.year;
    let expected_artwork = edit.artwork_jpeg.clone();
    let remove_artwork = edit.remove_artwork;
    let result = (|| -> Result<(), String> {
        std::io::copy(&mut original, &mut output).map_err(|_| "Could not copy the recording.")?;
        output.sync_all().map_err(|_| "Could not finish writing the copy.")?;
        drop(output);
        let mut tagged = lofty::read_from_path(destination).map_err(|_| "This file's tags could not be read.")?;
        let tag = match tagged.primary_tag_mut() {
            Some(tag) => tag,
            None => {
                if let Some(tag) = tagged.first_tag_mut() { tag } else {
                    let tag_type = tagged.primary_tag_type();
                    tagged.insert_tag(Tag::new(tag_type));
                    tagged.primary_tag_mut().ok_or("Could not create a tag for this format.")?
                }
            }
        };
        if let Some(value) = edit.title { if value.is_empty() { tag.remove_title(); } else { tag.set_title(value); } }
        if let Some(value) = edit.artist { if value.is_empty() { tag.remove_artist(); } else { tag.set_artist(value); } }
        if let Some(value) = edit.album { if value.is_empty() { tag.remove_album(); } else { tag.set_album(value); } }
        if let Some(value) = edit.genre { if value.is_empty() { tag.remove_genre(); } else { tag.set_genre(value); } }
        if let Some(year) = edit.year { tag.set_year(year); }
        let is_mp4 = destination.extension().and_then(|value| value.to_str()).is_some_and(|value| value.eq_ignore_ascii_case("m4a"));
        if edit.remove_artwork || edit.artwork_jpeg.is_some() {
            // MP4 cover atoms don't retain picture types. Replace their artwork
            // together rather than leaving an old untyped cover in front.
            if is_mp4 { while !tag.pictures().is_empty() { tag.remove_picture(0); } }
            else { tag.remove_picture_type(PictureType::CoverFront); }
        }
        if let Some(bytes) = edit.artwork_jpeg {
            let mut picture = Picture::from_reader(&mut std::io::Cursor::new(bytes)).map_err(|_| "Could not read the new cover image.")?;
            picture.set_pic_type(PictureType::CoverFront);
            tag.push_picture(picture);
        }
        tag.save_to_path(destination, WriteOptions::default()).map_err(|_| "This format could not save the requested tags.")?;
        let verified = lofty::read_from_path(destination).map_err(|_| "The edited copy could not be verified.")?;
        let tag = verified.primary_tag().or_else(|| verified.first_tag()).ok_or("The edited tags could not be verified.")?;
        let same = |expected: &Option<String>, actual: Option<std::borrow::Cow<'_, str>>| {
            expected.as_ref().map_or(true, |value| if value.is_empty() { actual.as_deref().unwrap_or("").is_empty() } else { actual.as_deref() == Some(value.as_str()) })
        };
        if !same(&expected_title, tag.title()) || !same(&expected_artist, tag.artist()) || !same(&expected_album, tag.album()) || !same(&expected_genre, tag.genre()) {
            return Err("This format could not preserve all requested tags; no copy was saved.".into());
        }
        if expected_year.is_some_and(|year| tag.year() != Some(year)) {
            return Err("This format could not preserve the requested year; no copy was saved.".into());
        }
        if let Some(bytes) = expected_artwork {
            if !tag.pictures().iter().any(|picture| picture.data() == bytes) {
                return Err("This format could not preserve the requested artwork; no copy was saved.".into());
            }
        } else if remove_artwork && tag.pictures().iter().any(|picture| is_mp4 || picture.pic_type() == PictureType::CoverFront) {
            return Err("This format could not remove the front cover; no copy was saved.".into());
        }
        Ok(())
    })();
    if let Err(error) = result {
        let _ = std::fs::remove_file(destination);
        return Err(error);
    }
    Ok(())
}

/// Replace a recording only after creating a complete, independently verified backup.
/// The edited temporary file is beside the original, so the final rename stays on
/// the same filesystem. Backups are kept even if an edit or replacement fails.
pub(super) fn replace_original(source: &Path, edit: AudioTagEdit) -> Result<std::path::PathBuf, String> {
    use std::io::Read;
    let metadata = std::fs::symlink_metadata(source).map_err(|_| "Could not inspect the original recording.")?;
    if metadata.file_type().is_symlink() || !metadata.is_file() { return Err("Original replacement is only available for regular files, not symbolic links.".into()); }
    let parent = source.parent().ok_or("The original folder could not be determined.")?;
    let extension = source.extension().and_then(|v| v.to_str()).ok_or("The original file extension is missing.")?;
    let stem: String = source.file_stem().and_then(|v| v.to_str()).unwrap_or("recording").chars().take(50).collect();
    let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|_| "The system clock is invalid.")?.as_nanos();
    let suffix = format!("{}-{nonce}", std::process::id());
    let backup_dir = parent.join(".islamiclib-backups");
    std::fs::create_dir_all(&backup_dir).map_err(|_| "Could not create a backup folder beside the original.")?;
    let backup_meta = std::fs::symlink_metadata(&backup_dir).map_err(|_| "Could not inspect the backup folder.")?;
    if backup_meta.file_type().is_symlink() || !backup_meta.is_dir() { return Err("The backup folder must be a regular directory, not a symbolic link.".into()); }
    let backup = backup_dir.join(format!("{stem}.islamiclib-backup-{suffix}.{extension}"));
    let edited = parent.join(format!(".islamiclib-edit-{suffix}.{extension}"));
    let mut source_file = std::fs::File::open(source).map_err(|_| "Could not open the original recording.")?;
    let mut backup_file = std::fs::OpenOptions::new().write(true).create_new(true).open(&backup)
        .map_err(|_| "Could not create a new backup beside the original. Check folder permissions.")?;
    if std::io::copy(&mut source_file, &mut backup_file).and_then(|_| backup_file.sync_all()).is_err() {
        drop(backup_file); let _ = std::fs::remove_file(&backup);
        return Err("Could not finish the backup. The original was not changed.".into());
    }
    drop(source_file); drop(backup_file);
    #[cfg(unix)]
    if std::fs::File::open(&backup_dir).and_then(|dir| dir.sync_all()).is_err() {
        return Err(format!("Could not safely finish the backup. The original was not changed. Backup: {}", backup.display()));
    }
    if let Err(error) = write_edited_copy(&backup, &edited, edit) {
        return Err(format!("{error} The original was not changed. Backup: {}", backup.display()));
    }
    let replacement = (|| -> Result<(), String> {
        let mut current = std::fs::File::open(source).map_err(|_| "Could not re-open the original recording.")?;
        let mut saved = std::fs::File::open(&backup).map_err(|_| "Could not verify the backup.")?;
        let before = current.metadata().map_err(|_| "Could not verify the original recording.")?;
        let saved_size = saved.metadata().map_err(|_| "Could not verify the backup.")?.len();
        if before.len() != saved_size { return Err("The original changed during editing. Review it and try again.".into()); }
        let mut a = [0u8; 65536]; let mut b = [0u8; 65536];
        let mut remaining = saved_size;
        while remaining > 0 {
            let count = remaining.min(a.len() as u64) as usize;
            current.read_exact(&mut a[..count]).map_err(|_| "Could not verify the original recording.")?;
            saved.read_exact(&mut b[..count]).map_err(|_| "Could not verify the backup.")?;
            if a[..count] != b[..count] { return Err("The original changed during editing. Review it and try again.".into()); }
            remaining -= count as u64;
        }
        let after = current.metadata().map_err(|_| "Could not verify the original recording.")?;
        if after.len() != before.len() || after.modified().ok() != before.modified().ok() { return Err("The original changed during editing. Review it and try again.".into()); }
        drop(current); drop(saved);
        std::fs::set_permissions(&edited, metadata.permissions()).map_err(|_| "Could not preserve file permissions.")?;
        std::fs::rename(&edited, source).map_err(|_| "Could not replace the original. It may be open in another program.")?;
        Ok(())
    })();
    if let Err(error) = replacement {
        let _ = std::fs::remove_file(&edited);
        return Err(format!("{error} The original was not replaced. Backup: {}", backup.display()));
    }
    Ok(backup)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn edit() -> AudioTagEdit {
        AudioTagEdit { title: Some("Edited title".into()), artist: Some("Reciter".into()), album: None, genre: None, year: Some(2025), artwork_jpeg: None, remove_artwork: false }
    }
    fn temp_folder() -> std::path::PathBuf {
        let id = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("islamiclib-tag-test-{}-{id}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        dir
    }
    fn wav() -> Vec<u8> {
        // A generated, silent mono PCM WAV. No test recording is stored in the repo.
        let samples: u32 = 8_000;
        let data_size = samples * 2;
        let mut bytes = Vec::new();
        bytes.extend_from_slice(b"RIFF"); bytes.extend_from_slice(&(36 + data_size).to_le_bytes()); bytes.extend_from_slice(b"WAVEfmt ");
        bytes.extend_from_slice(&16u32.to_le_bytes()); bytes.extend_from_slice(&1u16.to_le_bytes()); bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&8_000u32.to_le_bytes()); bytes.extend_from_slice(&16_000u32.to_le_bytes());
        bytes.extend_from_slice(&2u16.to_le_bytes()); bytes.extend_from_slice(&16u16.to_le_bytes());
        bytes.extend_from_slice(b"data"); bytes.extend_from_slice(&data_size.to_le_bytes()); bytes.resize(44 + data_size as usize, 0);
        bytes
    }
    #[test]
    fn save_copy_preserves_original_and_refuses_existing_destinations() {
        let dir = temp_folder();
        let source = dir.join("source.wav"); let target = dir.join("edited.wav");
        let original = wav(); std::fs::write(&source, &original).unwrap();
        write_edited_copy(&source, &target, edit()).unwrap();
        assert_eq!(std::fs::read(&source).unwrap(), original);
        let tagged = lofty::read_from_path(&target).unwrap();
        let tag = tagged.primary_tag().or_else(|| tagged.first_tag()).unwrap();
        assert_eq!(tag.title().as_deref(), Some("Edited title"));
        assert_eq!(tag.artist().as_deref(), Some("Reciter"));
        let target_before = std::fs::read(&target).unwrap();
        assert!(write_edited_copy(&source, &target, edit()).is_err());
        assert_eq!(std::fs::read(&target).unwrap(), target_before);
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn failed_artwork_does_not_leave_a_partial_copy() {
        let dir = temp_folder();
        let source = dir.join("source.wav"); let target = dir.join("edited.wav");
        let original = wav(); std::fs::write(&source, &original).unwrap();
        let mut request = edit(); request.artwork_jpeg = Some(vec![1, 2, 3]);
        assert!(write_edited_copy(&source, &target, request).is_err());
        assert!(!target.exists());
        assert_eq!(std::fs::read(&source).unwrap(), original);
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn replace_original_saves_a_separate_backup_before_modifying_tags() {
        let dir = temp_folder(); let source = dir.join("source.wav");
        let original = wav(); std::fs::write(&source, &original).unwrap();
        let backup = replace_original(&source, edit()).unwrap();
        assert_eq!(backup.parent().unwrap().file_name().unwrap(), ".islamiclib-backups");
        assert_eq!(std::fs::read(&backup).unwrap(), original);
        let tagged = lofty::read_from_path(&source).unwrap();
        let tag = tagged.primary_tag().or_else(|| tagged.first_tag()).unwrap();
        assert_eq!(tag.title().as_deref(), Some("Edited title"));
        assert_ne!(std::fs::read(&source).unwrap(), original);
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn replacement_failure_keeps_the_original_and_reports_the_backup() {
        let dir = temp_folder(); let source = dir.join("source.wav");
        let original = wav(); std::fs::write(&source, &original).unwrap();
        let mut request = edit(); request.artwork_jpeg = Some(vec![1, 2, 3]);
        let error = replace_original(&source, request).unwrap_err();
        assert!(error.contains("original was not changed"));
        assert!(error.contains("Backup:"));
        assert_eq!(std::fs::read(&source).unwrap(), original);
        let backups = std::fs::read_dir(dir.join(".islamiclib-backups")).unwrap().count();
        assert_eq!(backups, 1);
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[cfg(unix)]
    #[test]
    fn replacement_refuses_symlinks() {
        let dir = temp_folder(); let source = dir.join("source.wav"); let link = dir.join("link.wav");
        let original = wav(); std::fs::write(&source, &original).unwrap();
        std::os::unix::fs::symlink(&source, &link).unwrap();
        assert!(replace_original(&link, edit()).is_err());
        assert_eq!(std::fs::read(&source).unwrap(), original);
        std::fs::remove_dir_all(dir).unwrap();
    }

}
