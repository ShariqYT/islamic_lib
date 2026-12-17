"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { showToast } from "@/app/ui/toast-viewport";
import type { OAuthProviderId } from "@/lib/auth/provider-types";

export function OAuthSignInButtons({ providers, redirectTo = "/library" }: {
  providers: OAuthProviderId[];
  redirectTo?: string;
}) {
  const [pendingProvider, setPendingProvider] = useState<OAuthProviderId | null>(null);
  if (!providers.length) return null;

  async function beginSignIn(provider: OAuthProviderId) {
    setPendingProvider(provider);
    try {
      await signIn(provider, { redirectTo });
    } catch {
      setPendingProvider(null);
      showToast("Social sign-in is temporarily unavailable. Please try again.", "error");
    }
  }

  return (
    <div className="oauth-signin">
      <div className="oauth-divider"><span>OR CONTINUE WITH</span></div>
      <div className="oauth-buttons">
        {providers.includes("google") ? (
          <button className="oauth-button" type="button" onClick={() => void beginSignIn("google")} disabled={pendingProvider !== null}>
            {pendingProvider === "google" ? <span className="oauth-spinner" aria-hidden="true" /> : <GoogleMark />}
            <span>{pendingProvider === "google" ? "Connecting…" : "Google"}</span>
          </button>
        ) : null}
        {providers.includes("github") ? (
          <button className="oauth-button" type="button" onClick={() => void beginSignIn("github")} disabled={pendingProvider !== null}>
            {pendingProvider === "github" ? <span className="oauth-spinner" aria-hidden="true" /> : <GitHubMark />}
            <span>{pendingProvider === "github" ? "Connecting…" : "GitHub"}</span>
          </button>
        ) : null}
      </div>
      <p className="oauth-security-note">Social accounts must have a verified email address.</p>
    </div>
  );
}

function GitHubMark() {
  return (
    <svg className="oauth-github-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 .5C5.73.5.5 5.74.5 12c0 5.09 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.53-1.32-1.28-1.67-1.28-1.67-1.04-.71.08-.7.08-.7 1.15.08 1.75 1.18 1.75 1.18 1.02 1.74 2.68 1.24 3.33.95.1-.74.4-1.24.73-1.53-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.47.11-3.06 0 0 .96-.31 3.14 1.18a10.91 10.91 0 0 1 5.72 0c2.18-1.49 3.14-1.18 3.14-1.18.62 1.59.23 2.77.11 3.06.73.81 1.18 1.84 1.18 3.1 0 4.42-2.7 5.4-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.74 18.27.5 12 .5Z" />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg className="oauth-google-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.9 6-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 2-6.8 2-5.2 0-9.7-3.5-11.3-8.2H5.8v5.2A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.7 27.8a12 12 0 0 1 0-7.6V15H5.8a20 20 0 0 0 0 18Z" />
      <path fill="#EA4335" d="M24 12c3 0 5.7 1.1 7.8 3.1l5.9-5.9A19.7 19.7 0 0 0 24 4 20 20 0 0 0 5.8 15l6.9 5.2C14.3 15.5 18.8 12 24 12Z" />
    </svg>
  );
}
