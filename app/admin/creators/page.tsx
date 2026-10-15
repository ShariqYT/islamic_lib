import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { listCreatorProfilesForReview } from "@/lib/creator/service";
import { CreatorProfileManager } from "@/app/admin/creators/creator-profile-manager";

export const metadata = { title: "Creator profiles", robots: { index: false, follow: false } };
type Props = { searchParams: Promise<{ status?: string | string[] }> };

export const instant = false;

async function AdminCreatorsContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fcreators");
  if (!hasPermission(session.user.role, "users:manage")) redirect("/library");
  const raw = (await searchParams).status;
  const requested = Array.isArray(raw) ? "" : raw;
  const status = ["VERIFIED", "SUSPENDED"].includes(requested ?? "") ? requested as "VERIFIED" | "SUSPENDED" : "PENDING";
  const initialPage = await listCreatorProfilesForReview(status);
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> CREATOR PROFILES</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Creator verification</p><h1>Recognize the<br /><em>people behind it.</em></h1><p className="subpage-lede">Review creator profile details and links. Verification does not change catalog rights or submission decisions; those remain in their existing review workflows.</p></div>
      <nav className="admin-catalog-links" aria-label="Other administration areas"><Link href="/admin">Dashboard →</Link><Link href="/admin/users">User management →</Link><Link href="/admin/audit-logs">Audit log →</Link></nav>
      <CreatorProfileManager initialPage={initialPage} initialStatus={status} />
    </main>
  );
}

export default function AdminCreatorsPage(props: Props) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing creator verification queue" />}><AdminCreatorsContent {...props} /></Suspense>;
}
