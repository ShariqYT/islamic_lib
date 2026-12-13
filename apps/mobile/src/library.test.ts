import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { listRecordings, removeRecording, saveRecording, setRecordingFavorite } from './library';

beforeEach(async () => {
  for (const item of await listRecordings()) await removeRecording(item.id);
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
