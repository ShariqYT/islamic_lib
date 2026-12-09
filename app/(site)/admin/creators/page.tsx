import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BookOpen, ExternalLink, Users } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { countCreatorProfilesByStatus, listCreatorProfilesForReview } from "@/lib/creator/service";
import { CreatorProfileManager } from "@/app/(site)/admin/creators/creator-profile-manager";
import { AdminPageHeader } from "@/app/(site)/admin/admin-ui";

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
  const [initialPage, counts] = await Promise.all([listCreatorProfilesForReview(status), countCreatorProfilesByStatus()]);
  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Creator verification"
        icon={<BookOpen size={14} aria-hidden="true" />}
        title="Creator profiles"
        description="Review creator profile details and links. Verification confirms the profile itself; catalog rights and submission decisions stay in their own review workflows."
        actions={<>
          <Link className="ui-btn ui-btn-secondary" href="/creators" target="_blank"><ExternalLink size={15} aria-hidden="true" /> Public directory</Link>
          <Link className="ui-btn ui-btn-secondary" href="/admin/users"><Users size={15} aria-hidden="true" /> Accounts</Link>
        </>}
      />
      <CreatorProfileManager initialPage={initialPage} initialStatus={status} initialCounts={counts} />
    </main>
  );
}

export default function AdminCreatorsPage(props: Props) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing creator verification queue" />}><AdminCreatorsContent {...props} /></Suspense>;
}
