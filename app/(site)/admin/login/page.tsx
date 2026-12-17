import { AuthMotion } from "@/app/ui/auth-motion";
import { PageLoading } from "@/app/ui/page-loading";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { CircleAlert, LockKeyhole, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { LoginForm } from "@/app/(site)/login/login-form";
import { hasAdminAccess } from "@/lib/auth/permissions";
import { safeCallbackPath } from "@/lib/auth/redirect";

export const metadata: Metadata = { title: "Administrator sign in", robots: { index: false, follow: false } };

type AdminLoginPageProps = { searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }> };

async function AdminLoginContent({ searchParams }: AdminLoginPageProps) {
  await connection();
  const [query, session] = await Promise.all([searchParams, auth()]);
  const callbackUrl = safeCallbackPath(query.callbackUrl, "/admin");
  if (session?.user?.id && hasAdminAccess(session.user.role)) redirect(callbackUrl);

  return (
    <AuthMotion><main className="admin-login-page">
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-login-brand">
          <span className="admin-login-icon" aria-hidden="true"><ShieldCheck size={26} /></span>
          <span className="ui-badge" data-tone="primary"><LockKeyhole size={12} aria-hidden="true" /> Restricted access</span>
        </div>
        <h1 id="admin-login-title">Administration sign in</h1>
        <p className="admin-login-copy">Use an active, verified moderator or administrator account to continue.</p>
        {query.error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Sign-in could not be completed.</strong><p>Use the email and password of an authorized administration account.</p></div></div> : null}
        {session?.user?.id ? <div className="ui-alert" data-tone="warning" role="status"><CircleAlert size={17} aria-hidden="true" /><div><strong>Signed in without admin access</strong><p>You’re currently signed in as {session.user.email}. Enter an authorized account to switch sessions.</p></div></div> : null}
        <LoginForm callbackUrl={callbackUrl} adminOnly />
        <p className="admin-login-note"><LockKeyhole size={14} aria-hidden="true" /> Permissions are checked on every administration page, and decisions are recorded in the audit log.</p>
        <div className="auth-single-footer"><Link href="/login">Back to sign in</Link></div>
      </section>
    </main></AuthMotion>
  );
}

function AdminLoginLoading() {
  return <PageLoading variant="auth" label="Preparing secure sign-in" />;
}

export default function AdminLoginPage(props: AdminLoginPageProps) {
  return <Suspense fallback={<AdminLoginLoading />}><AdminLoginContent searchParams={props.searchParams} /></Suspense>;
}
