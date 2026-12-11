"use client";

import { useState } from "react";

type Outcome = { accepted: boolean; error?: string };

/** Temporary diagnostic: these messages bypass and do not modify the outbox. */
export function BulkEmailTest() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function sendTests() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/notifications/test-bulk-email", { method: "POST" });
      const result: { submission?: Outcome; approval?: Outcome; error?: string } = await response.json();
      if (!response.ok || !result.submission || !result.approval) throw new Error(result.error ?? "Could not send test emails.");
      const describe = (name: string, outcome: Outcome) => `${name}: ${outcome.accepted ? "accepted by mail server" : `failed (${outcome.error ?? "DELIVERY_FAILED"})`}`;
      setMessage(`${describe("Submission", result.submission)}. ${describe("Approval", result.approval)}. Check your inbox and spam folder; mail-server acceptance does not guarantee delivery.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send test emails.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="ui-card admin-panel">
    <h2>Temporary bulk email test</h2>
    <p>Send sample submission and approval summaries to your signed-in account’s verified email address. This sends real emails but does not process or change queued messages.</p>
    <button className="ui-btn ui-btn-secondary" type="button" disabled={busy} onClick={() => void sendTests()}>{busy ? "Sending test emails…" : "Send bulk email tests"}</button>
    {message ? <p role="status" aria-live="polite">{message}</p> : null}
  </section>;
}
