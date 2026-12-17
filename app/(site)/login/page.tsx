import { LogIn } from "lucide-react";
import { AuthMotion } from "@/app/ui/auth-motion";
import { PageLoading } from "@/app/ui/page-loading";
import { getDictionary } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { LoginForm } from "@/app/(site)/login/login-form";
import { auth } from "@/auth";
import { hasAdminAccess } from "@/lib/auth/permissions";
import { redirect } from "next/navigation";
import { safeCallbackPath } from "@/lib/auth/redirect";
import { getConfiguredOAuthProviders } from "@/lib/auth/configured-providers";
import { OAuthSignInButtons } from "@/app/(site)/login/oauth-signin-buttons";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

type LoginPageProps = { searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }> };

async function LoginContent({ searchParams }: LoginPageProps) {
  // Auth.js creates a CSRF token when it reads the session, so render this page per request.
  await connection();
  const query = await searchParams;
  const session = await auth();
  const fallbackPath = session?.user?.role && hasAdminAccess(session.user.role) ? "/admin" : "/library";
  const callbackUrl = safeCallbackPath(query.callbackUrl, fallbackPath);
  if (session?.user?.id) redirect(callbackUrl);
  const oauthProviders = getConfiguredOAuthProviders();
  const t = await getDictionary();
  const a = t.auth;
  return (
    <AuthMotion><main className="auth-page page-width">
      <div className="auth-aside">
        <p className="eyebrow"><span className="eyebrow-dot" /> {a.home}</p>
        <h1>{a.goodTo}<br /><em>{a.haveYouBack}</em></h1>
        <p>{a.returnBody}</p>
      </div>
      <section className="auth-card" aria-labelledby="login-title">
        <span className="auth-card-mark" aria-hidden="true"><LogIn size={21} /></span>
        <p className="section-kicker"><span>{a.welcomeBack}</span><span className="kicker-line" /></p>
        <h2 id="login-title">{a.signInTitle}</h2>
        {query.error ? <p className="form-message form-error" role="alert">Social sign-in could not be completed. Try a verified account or sign in with your email and password.</p> : null}
        <LoginForm callbackUrl={callbackUrl} />
        <OAuthSignInButtons providers={oauthProviders} redirectTo={callbackUrl} />
        <p className="auth-switch admin-login-link">{a.administrator} <Link href="/admin/login">{a.adminSignIn}</Link></p>
      </section>
    </main></AuthMotion>
  );
}

function LoginLoading() {
  return <PageLoading variant="auth" label="Preparing secure sign-in" />;
}

export default function LoginPage(props: LoginPageProps) {
  return <Suspense fallback={<LoginLoading />}><LoginContent searchParams={props.searchParams} /></Suspense>;
}
