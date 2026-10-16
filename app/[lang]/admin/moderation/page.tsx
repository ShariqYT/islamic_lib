import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, CheckCircle2, FileAudio, Flag, ListMusic, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getAttentionQueue } from "@/lib/admin/analytics";
import { connectToDatabase } from "@/lib/db/connect";
import { PlaylistModel } from "@/models/playlist";
import { requestTimestamp } from "@/lib/request-time";
import { AdminPageHeader, formatAge } from "@/app/[lang]/admin/admin-ui";

export const metadata = { title: "Moderation", robots: { index: false, follow: false } };

export const instant = false;

type QueueRow = {
  href: string;
  title: string;
  description: string;
  icon: ReactNode;
  tone: "primary" | "danger" | "success" | "info";
  primary: { value: number; label: string };
  secondary?: { value: number; label: string };
  oldest?: string | null;
};

async function AdminModerationContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fmoderation");
  const role = session.user.role;
  const scope = {
    submissions: hasPermission(role, "submission:review"),
    rights: hasPermission(role, "copyright:review"),
    creators: hasPermission(role, "users:manage"),
    accounts: false,
  };
  const playlists = hasPermission(role, "catalog:manage");
  if (!scope.submissions && !scope.rights && !scope.creators && !playlists) redirect("/library");
  const now = requestTimestamp();
  await connectToDatabase();
  const [queue, hiddenPlaylists, sharedPlaylists] = await Promise.all([
    getAttentionQueue(scope),
    playlists ? PlaylistModel.countDocuments({ moderationStatus: "HIDDEN" }) : 0,
    playlists ? PlaylistModel.countDocuments({ visibility: { $in: ["PUBLIC", "UNLISTED"] } }) : 0,
  ]);

  const rows: QueueRow[] = [
    ...(queue.submissions ? [{ href: "/admin/submissions", title: "Submission review", description: "Privately preview new audio submissions, refine their details, and decide what joins the catalog.", icon: <FileAudio size={20} />, tone: "primary" as const, primary: { value: queue.submissions.pending, label: "waiting" }, secondary: { value: queue.submissions.inReview, label: "in review" }, oldest: queue.submissions.oldestPending }] : []),
    ...(queue.rights ? [{ href: "/admin/copyright", title: "Copyright and rights reports", description: "Review claims and evidence, record takedowns, and keep claimants informed.", icon: <Flag size={20} />, tone: "danger" as const, primary: { value: queue.rights.open, label: "new" }, secondary: { value: queue.rights.inReview, label: "in review" }, oldest: queue.rights.oldestOpen }] : []),
    ...(queue.creators ? [{ href: "/admin/creators", title: "Creator profiles", description: "Verify creator profile requests and manage suspended profiles.", icon: <BadgeCheck size={20} />, tone: "success" as const, primary: { value: queue.creators.pending, label: "pending" } }] : []),
    ...(playlists ? [{ href: "/admin/playlists", title: "Playlist moderation", description: "Search community playlists and manage shared visibility.", icon: <ListMusic size={20} />, tone: "info" as const, primary: { value: sharedPlaylists, label: "shared" }, secondary: { value: hiddenPlaylists, label: "hidden" } }] : []),
  ];
  const waiting = (queue.submissions?.pending ?? 0) + (queue.rights?.open ?? 0) + (queue.creators?.pending ?? 0);

  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Moderation"
        icon={<ShieldCheck size={14} aria-hidden="true" />}
        title="Moderation hub"
        description="Every queue your role can act on, with live counts. Each queue checks your permissions again on the server."
      />
      <div className={`admin-hub-summary${waiting ? "" : " is-clear"}`} role="status">
        {waiting ? <ShieldCheck size={20} aria-hidden="true" /> : <CheckCircle2 size={20} aria-hidden="true" />}
        <div><strong>{waiting ? `${waiting} ${waiting === 1 ? "item needs" : "items need"} a decision` : "All caught up"}</strong><span>{waiting ? "Oldest items are listed first inside each queue." : "There is nothing waiting in the queues you can review."}</span></div>
      </div>
      <nav className="ui-card admin-hub-list" aria-label="Moderation queues">
        {rows.map((row) => (
          <Link className="admin-hub-row" href={row.href} key={row.href}>
            <span className="admin-hub-icon" data-tone={row.tone} aria-hidden="true">{row.icon}</span>
            <span className="admin-hub-copy"><strong>{row.title}</strong><small>{row.description}</small></span>
            {/* Fixed slots keep the counts and age badges aligned from one queue to the next. */}
            <span className="admin-hub-stats">
              <span className="admin-hub-stat"><b data-active={row.primary.value > 0 && row.primary.label !== "shared" ? "true" : undefined}>{row.primary.value}</b>{row.primary.label}</span>
              {row.secondary ? <span className="admin-hub-stat"><b>{row.secondary.value}</b>{row.secondary.label}</span> : <span className="admin-hub-slot" aria-hidden="true" />}
              {row.oldest ? <span className="ui-badge" data-tone={now - new Date(row.oldest).getTime() > 3 * 86_400_000 ? "warning" : undefined}>Oldest {formatAge(row.oldest, now)}</span> : <span className="admin-hub-slot" aria-hidden="true" />}
            </span>
            <span className="admin-hub-open">Open <ArrowRight size={15} aria-hidden="true" /></span>
          </Link>
        ))}
      </nav>
    </main>
  );
}

export default function AdminModerationPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing moderation hub" />}><AdminModerationContent /></Suspense>;
}
