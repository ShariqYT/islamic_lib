import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';

/** A concise explanation and recovery action for an interrupted task. */
export function MessageCard({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="message-card" role="alert"><AlertCircle size={20} aria-hidden="true"/><div><strong>{title}</strong><p>{children}</p>{action && <div className="message-card-action">{action}</div>}</div></div>;
}
