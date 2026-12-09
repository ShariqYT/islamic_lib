import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Activity, CheckCircle2, CircleDashed, Clock3, Database, HardDrive, KeyRound, Lock, Mail, Settings2, XCircle } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/app/(site)/admin/admin-ui";

export const metadata = { title: "System configuration", robots: { index: false, follow: false } };

export const instant = false;

type Check = { name: string; description: string; variables: string[]; ready: boolean; required: boolean; icon: ReactNode };

async function AdminSettingsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fsettings");
  if (!hasPermission(session.user.role, "settings:manage")) redirect("/library");
  const env = process.env;
  const checks: Check[] = [
    { name: "MongoDB Atlas", description: "Primary database for accounts, catalog, playlists, and audit history.", variables: ["MONGODB_URI"], ready: Boolean(env.MONGODB_URI), required: true, icon: <Database size={18} /> },
    { name: "Auth.js", description: "Session signing and the canonical URL used in sign-in and email links.", variables: ["AUTH_SECRET", "AUTH_URL"], ready: Boolean(env.AUTH_SECRET && env.AUTH_URL), required: true, icon: <KeyRound size={18} /> },
    { name: "Gmail SMTP", description: "Verification, password reset, submission, and rights-report emails.", variables: ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"], ready: Boolean(env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASS && env.SMTP_FROM), required: true, icon: <Mail size={18} /> },
    { name: "Private Cloudflare R2", description: "Private storage for submitted audio, artwork, and rights evidence.", variables: ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_ENDPOINT"], ready: Boolean(env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME && env.R2_ENDPOINT), required: true, icon: <HardDrive size={18} /> },
    { name: "Protected scheduled maintenance", description: "Authorizes cron jobs that send queued email and clean up stale uploads (16+ characters).", variables: ["CRON_SECRET"], ready: Boolean(env.CRON_SECRET && env.CRON_SECRET.length >= 16), required: true, icon: <Clock3 size={18} /> },
    { name: "Sentry error monitoring", description: "Optional privacy-filtered error reporting.", variables: ["SENTRY_DSN"], ready: Boolean(env.SENTRY_DSN), required: false, icon: <Activity size={18} /> },
  ];
  const required = checks.filter((check) => check.required);
  const readyRequired = required.filter((check) => check.ready).length;
  const percent = Math.round((readyRequired / required.length) * 100);
  const allReady = readyRequired === required.length;

  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Super administration"
        icon={<Settings2 size={14} aria-hidden="true" />}
        title="System configuration"
        description="Presence checks for the environment values this deployment needs. Secret values are never displayed, and no live connection, email, or storage requests are made."
      />
      <section className="ui-card admin-config-summary" aria-label="Configuration readiness">
        <div className="admin-config-ring" style={{ "--progress": `${percent * 3.6}deg` } as CSSProperties} data-ready={allReady ? "true" : undefined}>
          <span>{readyRequired}/{required.length}</span>
        </div>
        <div>
          <h2>{allReady ? "Ready for production" : `${required.length - readyRequired} required ${required.length - readyRequired === 1 ? "integration is" : "integrations are"} missing`}</h2>
          <p>{allReady ? "Every required integration has its environment values in place." : "Add the missing values in your hosting provider’s environment settings, then redeploy."}</p>
        </div>
      </section>
      <ul className="ui-card admin-config-list" aria-label="Integration checks">
        {checks.map((check) => {
          const state = check.ready ? "ready" : check.required ? "missing" : "optional";
          return (
            <li key={check.name} data-state={state}>
              <span className="admin-config-icon" aria-hidden="true">{check.icon}</span>
              <div className="admin-config-copy">
                <strong>{check.name}<span className="ui-badge">{check.required ? "Required" : "Optional"}</span></strong>
                <p>{check.description}</p>
                <div className="admin-config-vars"><Lock size={12} aria-hidden="true" />{check.variables.map((variable) => <code key={variable}>{variable}</code>)}</div>
              </div>
              <span className="ui-badge admin-config-status" data-tone={check.ready ? "success" : check.required ? "danger" : undefined}>
                {check.ready ? <CheckCircle2 size={13} aria-hidden="true" /> : check.required ? <XCircle size={13} aria-hidden="true" /> : <CircleDashed size={13} aria-hidden="true" />}
                {check.ready ? "Configured" : check.required ? "Missing" : "Not configured"}
              </span>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

export default function AdminSettingsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing system configuration" />}><AdminSettingsContent /></Suspense>;
}
