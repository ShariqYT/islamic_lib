"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { Sentry.captureException(error); }, [error]);
  return (
    <html lang="en">
      <head><title>Something went wrong · NasheedLibrary</title></head>
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f5f7fc", color: "#23283d", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 520, padding: 32, textAlign: "center" }}>
          <p style={{ fontSize: 12, letterSpacing: ".14em", textTransform: "uppercase" }}>NasheedLibrary</p>
          <h1 style={{ fontFamily: "system-ui, sans-serif", fontWeight: 700 }}>We could not load this page.</h1>
          <p>Please try again. If the problem continues, return to the home page and try later.</p>
          {error.digest && <p style={{ fontSize: 12, color: "#626579" }}>Reference: {error.digest}</p>}
          <button type="button" onClick={retry} style={{ marginTop: 16, padding: "12px 18px", border: 0, borderRadius: 14, background: "#5360a8", color: "white", cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
