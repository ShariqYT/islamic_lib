import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";

export const metadata = { title: "Moderation", robots: { index: false, follow: false } };

export const instant = false;

async function AdminModerationContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fmoderation");
  const role = session.user.role;
  const queues = [
    ...(hasPermission(role, "submission:review") ? [{ href: "/admin/submissions", title: "Submission review", description: "Privately preview and review new audio submissions." }] : []),
    ...(hasPermission(role, "copyright:review") ? [{ href: "/admin/copyright", title: "Copyright and rights reports", description: "Review claims, evidence, takedowns, and claimant decisions." }] : []),
    ...(hasPermission(role, "catalog:manage") ? [{ href: "/admin/playlists", title: "Playlist moderation", description: "Search community playlists and manage shared visibility." }] : []),
    ...(hasPermission(role, "users:manage") ? [{ href: "/admin/creators", title: "Creator profiles", description: "Review creator verification requests and suspended profiles." }] : []),
  ];
  if (queues.length === 0) redirect("/library");
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> MODERATION</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Role-restricted queues</p><h1>Review with<br /><em>the right context.</em></h1><p className="subpage-lede">Open a moderation queue available to your account. Each queue enforces its permissions again on the server.</p></div>
      <nav className="admin-tool-grid" aria-label="Moderation queues">{queues.map((queue) => <Link href={queue.href} key={queue.href}><strong>{queue.title}</strong><span>{queue.description}</span></Link>)}</nav>
    </main>
  );
}

export default function AdminModerationPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing moderation hub" />}><AdminModerationContent /></Suspense>;
}
