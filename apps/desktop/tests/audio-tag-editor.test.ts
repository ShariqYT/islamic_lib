import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioTagEditor } from '../src/components/AudioTagEditor';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), scanFiles: vi.fn(), addTracks: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('../src/services/adapters', () => ({ nativeLibraryService: { scanFiles: mocks.scanFiles } }));
vi.mock('../src/stores/player', () => { const usePlayer = Object.assign((selector: (state: { powerMode: string }) => unknown) => selector({ powerMode: 'normal' }), { getState: () => ({ addOnlineTracks: mocks.addTracks }) }); return { usePlayer }; });
class TestResizeObserver { observe() {} disconnect() {} unobserve() {} }
vi.stubGlobal('ResizeObserver', TestResizeObserver);
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let container: HTMLDivElement;
const track = { id: 'C:\\music\\original.mp3', path: 'C:\\music\\original.mp3', title: 'Old title', reciter: 'Old artist', album: 'Old album', duration: 100, palette: 'sand', mark: 'O', source: 'local' as const };
beforeEach(() => { mocks.invoke.mockReset(); mocks.scanFiles.mockReset(); mocks.addTracks.mockReset(); container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(async () => { await act(async () => root.unmount()); container.remove(); });
describe('audio tag editor', () => {
  it('saves a separate copy and does not send unchanged fields for modification', async () => {
    mocks.invoke.mockResolvedValue({ path: 'C:\\music\\edited.mp3', backupPath: null });
    await act(async () => root.render(React.createElement(AudioTagEditor, { track, onClose: () => undefined })));
    const title = [...document.querySelectorAll<HTMLInputElement>('input')].find((input) => input.value === 'Old title')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(title, 'New title'); title.dispatchEvent(new Event('input', { bubbles: true })); });
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Save edited copy')!;
    await act(async () => button.click());
    expect(mocks.invoke).toHaveBeenCalledWith('export_tagged_audio', expect.objectContaining({ path: track.path, saveMode: 'copy', edit: expect.objectContaining({ title: 'New title', artist: null, album: null, genre: null, artworkJpeg: null, removeArtwork: false }) }));
    expect(document.querySelector('[role=status]')?.textContent).toContain('original file was not changed');
  });
  it('reports a cancelled save without claiming changes', async () => {
    mocks.invoke.mockResolvedValue(null);
    await act(async () => root.render(React.createElement(AudioTagEditor, { track, onClose: () => undefined })));
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Save edited copy')!;
    await act(async () => button.click());
    expect(document.querySelector('[role=status]')?.textContent).toContain('Save cancelled');
  });
  it('requires explicit confirmation before replacing the original and shows the backup', async () => {
    mocks.invoke.mockResolvedValue({ path: track.path, backupPath: 'C:\\music\\.islamiclib-backups\\backup.mp3' });
    mocks.scanFiles.mockResolvedValue([{ ...track, title: 'Updated' }]);
    await act(async () => root.render(React.createElement(AudioTagEditor, { track, onClose: () => undefined })));
    const radio = document.querySelector<HTMLInputElement>('input[value=original]')!;
    await act(async () => radio.click());
    const review = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Review original replacement')!;
    await act(async () => review.click());
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(document.querySelector('[role=alert]')?.textContent).toContain('.islamiclib-backups');
    const confirm = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Confirm replace original')!;
    await act(async () => confirm.click());
    expect(mocks.invoke).toHaveBeenCalledWith('export_tagged_audio', expect.objectContaining({ path: track.path, saveMode: 'original' }));
    expect(mocks.scanFiles).toHaveBeenCalledWith([track.path]);
    expect(mocks.addTracks).toHaveBeenCalledOnce();
    expect(document.querySelector('[role=status]')?.textContent).toContain('Backup saved at');
  });
  it('anchors the editor transition and returns focus to its launcher on close', async () => {
    const onClose = vi.fn(); const returnFocus = vi.fn();
    await act(async () => root.render(React.createElement(AudioTagEditor, { track, onClose, returnFocus, sourceRect: { left: 20, top: 40, width: 180, height: 32 } })));
    expect(document.querySelector('.gooey-modal-source')?.textContent).toContain('Edit tags and artwork');
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Close dialog"]')!.click());
    expect(onClose).toHaveBeenCalledOnce();
    expect(returnFocus).toHaveBeenCalledOnce();
  });
  it('cancels original replacement without modifying the file', async () => {
    await act(async () => root.render(React.createElement(AudioTagEditor, { track, onClose: () => undefined })));
    await act(async () => document.querySelector<HTMLInputElement>('input[value=original]')!.click());
    await act(async () => [...document.querySelectorAll('button')].find((item) => item.textContent === 'Review original replacement')!.click());
    await act(async () => [...document.querySelectorAll('button')].find((item) => item.textContent === 'Cancel replacement')!.click());
    expect(document.querySelector('[role=alert]')).toBeNull();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

});
