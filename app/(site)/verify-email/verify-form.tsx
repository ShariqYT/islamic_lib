"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";


import { useState } from "react";
import Link from "next/link";

export function VerifyEmailForm({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [verified, setVerified] = useState(false);

  async function verify() {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        setMessage(result.error ?? "Email verification is temporarily unavailable.");
      } else {
        setMessage(result.message ?? "Your email address is verified.");
        setVerified(true);
      }
    } catch {
      setMessage("We couldn’t reach the verification service. Please try again.");
    } finally {
      setPending(false);
    }
  }

  if (!token) return <p className="form-message form-error" role="alert">This verification link is invalid or expired.</p>;

  return (
    <div className="auth-form">
      <p>Confirm this email address to activate your IslamicLib account.</p>
      {message ? <p className={`form-message form-${verified ? "success" : "error"}`} role={verified ? "status" : "alert"}>{message}</p> : null}
      {verified ? (
        <Link className="button button-dark auth-submit" href="/login">Go to sign in <UiArrowRight size={16} aria-hidden="true" /></Link>
      ) : (
        <button className="button button-dark auth-submit" type="button" onClick={verify} disabled={pending}>
          {pending ? "Verifying…" : "Verify email"}<UiArrowRight size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
