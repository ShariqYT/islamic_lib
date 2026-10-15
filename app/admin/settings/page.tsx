import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";

export const metadata = { title: "System configuration", robots: { index: false, follow: false } };

export const instant = false;

async function AdminSettingsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fsettings");
  if (!hasPermission(session.user.role, "settings:manage")) redirect("/library");
  const checks = [
    { name: "MongoDB Atlas", ready: Boolean(process.env.MONGODB_URI), required: true },
    { name: "Auth.js", ready: Boolean(process.env.AUTH_SECRET && process.env.AUTH_URL), required: true },
    { name: "Gmail SMTP", ready: Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM), required: true },
    { name: "Private Cloudflare R2", ready: Boolean(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME && process.env.R2_ENDPOINT), required: true },
    { name: "Protected scheduled maintenance", ready: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 16), required: true },
    { name: "Sentry error monitoring", ready: Boolean(process.env.SENTRY_DSN), required: false },
  ];
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>SUPER ADMINISTRATION</span><span className="kicker-line" /> CONFIGURATION</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Presence checks only</p><h1>Know what this<br /><em>deployment needs.</em></h1><p className="subpage-lede">This page reports whether required environment values are present. It never shows secret values and does not make live connection, email, or storage requests.</p></div>
      <dl className="admin-config-checks">{checks.map((check) => <div key={check.name}><dt>{check.name}<small>{check.required ? "Required integration" : "Optional integration"}</small></dt><dd className={check.ready ? "config-ready" : check.required ? "config-missing" : "config-optional"}>{check.ready ? "Configured" : check.required ? "Missing" : "Not configured"}</dd></div>)}</dl>
    </main>
  );
}

export default function AdminSettingsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing system configuration" />}><AdminSettingsContent /></Suspense>;
}
