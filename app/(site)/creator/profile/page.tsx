import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { BadgeCheck, ExternalLink } from "lucide-react";
import { StudioPanel } from "@/app/(site)/creator/studio-ui";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnCreatorOverview } from "@/lib/creator/service";
import { CreatorProfileForm } from "@/app/(site)/creator/profile-form";

export const metadata = { title: "Creator profile", alternates: { canonical: "/creator/profile" }, robots: { index: false, follow: false } };

export const instant = false;

async function CreatorProfileContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator%2Fprofile");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const overview = await getOwnCreatorOverview(session.user.id);
  return (
    <main className="subpage page-width creator-page studio-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> PROFILE</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Profile verification</p>
        <h1>Introduce your<br /><em>work.</em></h1>
        <p className="subpage-lede">Share a short biography and public links. Administrators review every profile before it appears in the creator directory.</p>
        {overview.profile?.status === "VERIFIED" ? <div className="library-actions"><Link className="ui-btn ui-btn-secondary ui-btn-lg" href={`/creators/${overview.profile.id}`}><ExternalLink size={16} aria-hidden="true" /> View public profile</Link></div> : null}
      </div>
      <div className="admin-dashboard-grid studio-grid studio-profile-layout">
        <div className="span-8"><CreatorProfileForm initialProfile={overview.profile} fallbackName={session.user.name ?? undefined} /></div>
        <StudioPanel className="span-4" title="How verification works" description="Usually within a few days" icon={<BadgeCheck size={17} />}>
          <ol className="studio-steps">
            <li><span>1</span><div><strong>Submit your profile</strong><p>Tell listeners who you are and link to places they already know your work.</p></div></li>
            <li><span>2</span><div><strong>An administrator reviews it</strong><p>We check the profile matches the recordings attributed to your account.</p></div></li>
            <li><span>3</span><div><strong>Your profile goes live</strong><p>It appears in the creator directory with your approved recordings.</p></div></li>
          </ol>
          <p className="studio-steps-note">Verification confirms the profile, not ownership of any particular recording.</p>
        </StudioPanel>
      </div>
    </main>
  );
}

export default function CreatorProfilePage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing creator profile" />}><CreatorProfileContent /></Suspense>;
}
