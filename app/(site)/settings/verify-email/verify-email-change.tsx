"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";


import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function VerifyEmailChange() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const started = useRef(false);
  const [message, setMessage] = useState("Verifying your new email address…");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (!token) return;
    if (started.current) return;
    started.current = true;
    void fetch("/api/account/email-change/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).then(async (response) => {
      const result: { message?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "This verification link is invalid or expired.");
      setMessage(result.message ?? "Email address changed. Sign in with the new address.");
      setComplete(true);
    }).catch((verifyError: unknown) => {
      setMessage("");
      setError(verifyError instanceof Error ? verifyError.message : "Could not verify the new email address.");
    });
  }, [token]);

  return (
    <div className="email-verify-result" aria-live="polite">
      {!token ? <p className="form-message form-error" role="alert">This verification link is invalid or expired.</p> : message && <p>{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {complete && <Link className="button button-dark" href="/login">Continue to sign in <UiArrowRight size={16} aria-hidden="true" /></Link>}
      {error && <Link className="text-link dark-link" href="/settings">Return to account settings</Link>}
    </div>
  );
}
