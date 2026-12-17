"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";


import Link from "next/link";
import { AuthPending } from "@/app/ui/auth-pending";
import { PasswordInput } from "@/app/ui/password-input";
import { useRef, useState, type FormEvent } from "react";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { VerificationCodeForm } from "@/app/(site)/verify-email/verification-code-form";
import { OAuthSignInButtons } from "@/app/(site)/login/oauth-signin-buttons";
import type { OAuthProviderId } from "@/lib/auth/provider-types";

type FormStatus = { kind: "error" | "success"; message: string } | null;

export function RegisterForm({ providers }: { providers: OAuthProviderId[] }) {
  const [status, setStatus] = useState<FormStatus>(null);
  const [pending, setPending] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const requestInFlight = useRef(false);

  async function submit(formData: FormData) {
    setPending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        const message = result.error ?? "Account registration is temporarily unavailable.";
        setStatus({ kind: "error", message });
        showToast(message, "error");
        return;
      }
      const email = String(formData.get("email") ?? "").trim().toLowerCase();
      setVerificationEmail(email);
      showToast("If this address needs verification, a one-time code has been sent.", "success");
    } catch {
      const message = "We couldn’t reach the account service. Please try again.";
      setStatus({ kind: "error", message });
      showToast(message, "error");
    } finally {
      requestInFlight.current = false;
      setPending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    void submit(new FormData(event.currentTarget));
  }

  if (verificationEmail) {
    return (
      <div className="register-verification-step">
        <div className="ui-alert" data-tone="success" role="status">
          <CircleCheck size={18} aria-hidden="true" />
          <div><strong>Check your email</strong><p>If this address needs verification, an 8-digit code is on its way. Already have an account? Sign in below.</p></div>
        </div>
        <VerificationCodeForm initialEmail={verificationEmail} showContinueLink />
        <button className="verification-back-button" type="button" onClick={() => setVerificationEmail("")}>Use a different email</button>
      </div>
    );
  }

  return (
    <>
      <form className="auth-form" onSubmit={handleSubmit}>
        <label htmlFor="name">Your name</label>
        <input id="name" name="name" type="text" autoComplete="name" required minLength={2} maxLength={100} disabled={pending} />
        <label htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} disabled={pending} />
        <label htmlFor="password">Password <span className="field-hint">12 characters or more</span></label>
        <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={pending} />
        {status ? <p className={`form-message form-${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>{status.message}</p> : null}
        <button className="button button-dark auth-submit" type="submit" disabled={pending} aria-live="polite">
          {pending ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Creating account…</> : <>Create account<UiArrowRight size={16} aria-hidden="true" /></>}
        </button>
        <AuthPending pending={pending} message="Creating your account…" />
        <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
      </form>
      <OAuthSignInButtons providers={providers} redirectTo="/library" />
    </>
  );
}
