"use client";

import { useEffect, useState, type RefObject } from "react";
import { useOriginDialog } from "@/app/ui/use-origin-dialog";
import { FeedbackButton } from "@/app/ui/feedback-dialog";
import { useI18n } from "@/app/ui/i18n";
import * as Dialog from "@radix-ui/react-dialog";
import { BookOpenText, ChevronLeft, ChevronRight, ExternalLink, LoaderCircle, X } from "lucide-react";
import { SelectField } from "@/app/ui/select";
import { tafsirEditions, tafsirParagraphs, tafsirUrls, type TafsirEdition } from "@/lib/quran/tafsir";

const cache = new Map<string, Promise<string>>();

/** Fetches one verse's commentary, trying each mirror in turn. */
function loadTafsir(slug: string, surah: number, verse: number) {
  const key = `${slug}/${surah}/${verse}`;
  let request = cache.get(key);
  if (!request) {
    request = (async () => {
      let lastError: unknown = null;
      for (const url of tafsirUrls(slug, surah, verse)) {
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Commentary request failed (${response.status}).`);
          const body = await response.json() as { text?: string };
          return typeof body.text === "string" ? body.text : "";
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError instanceof Error ? lastError : new Error("The commentary could not be loaded.");
    })();
    request.catch(() => cache.delete(key));
    cache.set(key, request);
  }
  return request;
}

const groups = Object.entries(tafsirEditions.reduce<Record<string, TafsirEdition[]>>((all, edition) => {
  (all[edition.language] ??= []).push(edition);
  return all;
}, {})).map(([language, editions]) => ({ label: language, options: editions.map((edition) => ({ value: edition.slug, label: `${edition.name}${edition.concise ? " · concise" : ""}`, description: edition.author })) }));

/** Side panel with the commentary for one verse, with a choice of tafsir and verse-by-verse stepping. */
export function TafsirDrawer({ open, onOpenChange, surah, verse, onVerse, edition, onEdition, origin }: {
  origin?: RefObject<HTMLElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surah: { id: number; transliteration: string; totalVerses: number };
  verse: number;
  onVerse: (verse: number) => void;
  edition: TafsirEdition;
  onEdition: (slug: string) => void;
}) {
  const motion = useOriginDialog(() => onOpenChange(false), origin);
  const { t } = useI18n();
  const key = `${edition.slug}/${surah.id}/${verse}`;
  const [result, setResult] = useState<{ key: string; text?: string; error?: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    loadTafsir(edition.slug, surah.id, verse)
      .then((text) => { if (!cancelled) setResult({ key, text }); })
      .catch((error: unknown) => { if (!cancelled) setResult({ key, error: error instanceof Error ? error.message : "The commentary could not be loaded." }); });
    return () => { cancelled = true; };
  }, [edition.slug, key, open, surah.id, verse]);

  const current = result?.key === key ? result : null;
  const paragraphs = current?.text ? tafsirParagraphs(current.text) : [];

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) motion.close(); else onOpenChange(true); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay tafsir-overlay" />
        <Dialog.Content ref={motion.mount} className="tafsir-drawer origin-dialog" aria-describedby={undefined}>
          <header className="tafsir-head">
            <span className="tafsir-icon" aria-hidden="true"><BookOpenText size={18} /></span>
            <div>
              <p className="quran-kicker">{t.quran.tafsir}</p>
              <Dialog.Title className="tafsir-title">{surah.transliteration} {surah.id}:{verse}</Dialog.Title>
            </div>
            <Dialog.Close asChild><button className="ui-icon-btn" type="button" aria-label="Close commentary"><X size={16} aria-hidden="true" /></button></Dialog.Close>
          </header>
          <div className="tafsir-controls">
            <SelectField id="tafsir-edition" aria-label="Commentary" size="sm" value={edition.slug} onValueChange={onEdition} groups={groups} />
            <div className="tafsir-steps">
              <button className="ui-icon-btn" type="button" disabled={verse <= 1} onClick={() => onVerse(verse - 1)} aria-label="Previous verse"><ChevronLeft size={16} aria-hidden="true" /></button>
              <button className="ui-icon-btn" type="button" disabled={verse >= surah.totalVerses} onClick={() => onVerse(verse + 1)} aria-label="Next verse"><ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          </div>
          <div className="tafsir-body" lang={edition.language === "Arabic" ? "ar" : edition.language === "Urdu" ? "ur" : undefined} dir={edition.direction} data-script={edition.direction === "rtl" ? "rtl" : undefined}>
            {!current ? <p className="tafsir-loading"><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Loading the commentary…</p>
              : current.error ? <div className="ui-alert" data-tone="danger" role="alert"><div><strong>Couldn&apos;t load this commentary</strong><p>{current.error} Check your connection and try again.</p></div></div>
                : paragraphs.length ? paragraphs.map((paragraph, index) => <p key={index} dir="auto">{paragraph}</p>)
                  : <p className="tafsir-empty">This commentary has no separate note for this verse — it is explained together with the verses around it.</p>}
          </div>
          <footer className="tafsir-foot">
            <span>{edition.name} · {edition.author}</span>
            <FeedbackButton variant="link" defaultKind="TAFSIR" target={{ type: "tafsir", ref: `${edition.slug}:${surah.id}:${verse}`, label: `${edition.name} — ${surah.transliteration} ${surah.id}:${verse}` }} />
            <a href="https://github.com/spa5k/tafsir_api" target="_blank" rel="noreferrer">Tafsir API <ExternalLink size={12} aria-hidden="true" /></a>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
