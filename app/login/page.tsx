import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/app/login/login-form";
import { auth } from "@/auth";
import { hasAdminAccess } from "@/lib/auth/permissions";
import { redirect } from "next/navigation";
import { safeCallbackPath } from "@/lib/auth/redirect";
import { getConfiguredOAuthProviders } from "@/lib/auth/configured-providers";
import { OAuthSignInButtons } from "@/app/login/oauth-signin-buttons";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

type LoginPageProps = { searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }> };

async function LoginContent({ searchParams }: LoginPageProps) {
  const query = await searchParams;
  const session = await auth();
  const fallbackPath = session?.user?.role && hasAdminAccess(session.user.role) ? "/admin" : "/library";
  const callbackUrl = safeCallbackPath(query.callbackUrl, fallbackPath);
  if (session?.user?.id) redirect(callbackUrl);
  const oauthProviders = getConfiguredOAuthProviders();
  return (
    <main className="auth-page page-width">
      <div className="auth-aside">
        <p className="eyebrow"><span className="eyebrow-dot" /> Your listening home</p>
        <h1>Good to<br /><em>have you back.</em></h1>
        <p>Sign in to return to your library and the artists you follow.</p>
      </div>
      <section className="auth-card" aria-labelledby="login-title">
        <p className="section-kicker"><span>WELCOME BACK</span><span className="kicker-line" /></p>
        <h2 id="login-title">Sign in</h2>
        {query.error ? <p className="form-message form-error" role="alert">Social sign-in could not be completed. Try a verified account or sign in with your email and password.</p> : null}
        <LoginForm callbackUrl={callbackUrl} />
        <OAuthSignInButtons providers={oauthProviders} redirectTo={callbackUrl} />
        <p className="auth-switch admin-login-link">Administrator? <Link href="/admin/login">Sign in to administration</Link></p>
      </section>
    </main>
  );
}

function LoginLoading() {
  return <main className="auth-page page-width" aria-busy="true"><div className="auth-aside"><p className="eyebrow"><span className="eyebrow-dot" /> Your listening home</p><h1>Good to<br /><em>have you back.</em></h1><p>Sign in to return to your library and the artists you follow.</p></div><section className="auth-card"><p className="section-kicker"><span>WELCOME BACK</span><span className="kicker-line" /></p><h2 id="login-title">Preparing sign in…</h2><div className="skeleton-line" /></section></main>;
}

export default function LoginPage(props: LoginPageProps) {
  return <Suspense fallback={<LoginLoading />}><LoginContent searchParams={props.searchParams} /></Suspense>;
}
