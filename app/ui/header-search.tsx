"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { ArrowRight, Search, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { useI18n } from "@/app/ui/i18n";
import { morphSurface } from "@/app/ui/morph-surface";
import type { PlayerTrack } from "@/lib/player/types";

type SearchState = { query: string; items: PlayerTrack[]; total: number; error: boolean };

/** Quick public catalog search; advanced filters remain on the search page. */
export function HeaderSearch() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const mountDialog = useCallback((node: HTMLDivElement | null) => {
    dialogRef.current = node;
    if (node) morphSurface("search", triggerRef.current, node);
  }, []);

  function closeSearch() {
    morphSurface("search", triggerRef.current, dialogRef.current, true);
    setOpen(false);
  }
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchState | null>(null);
  const term = query.trim();

  useEffect(() => {
    if (!open || !term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: term, limit: "6" });
        const response = await fetch(`/api/catalog/tracks?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Search unavailable");
        const data: { items: PlayerTrack[]; total: number } = await response.json();
        if (!controller.signal.aborted) setResult({ query: term, items: data.items, total: data.total, error: false });
      } catch {
        if (!controller.signal.aborted) setResult({ query: term, items: [], total: 0, error: true });
      }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, term]);

  const current = result?.query === term ? result : null;
  const searching = Boolean(term && !current);
  const fullSearchHref = term ? `/search?q=${encodeURIComponent(term)}` : "/search";

  return <Dialog.Root open={open} onOpenChange={(next) => { if (next) setOpen(true); else closeSearch(); }}>
    <Dialog.Trigger asChild><button ref={triggerRef} type="button" className="header-search" aria-label={t.header.searchLibrary}><Search size={17} aria-hidden="true" /><span>{t.nav.search}</span></button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="ui-dialog-overlay quick-search-overlay" />
      <Dialog.Content ref={mountDialog} className="ui-dialog quick-search-dialog" onOpenAutoFocus={(event) => { event.preventDefault(); inputRef.current?.focus(); }}>
        <header className="quick-search-heading">
          <span className="quick-search-heading-icon" aria-hidden="true"><Search size={19} /></span>
          <div><Dialog.Title className="ui-dialog-title">{t.nav.search}</Dialog.Title><Dialog.Description className="ui-dialog-description">{t.search.fieldLabel}</Dialog.Description></div>
          <Dialog.Close asChild><button type="button" className="quick-search-close" aria-label={t.common.close}><X size={18} aria-hidden="true" /></button></Dialog.Close>
        </header>
        <form action="/search" method="get" role="search" className="quick-search-form">
          <Search size={19} aria-hidden="true" />
          <label className="visually-hidden" htmlFor="quick-search-input">{t.search.fieldLabel}</label>
          <input ref={inputRef} id="quick-search-input" name="q" type="search" maxLength={120} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search.placeholder} autoComplete="off" />
        </form>
        <div className="quick-search-results" aria-live="polite" aria-busy={searching}>
          {!term ? <p className="quick-search-message">{t.search.fieldLabel}</p>
            : searching ? <p className="quick-search-message">{t.search.finding}…</p>
              : current?.error ? <p className="quick-search-message" role="status">{t.search.unavailable}</p>
                : current?.items.length ? <>
                  <div className="quick-search-results-label"><span>{t.search.resultsLabel}</span><span>{current.total}</span></div>
                  <ul>{current.items.map((track) => <li key={track.id}>
                    <Link prefetch={false} href={`/tracks/${encodeURIComponent(track.slug)}`} className="quick-search-result" onClick={closeSearch}>
                      <CatalogArtwork className="quick-search-art" src={track.artworkUrl} title={track.title} />
                      <span className="quick-search-result-copy"><strong dir="auto">{track.title}</strong><small dir="auto">{track.primaryArtist.name}</small></span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </li>)}</ul>
                </> : <p className="quick-search-message">{t.search.noMatches} <span>{t.search.noMatchesHint}</span></p>}
        </div>
        <div className="quick-search-footer">
          <Dialog.Close asChild><Link prefetch={false} className="quick-search-advanced" href={fullSearchHref}><SlidersHorizontal size={16} aria-hidden="true" /><span>{t.search.advancedSearch}</span><ArrowRight size={16} aria-hidden="true" /></Link></Dialog.Close>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
