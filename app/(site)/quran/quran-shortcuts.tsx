"use client";

import Link from "next/link";
import { ArrowRight, Bookmark, BookOpen, Trash2, X } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { useQuranBookmarks, useQuranLastRead } from "@/app/(site)/quran/quran-storage";

type SurahName = { id: number; transliteration: string; translation: string };

/** "Continue reading" and saved verses, both stored on this device. */
export function QuranShortcuts({ surahs }: { surahs: SurahName[] }) {
  const hydrated = useHydrated();
  const lastRead = useQuranLastRead();
  const { bookmarks, toggle, clear } = useQuranBookmarks();
  if (!hydrated || (!lastRead && !bookmarks.length)) return null;
  const nameOf = (id: number) => surahs.find((surah) => surah.id === id);

  async function clearAll() {
    const confirmed = await confirmAction({
      title: "Remove every bookmark?",
      description: "Your saved verses are stored on this device only, so this can't be undone.",
      confirmLabel: "Remove bookmarks",
      tone: "danger",
    });
    if (confirmed) clear();
  }

  return (
    <section className="quran-shortcuts" aria-label="Your reading">
      {lastRead ? (
        <Link className="quran-continue" href={`/quran/${lastRead.surah}#v-${lastRead.verse}`}>
          <span className="quran-continue-icon" aria-hidden="true"><BookOpen size={20} /></span>
          <span>
            <small>Continue reading</small>
            <strong>{nameOf(lastRead.surah)?.transliteration ?? `Surah ${lastRead.surah}`} · verse {lastRead.verse}</strong>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      ) : null}
      {bookmarks.length ? (
        <div className="quran-bookmarks">
          <div className="quran-bookmarks-head">
            <h2><Bookmark size={15} aria-hidden="true" /> Bookmarked verses <span className="ui-tab-count">{bookmarks.length}</span></h2>
            <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={() => void clearAll()}><Trash2 size={14} aria-hidden="true" /> Clear</button>
          </div>
          <ul>
            {bookmarks.slice(0, 12).map((bookmark) => (
              <li key={`${bookmark.surah}:${bookmark.verse}`}>
                <Link href={`/quran/${bookmark.surah}#v-${bookmark.verse}`}>
                  <strong>{bookmark.surah}:{bookmark.verse}</strong>
                  <span>{nameOf(bookmark.surah)?.transliteration}</span>
                </Link>
                <button type="button" onClick={() => toggle(bookmark.surah, bookmark.verse)} aria-label={`Remove bookmark ${bookmark.surah}:${bookmark.verse}`} title="Remove bookmark"><X size={16} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          {bookmarks.length > 12 ? <p className="quran-bookmarks-more">and {bookmarks.length - 12} more in the surahs you saved them from.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
