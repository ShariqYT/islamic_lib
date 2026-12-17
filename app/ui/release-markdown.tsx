import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Render release notes without permitting embedded HTML or unsafe URLs. */
export function ReleaseMarkdown({ notes }: { notes: string }) {
  return <div className="app-release-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>{notes}</ReactMarkdown></div>;
}
