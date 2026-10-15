"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { Sentry.captureException(error); }, [error]);
  return (
    <html lang="en">
      <head><title>Something went wrong · NasheedLibrary</title></head>
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f1efe7", color: "#17251c", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 520, padding: 32, textAlign: "center" }}>
          <p style={{ fontSize: 12, letterSpacing: ".14em", textTransform: "uppercase" }}>NasheedLibrary</p>
          <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400 }}>We could not load this page.</h1>
          <p>Please try again. If the problem continues, return to the home page and try later.</p>
          {error.digest && <p style={{ fontSize: 12, color: "#62685f" }}>Reference: {error.digest}</p>}
          <button type="button" onClick={retry} style={{ marginTop: 16, padding: "12px 18px", border: 0, background: "#193b2a", color: "white", cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
