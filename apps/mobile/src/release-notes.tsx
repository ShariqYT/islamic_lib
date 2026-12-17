import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** GitHub release bodies may contain JSON-escaped newlines from older publishing scripts. */
export function normalizeReleaseNotes(notes: string) {
  return notes.replace(/\\r\\n|\\n/g, '\n');
}

export function ReleaseNotes({ notes }: { notes: string }) {
  return <div className="update-release-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{
    a: ({ node: _node, children, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer">{children}</a>,
    table: ({ node: _node, children, ...props }) => <div className="update-release-table"><table {...props}>{children}</table></div>,
  }}>{normalizeReleaseNotes(notes)}</ReactMarkdown></div>;
}
