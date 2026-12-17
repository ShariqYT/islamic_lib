import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { listRecordings, removeRecording, saveRecording, setRecordingFavorite, savePlaylist, listPlaylists, deletePlaylist, saveDownload, listDownloads, removeDownloadRecord } from './library';

beforeEach(async () => {
  for (const item of await listRecordings()) await removeRecording(item.id);
  for (const item of await listPlaylists()) await deletePlaylist(item.id);
  for (const item of await listDownloads()) await removeDownloadRecord(item.id);
});

describe('local recording library', () => {
  it('stores a copy, persists favorites and removes it', async () => {
    const file = new File(['audio'], 'recording.mp3', { type: 'audio/mpeg' });
    const saved = await saveRecording(file);
    expect((await listRecordings()).map((item) => item.name)).toEqual(['recording.mp3']);
    await setRecordingFavorite(saved, true);
    expect((await listRecordings())[0].favorite).toBe(true);
    await removeRecording(saved.id);
    expect(await listRecordings()).toEqual([]);
  });
});

describe('local playlists', () => {
  it('persists playlists and removes deleted recording references', async () => {
    const first = await saveRecording(new File(['one'], 'one.mp3', { type: 'audio/mpeg' }));
    const second = await saveRecording(new File(['two'], 'two.mp3', { type: 'audio/mpeg' }));
    await savePlaylist({ id: 'list-1', name: 'Collection', trackIds: [first.id, second.id], createdAt: 1 });
    expect((await listPlaylists())[0].trackIds).toEqual([first.id, second.id]);
    await removeRecording(first.id);
    expect((await listPlaylists())[0].trackIds).toEqual([second.id]);
    await deletePlaylist('list-1');
    expect(await listPlaylists()).toEqual([]);
    expect((await listRecordings()).map((item) => item.id)).toEqual([second.id]);
  });
});

describe('offline download metadata', () => {
  it('persists and removes download records independently of recordings', async () => {
    await saveDownload({ id: '123.mp3', path: '/private/downloads/123.mp3', filename: 'audio.mp3', title: 'Recording', artist: 'Artist', size: 100, addedAt: 1 });
    expect((await listDownloads())[0].title).toBe('Recording');
    await removeDownloadRecord('123.mp3');
    expect(await listDownloads()).toEqual([]);
  });
});
