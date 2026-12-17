// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { usePlayer } from '../apps/desktop/src/stores/player';
const pages = readFileSync('apps/desktop/src/pages/Pages.tsx', 'utf8');
const queue = pages.slice(pages.indexOf('function QueuePage()'), pages.indexOf('const normalizePath'));
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop queue layout', () => {
  it('offers useful empty and filtered states without an empty table', () => {
    expect(queue).toContain('visibleQueue.length === 0 ?');
    expect(queue).toContain('Your play queue is empty');
    expect(queue).toContain('No matching recordings');
    expect(queue).toContain('onClick={() => setPage("library")}');
    expect(queue).toContain('onClick={() => setQueueQuery("")}');
  });
  it('preserves actual queue indices during filtering and keyboard actions', () => {
    expect(queue).toContain('.map((id, index) =>');
    expect(queue).toContain('moveInQueue(index, index - 1)');
    expect(queue).toContain('moveInQueue(index, index + 1)');
    expect(queue).toContain('disabled={index === queue.length - 1}');
    expect(queue).toContain('onKeyDown={(e) => e.stopPropagation()}');
    expect(queue).toContain('CURRENT RECORDING · PAUSED');
  });
  it('shows artwork and accessible actions for snapshots at narrow widths', () => {
    expect(queue).toContain('<ArtworkStack tracks={resolveTrackRefs(snap.ids, tracks, snapshots)} compact />');
    expect(queue).toContain('aria-label="Snapshot name"');
    expect(queue).toContain('loadQueueSnapshot(snap.at)');
    expect(queue).toContain('deleteQueueSnapshot(snap.at)');
    expect(css).toContain('@container (max-width: 580px)');
    expect(css).toContain('.queue-page .queue-page-row .queue-controls { display: flex; }');
    expect(css).toContain('input.queue-snapshot-name { width: auto !important');
  });
  it('prioritises titles while retaining real queue metadata', () => {
    expect(queue).toContain('libraryMetadataColumns(resolvedQueue.map(({ track }) => track))');
    expect(queue).toContain('meaningfulLibraryReciter(currentTrack.reciter)');
    expect(queue).toContain('meaningfulLibraryAlbum(currentTrack.album)');
    expect(queue).toContain('isCurrent && playing ?');
    expect(queue).toContain('dir="auto"');
    expect(queue).toContain('queue-mobile-detail');
    expect(css).toContain('.queue-page.no-reciters .queue-reciter, .queue-page.no-albums .queue-album { display: none; }');
    expect(css).toContain('.queue-page .row-track .meta b { display: -webkit-box;');
    expect(css).toContain('grid-column: 6');
  });
  it('keeps reorder and snapshot restore working in the player store', () => {
    const old = usePlayer.getState();
    usePlayer.setState({ queue: ['one', 'two', 'three'], queueSnapshots: [] });
    usePlayer.getState().moveInQueue(2, 0);
    expect(usePlayer.getState().queue).toEqual(['three', 'one', 'two']);
    usePlayer.getState().saveQueueSnapshot('My lineup');
    const saved = usePlayer.getState().queueSnapshots[0]!;
    usePlayer.getState().removeQueued('one');
    usePlayer.getState().loadQueueSnapshot(saved.at);
    expect(usePlayer.getState().queue).toEqual(['three', 'one', 'two']);
    usePlayer.getState().deleteQueueSnapshot(saved.at);
    expect(usePlayer.getState().queueSnapshots).toEqual([]);
    usePlayer.setState(old);
  });
});
