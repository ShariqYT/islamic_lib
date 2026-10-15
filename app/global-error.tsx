"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { BrandMark } from "@/app/ui/brand-logo";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <style>{`
          :root {
            --ge-bg: radial-gradient(circle at 18% 12%, rgba(190, 235, 215, 0.34), transparent 36%), radial-gradient(circle at 82% 8%, rgba(83, 96, 168, 0.16), transparent 36%), #f5f7fc;
            --ge-card: rgba(255, 255, 255, 0.88);
            --ge-border: rgba(35, 40, 61, 0.12);
            --ge-ink: #23283d;
            --ge-muted: #5a627f;
            --ge-accent: #5360a8;
            --ge-mint: #beebd7;
            --ge-shadow: 0 28px 68px rgba(30, 36, 58, 0.12);
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --ge-bg: radial-gradient(circle at 18% 12%, rgba(190, 235, 215, 0.11), transparent 36%), radial-gradient(circle at 82% 8%, rgba(83, 96, 168, 0.24), transparent 36%), #131624;
              --ge-card: rgba(26, 30, 48, 0.88);
              --ge-border: rgba(245, 247, 252, 0.14);
              --ge-ink: #f5f7fc;
              --ge-muted: #a6aec8;
              --ge-accent: #7886d7;
              --ge-mint: #beebd7;
              --ge-shadow: 0 28px 68px rgba(0, 0, 0, 0.45);
            }
          }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 1.5rem;
            background: var(--ge-bg);
            color: var(--ge-ink);
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          }
          .ge-card {
            width: min(580px, 100%);
            padding: clamp(1.75rem, 4vw, 2.75rem);
            border-radius: 28px;
            background: var(--ge-card);
            border: 1px solid var(--ge-border);
            box-shadow: var(--ge-shadow);
            backdrop-filter: blur(18px);
          }
          .ge-brand {
            display: inline-flex;
            align-items: center;
            gap: 0.75rem;
            margin-bottom: 1.25rem;
            font-weight: 700;
            letter-spacing: -0.02em;
          }
          .ge-eyebrow {
            margin: 0 0 0.5rem;
            font-size: 0.75rem;
            font-weight: 700;
            letter-spacing: 0.14em;
            text-transform: uppercase;
            color: var(--ge-accent);
          }
          .ge-title {
            margin: 0 0 0.75rem;
            font-size: clamp(1.85rem, 4vw, 2.5rem);
            line-height: 1.08;
            letter-spacing: -0.03em;
          }
          .ge-body {
            margin: 0 0 1.5rem;
            color: var(--ge-muted);
            line-height: 1.65;
          }
          .ge-digest {
            display: inline-block;
            margin: 0 0 1.35rem;
            padding: 0.35rem 0.7rem;
            border-radius: 999px;
            border: 1px solid var(--ge-border);
            font-size: 0.75rem;
            color: var(--ge-muted);
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          }
          .ge-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 0.75rem;
          }
          .ge-btn-primary, .ge-btn-secondary {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 44px;
            padding: 0.75rem 1.25rem;
            border-radius: 999px;
            font-weight: 700;
            font-size: 0.92rem;
            text-decoration: none;
            cursor: pointer;
          }
          .ge-btn-primary {
            border: 0;
            background: #5360a8;
            color: #f5f7fc;
          }
          .ge-btn-secondary {
            border: 1px solid var(--ge-border);
            background: transparent;
            color: var(--ge-ink);
          }
        `}</style>
      </head>
      <body>
        <main className="ge-card" role="alert">
          <div className="ge-brand">
            <BrandMark size={38} />
            <span>NasheedLibrary</span>
          </div>
          <p className="ge-eyebrow">APPLICATION ERROR</p>
          <h1 className="ge-title">A brief pause in the library.</h1>
          <p className="ge-body">Something unexpected interrupted this page. Your account and saved items remain intact — try reloading or return to the home screen.</p>
          {error.digest && <div className="ge-digest">Reference: {error.digest}</div>}
          <div className="ge-actions">
            <button type="button" onClick={() => reset()} className="ge-btn-primary">Try again</button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Global error replaces the root layout when the router cannot recover */}
            <a href="/" className="ge-btn-secondary">Return home</a>
          </div>
        </main>
      </body>
    </html>
  );
}
