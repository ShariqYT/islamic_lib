"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";


import Link from "next/link";
import { AuthPending } from "@/app/ui/auth-pending";
import { LoaderCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { showToast } from "@/app/ui/toast-viewport";

type FormStatus = { kind: "error" | "success"; message: string } | null;

export function VerificationCodeForm({ initialEmail = "", showContinueLink = false }: { initialEmail?: string; showContinueLink?: boolean }) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<FormStatus>(null);
  const [pending, setPending] = useState(false);
  const [resendPending, setResendPending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        const message = result.error ?? "We couldn’t verify that code.";
        setStatus({ kind: "error", message });
        showToast(message, "error");
        return;
      }

      const message = result.message ?? "Email verified. You can now sign in.";
      setStatus({ kind: "success", message });
      setVerified(true);
      showToast(message, "success");
    } catch {
      const message = "We couldn’t reach the verification service. Please try again.";
      setStatus({ kind: "error", message });
      showToast(message, "error");
    } finally {
      setPending(false);
    }
  }

  async function resendCode() {
    setResendPending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/verification-code/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        const message = result.error ?? "We couldn’t send another code yet.";
        setStatus({ kind: "error", message });
        showToast(message, "error");
        return;
      }

      const message = result.message ?? "If this address needs verification, a fresh code is on its way.";
      setStatus({ kind: "success", message });
      setCode("");
      setResendCooldown(30);
      showToast("If the address needs verification, a fresh code is on its way.", "success");
    } catch {
      const message = "We couldn’t reach the email service. Please try again.";
      setStatus({ kind: "error", message });
      showToast(message, "error");
    } finally {
      setResendPending(false);
    }
  }

  if (verified) {
    return (
      <div className="verification-code-result">
        <p className="form-message form-success" role="status">{status?.message}</p>
        <Link className="button button-dark auth-submit" href="/login">Go to sign in <UiArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    );
  }

  return (
    <div className="verification-code-flow">
      <p className="verification-code-intro">Enter the 8-digit code sent to your email. It expires in 10 minutes.</p>
      <form className="auth-form verification-code-form" onSubmit={submit}>
        <label htmlFor="verification-email">Email address</label>
        <input
          id="verification-email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label htmlFor="verification-code">Verification code</label>
        <input
          className="verification-code-input"
          id="verification-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{8}"
          minLength={8}
          maxLength={8}
          required
          autoFocus={Boolean(initialEmail)}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
          aria-describedby="verification-code-hint"
        />
        <span className="verification-code-hint" id="verification-code-hint">You can paste the code from your email.</span>
        {status ? <p className={`form-message form-${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>{status.message}</p> : null}
        <button className="button button-dark auth-submit" type="submit" disabled={pending || resendPending || code.length !== 8}>
          {pending ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Verifying…</> : <>Verify email<UiArrowRight size={16} aria-hidden="true" /></>}
        </button>
      </form>
      <AuthPending pending={pending || resendPending} message={resendPending ? "Sending another verification code…" : "Verifying your email…"} />
      <div className="verification-code-actions">
        <button className="verification-resend-button" type="button" onClick={resendCode} disabled={resendPending || pending || resendCooldown > 0 || !email}>
          {resendPending ? "Sending…" : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
        </button>
        {showContinueLink ? <Link href={`/verify-email?email=${encodeURIComponent(email)}`}>Continue later</Link> : null}
      </div>
      <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
    </div>
  );
}
