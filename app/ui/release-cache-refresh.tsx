'use client';
import { useState } from 'react';

export function ReleaseCacheRefresh() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function refresh() {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/releases/refresh', { method: 'POST' });
      if (!response.ok) throw new Error('Could not refresh release information.');
      setMessage('Refresh requested. Check the app page and update endpoint for the new release.');
    } catch { setMessage('Could not refresh release information. Please try again.'); }
    finally { setBusy(false); }
  }
  return <div><button className="ui-btn ui-btn-secondary" disabled={busy} onClick={() => void refresh()} type="button">{busy ? 'Refreshing…' : 'Refresh release information'}</button>{message && <p role="status">{message}</p>}</div>;
}
