"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";


import Link from "next/link";
import { AuthPending } from "@/app/ui/auth-pending";
import { PasswordInput } from "@/app/ui/password-input";
import { useState } from "react";
import { ArrowLeft, LoaderCircle } from "lucide-react";

export function ResetForm({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const [complete, setComplete] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: formData.get("password") }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        setMessage(result.error ?? "The reset link is invalid or expired.");
      } else {
        setComplete(true);
        setMessage(result.message ?? "Password updated. Sign in with your new password.");
      }
    } catch {
      setMessage("We couldn’t reach the account service. Please try again.");
    } finally {
      setPending(false);
    }
  }

  if (!token) {
    return (
      <div className="auth-form">
        <p className="form-message form-error" role="alert">This reset link is invalid or expired. Reset links work once and expire after a short time.</p>
        <Link className="button button-dark auth-submit" href="/forgot-password">Request a new link <UiArrowRight size={16} aria-hidden="true" /></Link>
        <div className="auth-single-footer"><Link href="/login"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link></div>
      </div>
    );
  }

  return (
    <form className="auth-form" action={submit}>
      <label htmlFor="password">New password <span className="field-hint">12 characters or more</span></label>
      <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={complete} />
      {message ? <p className={`form-message form-${complete ? "success" : "error"}`} role={complete ? "status" : "alert"}>{message}</p> : null}
      {complete ? (
        <Link className="button button-dark auth-submit" href="/login">Go to sign in <UiArrowRight size={16} aria-hidden="true" /></Link>
      ) : (
        <button className="button button-dark auth-submit" type="submit" disabled={pending}>
          {pending ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Updating password…</> : <>Set new password<UiArrowRight size={16} aria-hidden="true" /></>}
        </button>
      )}
      <AuthPending pending={pending} message="Updating your password securely…" />
      {complete ? null : <div className="auth-single-footer"><Link href="/login"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link></div>}
    </form>
  );
}
