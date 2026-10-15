import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PasswordForm } from "@/app/settings/password-form";
import { ProfileForm } from "@/app/settings/profile-form";
import { SessionRevocation } from "@/app/settings/session-revocation";
import { EmailChangeForm } from "@/app/settings/email-change-form";
import { AccountDeletion } from "@/app/settings/account-deletion";

export const metadata = { title: "Account settings", robots: { index: false, follow: false } };
export const instant = false;

async function SettingsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <main className="subpage page-width settings-page">
      <div className="section-kicker"><span>YOUR ACCOUNT</span><span className="kicker-line" /> PRIVATE SETTINGS</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Account and security</p>
        <h1>Keep your details<br /><em>up to date.</em></h1>
        <p className="subpage-lede">Manage your display name and credentials. New email addresses are used only after verification.</p>
      </div>
      <div className="account-settings-grid">
        <section id="profile" className="auth-card settings-card" aria-labelledby="profile-settings-heading">
          <p className="section-kicker"><span>PROFILE</span><span className="kicker-line" /></p>
          <h2 id="profile-settings-heading">Profile details</h2>
          <label className="settings-readonly-label" htmlFor="account-email">Verified email</label>
          <input className="settings-readonly" id="account-email" type="email" value={session.user.email ?? ""} readOnly />
          <EmailChangeForm />
          <ProfileForm initialName={session.user.name ?? ""} />
        </section>
        <section className="auth-card settings-card" aria-labelledby="security-settings-heading">
          <p className="section-kicker"><span>SECURITY</span><span className="kicker-line" /></p>
          <h2 id="security-settings-heading">Password and sessions</h2>
          <PasswordForm />
          <SessionRevocation />
        </section>
      </div>
      <section className="auth-card account-deletion-card" aria-labelledby="account-deletion-heading">
        <p className="section-kicker"><span>PERMANENT ACTION</span><span className="kicker-line" /></p>
        <h2 id="account-deletion-heading">Delete your account</h2>
        <p>This immediately signs you out and removes your saved tracks and albums, follows, listening history, notifications, playlists, and creator profile. Unreviewed audio submissions are deleted with their private upload files.</p>
        <p>Published catalog contributions and rights or moderation records may be retained for catalog integrity and legal review. Those records are detached from your contact details where possible and attributed to an anonymized deleted-account record.</p>
        <p>This action cannot be undone. Your email address becomes available for a new account.</p>
        <AccountDeletion />
      </section>
      <p className="settings-back"><Link className="text-link dark-link" href="/library">← Back to your library</Link></p>
    </main>
  );
}

export default function SettingsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing account settings" />}><SettingsContent /></Suspense>;
}
