import { AnimatedNumber } from './animated-number';
import { useState, type FormEvent } from 'react';
import { ListOrdered, Save, Trash2 } from 'lucide-react';
import { deleteQueueSnapshot, readQueueSnapshots, saveQueueSnapshot, type QueueEntry, type QueueSnapshot } from './listening-state';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

export function QueueSnapshots({ queue, onRestore, onStorageError }: { queue: QueueEntry[]; onRestore: (items: QueueEntry[]) => void; onStorageError: () => void }) {
  const [snapshots, setSnapshots] = useState<QueueSnapshot[]>(readQueueSnapshots);
  const [name, setName] = useState('');

  function save(event: FormEvent) {
    event.preventDefault();
    const label = name.trim() || `Queue (${queue.length} tracks)`;
    if (!saveQueueSnapshot(label, queue)) { onStorageError(); return; }
    setSnapshots(readQueueSnapshots());
    setName('');
  }

  function remove(at: number) {
    if (!deleteQueueSnapshot(at)) { onStorageError(); return; }
    setSnapshots(readQueueSnapshots());
  }

  return <LocalizedTree language={useMobileLanguage()}><section className="queue-snapshots" aria-label="Saved queues">
    <div className="section-head"><span><strong>Saved queues · <AnimatedNumber value={snapshots.length}/></strong><small>Save this queue and restore it later</small></span></div>
    <form className="queue-snapshot-form" onSubmit={save}>
      <input aria-label="Queue snapshot name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Snapshot name" />
      <button className="text-button" type="submit" disabled={!queue.length}><Save size={16}/> Save queue · <AnimatedNumber value={queue.length}/></button>
    </form>
    {snapshots.length === 0 ? <p className="footnote">Your saved queues will appear here.</p> : snapshots.map((snapshot) => <div className="queue-snapshot" key={snapshot.at}>
      <ListOrdered size={17}/><span><strong>{snapshot.name}</strong><small>{snapshot.items.length} recordings</small></span>
      <button className="text-button" onClick={() => onRestore([...snapshot.items])}>Restore</button>
      <button className="text-button" aria-label={`Delete ${snapshot.name}`} onClick={() => remove(snapshot.at)}><Trash2 size={16}/></button>
    </div>)}
  </section></LocalizedTree>;
}
