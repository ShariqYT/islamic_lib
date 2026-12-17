import { UserPlus } from "lucide-react";
import { AuthMotion } from "@/app/ui/auth-motion";
import { PageLoading } from "@/app/ui/page-loading";
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { RegisterForm } from "@/app/(site)/register/register-form";
import { getConfiguredOAuthProviders } from "@/lib/auth/configured-providers";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };

async function RegisterFormContent() {
  await connection();
  return <RegisterForm providers={getConfiguredOAuthProviders()} />;
}

function RegisterFormLoading() {
  return <PageLoading variant="inline" label="Preparing secure sign-in" />;
}

export default function RegisterPage() {
  return (
    <AuthMotion><main className="auth-page page-width">
      <div className="auth-aside">
        <p className="eyebrow"><span className="eyebrow-dot" /> A place for your listening</p>
        <h1>Make room<br />for <em>meaning.</em></h1>
        <p>Create an account to start building a personal library as the collection opens.</p>
      </div>
      <section className="auth-card" aria-labelledby="register-title">
        <span className="auth-card-mark" aria-hidden="true"><UserPlus size={21} /></span>
        <p className="section-kicker"><span>JOIN THE LIBRARY</span><span className="kicker-line" /></p>
        <h2 id="register-title">Create account</h2>
        <Suspense fallback={<RegisterFormLoading />}><RegisterFormContent /></Suspense>
      </section>
    </main></AuthMotion>
  );
}
