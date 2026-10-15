import { AudioLines, ShieldCheck } from "lucide-react";

type LoadingVariant = "catalog" | "workspace" | "auth" | "upload" | "inline";

/** A consistent, layout-aware Suspense fallback; never pretends content has loaded. */
export function PageLoading({ variant = "catalog", label = "Preparing your listening space" }: { variant?: LoadingVariant; label?: string }) {
  const body = <>
    <div className="loading-heading"><span className="loading-emblem">{variant === "workspace" ? <ShieldCheck size={21} /> : <AudioLines size={21} />}</span><div><span className="state-kicker">A MOMENT OF QUIET</span><p role="status">{label}…</p></div></div>
    <div className="loading-content" aria-hidden="true"><span className="loading-shape loading-title" /><span className="loading-shape loading-subtitle" />
      {variant === "auth" || variant === "inline" || variant === "upload" ? <div className="loading-form">{[0, 1, 2].map((i) => <span className="loading-shape loading-field" key={i} />)}<span className="loading-shape loading-action" /></div> : <div className="loading-grid">{[0, 1, 2, 3].map((i) => <div className="loading-tile" key={i}><span className={`loading-shape ${variant === "workspace" ? "loading-metric" : "loading-cover"}`} /><span className="loading-shape loading-caption" /><span className="loading-shape loading-detail" /></div>)}</div>}
    </div>
  </>;
  return variant === "inline" ? <div className="page-loading loading-inline" aria-busy="true" aria-label={label}>{body}</div> : <main className={`page-loading page-width loading-${variant}`} aria-busy="true" aria-label={label}>{body}</main>;
}
