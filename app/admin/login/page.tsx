import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "@/app/login/login-form";
import { hasAdminAccess } from "@/lib/auth/permissions";
import { safeCallbackPath } from "@/lib/auth/redirect";
import { getConfiguredOAuthProviders } from "@/lib/auth/configured-providers";
import { OAuthSignInButtons } from "@/app/login/oauth-signin-buttons";

export const metadata: Metadata = { title: "Administrator sign in", robots: { index: false, follow: false } };

type AdminLoginPageProps = { searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }> };

async function AdminLoginContent({ searchParams }: AdminLoginPageProps) {
  await connection();
  const [query, session] = await Promise.all([searchParams, auth()]);
  const callbackUrl = safeCallbackPath(query.callbackUrl, "/admin");
  if (session?.user?.id && hasAdminAccess(session.user.role)) redirect(callbackUrl);

  return (
    <main className="auth-page auth-page-single page-width">
      <section className="auth-card" aria-labelledby="admin-login-title">
        <p className="section-kicker"><span>RESTRICTED ACCESS</span><span className="kicker-line" /></p>
        <h1 id="admin-login-title">Administration<br /><em>sign in.</em></h1>
        <p className="admin-login-copy">Use an active, verified moderator or administrator account to continue.</p>
        {query.error ? <p className="form-message form-error" role="alert">Social sign-in could not be completed. Try a verified account or sign in with your email and password.</p> : null}
        {session?.user?.id ? <p className="form-message form-error" role="status">You’re currently signed in as {session.user.email}. Enter an authorized account to switch sessions.</p> : null}
        <LoginForm callbackUrl={callbackUrl} adminOnly />
        <OAuthSignInButtons providers={getConfiguredOAuthProviders()} redirectTo={callbackUrl} />
        <p className="auth-switch"><Link href="/login">Return to listener sign in</Link></p>
      </section>
    </main>
  );
}

function AdminLoginLoading() {
  return <main className="auth-page auth-page-single page-width" aria-busy="true"><section className="auth-card"><p className="section-kicker"><span>RESTRICTED ACCESS</span><span className="kicker-line" /></p><h1>Preparing sign in…</h1><div className="skeleton-line" /></section></main>;
}

export default function AdminLoginPage(props: AdminLoginPageProps) {
  return <Suspense fallback={<AdminLoginLoading />}><AdminLoginContent searchParams={props.searchParams} /></Suspense>;
}
