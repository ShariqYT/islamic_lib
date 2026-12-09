"use client";
import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";

import { useEffect, useRef, useState } from "react";
import { SelectField } from "./select";
import { translationLanguages, validTranslations, type TranslationLanguage } from "@/lib/translation/shared";

const CACHE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function cacheKey(slug: string, target: TranslationLanguage) {
  return `islamiclib:google-translation:v1:lyrics:${slug}:${target}`;
}

function readCache(key: string, revision: string, source: string[]) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as { revision?: unknown; savedAt?: unknown; lines?: unknown };
    if (value.revision !== revision || typeof value.savedAt !== "number" || Date.now() - value.savedAt > CACHE_TTL_MS || !validTranslations(source, value.lines)) return null;
    return value.lines;
  } catch {
    return null;
  }
}

function saveCache(key: string, revision: string, lines: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify({ revision, savedAt: Date.now(), lines }));
  } catch {
    // Translation remains usable if browser storage is disabled or full.
  }
}

/** Explicit opt-in: only the server's published lyrics are sent to Google. */
export function GoogleTranslationControl({ slug, source, onResult, onReset }: {
  slug: string; source: string[];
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
      const key = cacheKey(slug, target);
      const cached = readCache(key, revision, source);
      if (cached) {
        if (operation.signal.aborted) return;
        onResult(cached, target);
        setMessage("Cached Google translation · unreviewed. Saved on this device; check important meanings against the original.");
        return;
      }

      const lines: string[] = []; let total = 1;
      for (let batch = 0; batch < total; batch++) {
        setMessage(`Translating ${batch + 1} of ${total}…`);
        const response = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, signal: operation.signal, body: JSON.stringify({ scope: "lyrics", slug, target, batch, revision }) });
        const result = await response.json();
        if (!response.ok) throw new Error(response.status === 401 ? "Sign in to request a Google translation." : result.error || "Translation could not load.");
        if (result.revision !== revision || !Number.isInteger(result.totalBatches) || result.totalBatches < 1 || result.totalBatches > 100 || !Array.isArray(result.lines) || result.lines.some((line: unknown) => typeof line !== "string")) throw new Error("Invalid translation response.");
        total = result.totalBatches; lines.push(...result.lines);
      }
      if (!validTranslations(source, lines)) throw new Error("The translation does not match the original lines. Please retry.");
      if (operation.signal.aborted) return;
      saveCache(key, revision, lines);
      onResult(lines, target);
      setMessage("Google translation · unreviewed. Saved on this device for reuse; check important meanings against the original.");
    } catch (error) {
      if (!operation.signal.aborted) setMessage(error instanceof Error ? error.message : "Translation unavailable.");
    } finally { if (!operation.signal.aborted) setBusy(false); }
  }
  return <Disclosure className="google-translation-control" lang="en" dir="ltr"><DisclosureTrigger>More languages · Google lyrics</DisclosureTrigger><DisclosureContent forceMount>
    <p>Sends published lyric text to Google for translation into your selected language. Original lyrics and audio stay unchanged; translated lines follow existing timings, not word-level timestamps. Successful results are cached only on this device for up to 90 days. Sign-in required. Google Cloud Translation is quota-limited; output is machine-generated and unreviewed.</p>
    <SelectField aria-label="Lyrics translation language" value={target} onValueChange={(value) => { controller.current?.abort(); setBusy(false); setMessage(""); setTarget(value as TranslationLanguage); onReset(); }} options={translationLanguages.map((language) => ({ value: language.id, label: language.name }))} />
    <div className="google-translation-actions"><button type="button" className="ui-btn ui-btn-sm" disabled={busy || !source.length} onClick={() => void generate()}>{busy ? "Translating…" : "Translate with Google"}</button><button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={reset}>{busy ? "Cancel" : "Show original"}</button></div>
    {message && <p role="status">{message}</p>}
  </DisclosureContent></Disclosure>;
}
