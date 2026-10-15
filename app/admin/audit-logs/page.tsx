import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Disc3, FileAudio, Filter, Flag, History, ListMusic, Mic2, Search, ShieldCheck, UserRound, X } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { listAuditLogs } from "@/lib/admin/audit";
import { auditActions } from "@/models/audit-log";
import { libraryPageSchema } from "@/lib/validation/library";
import { SelectField, type SelectOptionGroup } from "@/app/ui/select";
import { AdminPageHeader } from "@/app/admin/admin-ui";

export const metadata = { title: "Audit logs", robots: { index: false, follow: false } };
export const instant = false;
type Search = { page?: string | string[]; action?: string | string[]; subjectType?: string | string[] };
type Props = { searchParams: Promise<Search> };
type AuditAction = (typeof auditActions)[number];
const value = (item?: string | string[]) => Array.isArray(item) ? "" : item ?? "";

const categories: Array<{ key: string; label: string; icon: ReactNode; match: (action: AuditAction) => boolean }> = [
  { key: "accounts", label: "Accounts", icon: <UserRound size={15} aria-hidden="true" />, match: (action) => action.startsWith("USER_") },
  { key: "submissions", label: "Submissions", icon: <FileAudio size={15} aria-hidden="true" />, match: (action) => action.startsWith("SUBMISSION_") },
  { key: "rights", label: "Rights", icon: <Flag size={15} aria-hidden="true" />, match: (action) => action.startsWith("COPYRIGHT_") || action === "TRACK_TAKEN_DOWN" },
  { key: "catalog", label: "Catalog", icon: <Disc3 size={15} aria-hidden="true" />, match: (action) => action.startsWith("TRACK_") || action.startsWith("ARTIST_") || action.startsWith("ALBUM_") },
  { key: "creators", label: "Creators", icon: <Mic2 size={15} aria-hidden="true" />, match: (action) => action.startsWith("CREATOR_") },
  { key: "playlists", label: "Playlists", icon: <ListMusic size={15} aria-hidden="true" />, match: (action) => action.startsWith("PLAYLIST_") },
];

function categoryFor(action: string) {
  return categories.find((category) => category.match(action as AuditAction)) ?? { key: "catalog", label: "Catalog", icon: <ShieldCheck size={15} aria-hidden="true" /> };
}

