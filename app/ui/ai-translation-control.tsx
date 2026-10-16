"use client";
import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";

import { useEffect, useRef, useState } from "react";
import { SelectField } from "./select";
import { translationLanguages, validTranslations, type TranslationLanguage } from "@/lib/translation/shared";

/** Explicit opt-in: only the server's published text is sent to xAI; no DOM scraping. */
export function AiTranslationControl({ scope, slug, source, onResult, onReset }: {
  scope: "lyrics" | "interface"; slug?: string; source: string[];
  onResult: (lines: string[], target: TranslationLanguage) => void; onReset: () => void;
}) {
  const [target, setTarget] = useState<TranslationLanguage>("hi");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function reset() { controller.current?.abort(); setBusy(false); setMessage(""); onReset(); }
  async function generate() {
    controller.current?.abort();
    const operation = new AbortController(); controller.current = operation;
    setBusy(true); setMessage("Preparing translation…");
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(source)));
      const revision = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const lines: string[] = []; let total = 1;
      for (let batch = 0; batch < total; batch++) {
        setMessage(`Translating ${batch + 1} of ${total}…`);
        const response = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, signal: operation.signal, body: JSON.stringify({ scope, slug, target, batch, revision }) });
        const result = await response.json();
        if (!response.ok) throw new Error(response.status === 401 ? "Sign in to request AI translation." : result.error || "Translation could not load.");
        if (result.revision !== revision || !Number.isInteger(result.totalBatches) || result.totalBatches < 1 || result.totalBatches > 100 || !Array.isArray(result.lines) || result.lines.some((line: unknown) => typeof line !== "string")) throw new Error("Invalid translation response.");
        total = result.totalBatches; lines.push(...result.lines);
      }
      if (!validTranslations(source, lines)) throw new Error("The translation does not match the original lines. Please retry.");
      if (operation.signal.aborted) return;
      onResult(lines, target); setMessage("AI-generated · unreviewed. Check important meanings against the original.");
    } catch (error) {
      if (!operation.signal.aborted) setMessage(error instanceof Error ? error.message : "Translation unavailable.");
    } finally { if (!operation.signal.aborted) setBusy(false); }
  }
  return <Disclosure className="ai-translation-control" lang="en" dir="ltr"><DisclosureTrigger>More languages · AI {scope === "lyrics" ? "translation / Roman script" : "interface preview"}</DisclosureTrigger><DisclosureContent forceMount>
    <p>{scope === "interface" ? "Translates client interface labels for this visit, not server-rendered pages or religious source text." : "Translates the published lyrics, keeping the original and line timings."} Generation sends that text to xAI (Grok). Sign-in required. AI output is unreviewed and may contain errors.</p>
    <SelectField aria-label={`AI ${scope} language`} value={target} onValueChange={(value) => { controller.current?.abort(); setBusy(false); setMessage(""); setTarget(value as TranslationLanguage); }} options={translationLanguages.map((language) => ({ value: language.id, label: language.name }))} />
    <div className="ai-translation-actions"><button type="button" className="ui-btn ui-btn-sm" disabled={busy || !source.length} onClick={() => void generate()}>{busy ? "Generating…" : "Generate with Grok"}</button><button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={reset}>{busy ? "Cancel" : "Show original"}</button></div>
    {message && <p role="status">{message}</p>}
  </DisclosureContent></Disclosure>;
}
