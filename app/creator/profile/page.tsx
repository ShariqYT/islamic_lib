import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnCreatorOverview } from "@/lib/creator/service";
import { CreatorProfileForm } from "@/app/creator/profile-form";

export const metadata = { title: "Creator profile", alternates: { canonical: "/creator/profile" }, robots: { index: false, follow: false } };

export const instant = false;

async function CreatorProfileContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator%2Fprofile");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const overview = await getOwnCreatorOverview(session.user.id);
  return (
    <main className="subpage page-width creator-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> PROFILE</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Profile verification</p><h1>Introduce your<br /><em>work.</em></h1><p className="subpage-lede">Share a short biography and verified public links. Profile details are available to administrators while they are reviewed.</p></div>
      <nav className="creator-links" aria-label="Creator studio"><Link href="/creator">Overview</Link><Link href="/creator/releases">My releases</Link><Link href="/creator/analytics">Listening analytics</Link><Link href="/creator/profile">Creator profile</Link></nav>
      <CreatorProfileForm initialProfile={overview.profile} />
    </main>
  );
}

export default function CreatorProfilePage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing creator profile" />}><CreatorProfileContent /></Suspense>;
}