function actionLabel(action: string) {
  const text = action.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const actionGroups: SelectOptionGroup[] = categories.map((category) => ({
  label: category.label,
  options: auditActions.filter((action) => categoryFor(action).key === category.key).map((action) => ({ value: action, label: actionLabel(action) })),
})).filter((group) => group.options.length);

const dayFormatter = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const timeFormatter = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

async function AuditLogsContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Faudit-logs");
  if (!hasPermission(session.user.role, "audit:read")) redirect("/library");
  const params = await searchParams;
  const pageQuery = libraryPageSchema.safeParse({ page: value(params.page) || "1", limit: 30 });
  const page = pageQuery.success ? pageQuery.data.page : 1;
  const requestedAction = value(params.action);
  const action = auditActions.includes(requestedAction as AuditAction) ? requestedAction : "";
  const subjectType = value(params.subjectType).trim().slice(0, 80);
  const result = await listAuditLogs({ page, limit: 30, ...(action ? { action } : {}), ...(subjectType ? { subjectType } : {}) });
  const filtered = Boolean(action || subjectType);
  const days = result.items.reduce<Array<{ key: string; label: string; entries: typeof result.items }>>((groups, entry) => {
    const date = new Date(entry.createdAt);
    const key = date.toISOString().slice(0, 10);
    const last = groups.at(-1);
    if (last?.key === key) last.entries.push(entry);
    else groups.push({ key, label: dayFormatter.format(date), entries: [entry] });
    return groups;
  }, []);

  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Accountability"
        icon={<History size={14} aria-hidden="true" />}
        title="Audit trail"
        description="Every moderation, account, catalog, and rights decision is recorded here with the person who made it. Entries are read-only."
      />
      <form className="ui-card admin-filter-bar admin-audit-filters" method="get" action="/admin/audit-logs">
        <label className="admin-filter-field">
          <span>Action</span>
          <SelectField name="action" defaultValue={action} aria-label="Filter by action" groups={[{ label: "Any", options: [{ value: "", label: "All actions" }] }, ...actionGroups]} />
        </label>
        <label className="admin-filter-field">
          <span>Subject type</span>
          <span className="ui-input-icon"><Search size={16} aria-hidden="true" /><input className="ui-input" name="subjectType" maxLength={80} defaultValue={subjectType} placeholder="Track, User, Playlist…" /></span>
        </label>
        <div className="admin-filter-buttons">
          <button className="ui-btn" type="submit"><Filter size={15} aria-hidden="true" /> Apply filters</button>
          {filtered ? <Link className="ui-btn ui-btn-ghost" href="/admin/audit-logs"><X size={15} aria-hidden="true" /> Clear</Link> : null}
        </div>
      </form>

      <section className="ui-card admin-audit-card" aria-label="Audit log entries">
        <div className="admin-table-toolbar">
          <p><strong>{result.total.toLocaleString("en")}</strong> {result.total === 1 ? "entry" : "entries"}{filtered ? " match these filters" : " recorded"}</p>
          <span className="admin-table-hint">Times shown in UTC</span>
        </div>
        {days.length ? days.map((day) => (
          <div className="admin-audit-day" key={day.key}>
            <h2>{day.label}<span>{day.entries.length} {day.entries.length === 1 ? "entry" : "entries"}</span></h2>
            <ol className="admin-audit-list">
              {day.entries.map((entry) => {
                const category = categoryFor(entry.action);
                return (
                  <li key={entry.id} data-category={category.key}>
                    <span className="admin-audit-icon" aria-hidden="true">{category.icon}</span>
                    <div className="admin-audit-copy">
                      <div className="admin-audit-top">
                        <span className="ui-badge" data-tone={category.key === "rights" ? "danger" : category.key === "accounts" ? "info" : category.key === "submissions" ? "warning" : category.key === "creators" || category.key === "playlists" ? "success" : "primary"}>{actionLabel(entry.action)}</span>
                        <time dateTime={new Date(entry.createdAt).toISOString()}>{timeFormatter.format(new Date(entry.createdAt))}</time>
                      </div>
                      <p>{entry.summary}</p>
                      <small>
                        {entry.actor ? <><strong>{entry.actor.name}</strong> · {entry.actor.email}</> : <strong>System action</strong>}
                        {" · "}{entry.subjectType}{entry.subjectId ? <code title="Subject ID">{entry.subjectId}</code> : null}
                      </small>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )) : (
          <div className="ui-empty admin-table-empty">
            <span className="ui-empty-icon"><History size={24} aria-hidden="true" /></span>
            <h3>No audit entries match</h3>
            <p>Try another action or subject type.</p>
            {filtered ? <Link className="ui-btn ui-btn-secondary" href="/admin/audit-logs">Clear filters</Link> : null}
          </div>
        )}
        {result.pages > 1 ? (
          <nav className="ui-pagination admin-table-footer" aria-label="Audit pages">
            <span>Page {page} of {result.pages}</span>
            <div className="ui-pagination-controls">
              {page > 1 ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={auditPageHref(page - 1, action, subjectType)}>Newer</Link> : <span className="ui-btn ui-btn-secondary ui-btn-sm" aria-disabled="true">Newer</span>}
              {page < result.pages ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={auditPageHref(page + 1, action, subjectType)}>Older</Link> : <span className="ui-btn ui-btn-secondary ui-btn-sm" aria-disabled="true">Older</span>}
            </div>
          </nav>
        ) : null}
      </section>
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
