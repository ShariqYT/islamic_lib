import { ArrowLeft as UiArrowLeft } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import { PerformanceMode } from "@/app/(site)/settings/performance-mode";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BadgeCheck, BellRing, Gauge, KeyRound, Mail, ShieldCheck, TriangleAlert, UserRound } from "lucide-react";
import { auth } from "@/auth";
import { PasswordForm } from "@/app/(site)/settings/password-form";
import { ProfileForm } from "@/app/(site)/settings/profile-form";
import { SessionRevocation } from "@/app/(site)/settings/session-revocation";
import { EmailChangeForm } from "@/app/(site)/settings/email-change-form";
import { AccountDeletion } from "@/app/(site)/settings/account-deletion";
import { EmailPreferences } from "@/app/(site)/settings/email-preferences";
import { UserAvatar } from "@/app/ui/user-avatar";
import type { UserRole } from "@/models/user";

export const metadata = { title: "Account settings", robots: { index: false, follow: false } };
export const instant = false;

const roleLabels: Record<UserRole, string> = {
  USER: "Listener",
  CREATOR: "Creator",
  MODERATOR: "Moderator",
  ADMIN: "Administrator",
  SUPER_ADMIN: "Super administrator",
};

const sections = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "email", label: "Email", icon: Mail },
  { id: "notifications", label: "Email updates", icon: BellRing },
  { id: "performance", label: "Performance", icon: Gauge },
  { id: "security", label: "Password & sessions", icon: KeyRound },
  { id: "danger", label: "Delete account", icon: TriangleAlert },
];

async function SettingsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fsettings");
  const role = session.user.role;

  return (
    <main className="subpage page-width settings-page">
      <header className="settings-hero">
        <UserAvatar size="xl" src={session.user.image} name={session.user.name} email={session.user.email} />
        <div className="settings-hero-copy">
          <p className="ui-page-eyebrow"><ShieldCheck size={14} aria-hidden="true" /> Account and security</p>
          <h1 className="ui-page-title">{session.user.name || "Your account"}</h1>
          <p className="settings-hero-meta">
            <span>{session.user.email}</span>
            <span className="ui-badge" data-tone="success"><BadgeCheck size={12} aria-hidden="true" /> Verified</span>
            {role ? <span className="ui-badge" data-tone="primary">{roleLabels[role]}</span> : null}
          </p>
        </div>
      </header>

      <nav className="settings-nav" aria-label="Settings sections">
        {sections.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`} className={id === "danger" ? "is-danger" : undefined}><Icon size={15} aria-hidden="true" /> {label}</a>)}
      </nav>

      <div className="settings-sections">
        <section id="profile" className="settings-section" aria-labelledby="profile-settings-heading">
          <div className="settings-section-intro">
            <h2 id="profile-settings-heading">Profile</h2>
            <p>How your name appears across IslamicLib.</p>
          </div>
          <div className="settings-section-body">
            <ProfileForm initialName={session.user.name ?? ""} initialAvatarUrl={session.user.image} />
          </div>
        </section>

        <section id="email" className="settings-section" aria-labelledby="email-settings-heading">
          <div className="settings-section-intro">
            <h2 id="email-settings-heading">Email address</h2>
            <p>Used to sign in and for review and security notices. New addresses are used only after verification.</p>
          </div>
          <div className="settings-section-body">
            <div className="settings-current-email">
              <Mail size={17} aria-hidden="true" />
              <div><span>Current email</span><strong>{session.user.email}</strong></div>
              <span className="ui-badge" data-tone="success"><BadgeCheck size={12} aria-hidden="true" /> Verified</span>
            </div>
            <EmailChangeForm />
          </div>
        </section>

        <section id="notifications" className="settings-section" aria-labelledby="notification-settings-heading">
          <div className="settings-section-intro">
            <h2 id="notification-settings-heading">Email updates</h2>
            <p>Optional emails. Review, security and account notices are always sent.</p>
          </div>
          <div className="settings-section-body">
            <EmailPreferences />
          </div>
        </section>

        <section id="performance" className="settings-section" aria-labelledby="performance-settings-heading">
          <div className="settings-section-intro">
            <h2 id="performance-settings-heading">Performance &amp; battery</h2>
            <p>Keeps IslamicLib smooth on older phones and gentle on your battery. Saved on this device.</p>
          </div>
          <div className="settings-section-body">
            <PerformanceMode />
          </div>
        </section>

        <section id="security" className="settings-section" aria-labelledby="security-settings-heading">
          <div className="settings-section-intro">
            <h2 id="security-settings-heading">Password &amp; sessions</h2>
            <p>Changing your password signs you out everywhere so you can sign back in safely.</p>
          </div>
          <div className="settings-section-body">
            <PasswordForm />
            <SessionRevocation />
          </div>
        </section>

        <section id="danger" className="settings-section settings-section-danger" aria-labelledby="account-deletion-heading">
          <div className="settings-section-intro">
            <h2 id="account-deletion-heading">Delete your account</h2>
            <p>This action is permanent and cannot be undone.</p>
          </div>
          <div className="settings-section-body">
            <div className="ui-alert" data-tone="danger">
              <TriangleAlert size={17} aria-hidden="true" />
              <div>
                <strong>What happens when you delete your account</strong>
                <p>You are signed out immediately, and your saved tracks and albums, follows, listening history, notifications, playlists, and creator profile are removed. Unreviewed audio submissions are deleted with their private upload files.</p>
                <p>Published catalog contributions and rights or moderation records may be retained for catalog integrity and legal review, detached from your contact details where possible. Your email address becomes available for a new account.</p>
              </div>
            </div>
            <AccountDeletion />
          </div>
        </section>
      </div>
      <p className="settings-back"><Link className="ui-link" href="/library"><UiArrowLeft size={16} aria-hidden="true" /> Back to your library</Link></p>
    </main>
  );
}

export default function SettingsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing account settings" />}><SettingsContent /></Suspense>;
}
