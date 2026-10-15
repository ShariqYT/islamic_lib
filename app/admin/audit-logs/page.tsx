import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { listAuditLogs } from "@/lib/admin/audit";
import { auditActions } from "@/models/audit-log";
import { libraryPageSchema } from "@/lib/validation/library";

export const metadata = { title: "Audit logs", robots: { index: false, follow: false } };
export const instant = false;
type Search = { page?: string | string[]; action?: string | string[]; subjectType?: string | string[] };
type Props = { searchParams: Promise<Search> };
const value = (item?: string | string[]) => Array.isArray(item) ? "" : item ?? "";

async function AuditLogsContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Faudit-logs");
  if (!hasPermission(session.user.role, "audit:read")) redirect("/library");
  const params = await searchParams;
  const pageQuery = libraryPageSchema.safeParse({ page: value(params.page) || "1", limit: 30 });
  const page = pageQuery.success ? pageQuery.data.page : 1;
  const action = value(params.action);
  const subjectType = value(params.subjectType).trim().slice(0, 80);
  const result = await listAuditLogs({ page, limit: 30, ...(auditActions.includes(action as (typeof auditActions)[number]) ? { action } : {}), ...(subjectType ? { subjectType } : {}) });
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> AUDIT LOG</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Recorded administrative actions</p><h1>Changes leave<br /><em>a trail.</em></h1><p className="subpage-lede">Review recent moderation, account, catalog, and rights decisions. Audit entries cannot be edited from this page.</p></div>
      <nav className="admin-catalog-links" aria-label="Other administration areas"><Link href="/admin">Dashboard →</Link><Link href="/admin/users">User management →</Link><Link href="/admin/creators">Creator review →</Link></nav>
      <form className="audit-filter-form" method="get">
        <label>Action<select name="action" defaultValue={action}><option value="">All actions</option>{auditActions.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></label>
        <label>Subject type<input name="subjectType" maxLength={80} defaultValue={subjectType} placeholder="Track, User, Playlist…" /></label>
        <button className="button button-dark" type="submit">Filter audit log</button>
      </form>
      <div className="audit-log-list" aria-label="Audit log entries">{result.items.length ? result.items.map((entry) => <article key={entry.id}>
        <div className="audit-log-heading"><strong>{entry.action.replaceAll("_", " ")}</strong><time dateTime={new Date(entry.createdAt).toISOString()}>{new Date(entry.createdAt).toLocaleString()}</time></div>
        <p>{entry.summary}</p>
        <span>{entry.actor ? `${entry.actor.name} · ${entry.actor.email}` : "System action"} · {entry.subjectType}{entry.subjectId ? ` · ${entry.subjectId}` : ""}</span>
      </article>) : <p className="library-empty">No audit entries match these filters.</p>}</div>
      {result.pages > 1 && <nav className="history-pagination" aria-label="Audit pages">
        {page > 1 ? <Link className="button button-outline" href={auditPageHref(page - 1, action, subjectType)}>← Newer</Link> : <span />}
        <span>Page {page} of {result.pages}</span>
        {page < result.pages ? <Link className="button button-outline" href={auditPageHref(page + 1, action, subjectType)}>Older →</Link> : <span />}
      </nav>}
    </main>
  );
}

function auditPageHref(page: number, action: string, subjectType: string) {
  const params = new URLSearchParams({ page: String(page) });
  if (action) params.set("action", action);
  if (subjectType) params.set("subjectType", subjectType);
  return `/admin/audit-logs?${params.toString()}`;
}

export default function AuditLogsPage(props: Props) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing audit trail" />}><AuditLogsContent {...props} /></Suspense>;
}
