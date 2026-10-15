import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { RegisterForm } from "@/app/register/register-form";
import { getConfiguredOAuthProviders } from "@/lib/auth/configured-providers";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };

async function RegisterFormContent() {
  await connection();
  return <RegisterForm providers={getConfiguredOAuthProviders()} />;
}

function RegisterFormLoading() {
  return <div className="auth-form" aria-busy="true" aria-label="Preparing account form"><div className="skeleton-line" /><div className="skeleton-line" /><div className="skeleton-line" /></div>;
}

export default function RegisterPage() {
  return (
    <main className="auth-page page-width">
      <div className="auth-aside">
        <p className="eyebrow"><span className="eyebrow-dot" /> A place for your listening</p>
        <h1>Make room<br />for <em>meaning.</em></h1>
        <p>Create an account to start building a personal library as the collection opens.</p>
      </div>
      <section className="auth-card" aria-labelledby="register-title">
        <p className="section-kicker"><span>JOIN THE LIBRARY</span><span className="kicker-line" /></p>
        <h2 id="register-title">Create account</h2>
        <Suspense fallback={<RegisterFormLoading />}><RegisterFormContent /></Suspense>
      </section>
    </main>
  );
}
