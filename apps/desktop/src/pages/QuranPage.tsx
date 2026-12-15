import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Link2,
  Pause,
  Play,
  Search,
  HandHeart,
  Trash2,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { Select } from "../components/ui/select";
import { HintTooltip } from "../components/ui/tooltip";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Slider } from "../components/ui/slider";
import { absoluteUrl, notify } from "../services/api";
import { juzOfVerse, pageOfVerse, surahVerseCounts } from "../data/quranMeta";
import { quranReadingPosition, readingLineIndex } from "../lib/quranReadingProgress";
import { useNearViewport } from "../lib/useNearViewport";
import { extendVerseRange, initialVerseRange, rangeForAudioVerse } from "../lib/quranBatches";
import { GooeyModal } from "../components/ui/gooey-modal";
import {
  BASMALAH,
  completeKhatamRange,
  duaOfTheDay,
  getSurah,
  getSurahIndex,
  getTafsir,
  getVerse,
  globalVerseNumber,
  isTranslationCode,
  khatamDayOptions,
  khatamStatus,
  localDateKey,
  parseVerseRange,
  quranReciter,
  quranReciters,
  quranTranslationLanguages,
  recitationUrl,
  showsBasmalahHeader,
  tafsirEditions,
  tafsirFor,
  tafsirParagraphs,
  toggleKhatamDay,
  translationDirection,
  verseOfTheDayReference,
  type QuranTranslationCode,
  type Surah,
  type SurahSummary,
} from "../services/quran";

export function QuranPage() {
  const storedTranslation = usePlayer((s) => s.quranTranslation);
  const translationCode: QuranTranslationCode = isTranslationCode(storedTranslation) ? storedTranslation : "en";
  const setTranslation = usePlayer((s) => s.setQuranTranslation);
  const [openSurah, setOpenSurah] = useState<number | null>(null);
  const [pendingVerse, setPendingVerse] = useState<number | null>(null);
  const openRequest = usePlayer((s) => s.quranOpenRequest);
  const beginReading = (surah: number, verse = 1) => {
    const state = usePlayer.getState();
    const plan = state.khatamPlan;
    const previous = state.khatamReadingSession;
    const startId = globalVerseNumber(surah, verse);
    // Resume only the actual saved position, never a random jump into the middle of a portion.
    const isResume = plan && previous && previous.planCreatedAt === plan.createdAt && previous.surah === surah && state.quranLastRead === `${surah}:${verse}` && startId >= previous.startId;
    state.setKhatamReadingSession(plan ? (isResume ? previous : { startId, surah, planCreatedAt: plan.createdAt }) : null);
  };
  useEffect(() => {
    if (!openRequest || usePlayer.getState().quranOpenRequest !== openRequest) return;
    const { surah, verse } = openRequest;
    usePlayer.getState().clearQuranOpenRequest();
    if (!Number.isInteger(surah) || surah < 1 || surah > surahVerseCounts.length || !Number.isInteger(verse) || verse < 1 || verse > surahVerseCounts[surah - 1]!) return;
    beginReading(surah, verse);
    setPendingVerse(verse);
    setOpenSurah(surah);
  }, [openRequest]);
  const completeThroughSurah = (surah: number) => {
    const state = usePlayer.getState();
    const session = state.khatamReadingSession;
    const plan = state.khatamPlan;
    if (!session || !plan || session.planCreatedAt !== plan.createdAt || session.surah !== surah) return;
    const updated = completeKhatamRange(plan, session.startId, globalVerseNumber(surah + 1, 1) - 1);
    if (updated !== plan) {
      state.setKhatamPlan(updated);
      const count = updated.done.length - plan.done.length;
      notify(`Khatam: ${count} ${count === 1 ? "day" : "days"} marked complete`);
    }
  };

  if (openSurah !== null) {
    return (
      <QuranReader
        key={openSurah}
        surahId={openSurah}
        translation={translationCode}
        initialVerse={pendingVerse}
        onBack={() => { setOpenSurah(null); setPendingVerse(null); }}
        onOpenSurah={(id) => {
          if (id === openSurah + 1) {
            completeThroughSurah(openSurah);
            const session = usePlayer.getState().khatamReadingSession;
            if (session && session.surah === openSurah) usePlayer.getState().setKhatamReadingSession({ ...session, surah: id });
          } else beginReading(id);
          setPendingVerse(null); setOpenSurah(id);
        }}
        onFinish={() => { completeThroughSurah(openSurah); usePlayer.getState().setKhatamReadingSession(null); setOpenSurah(null); setPendingVerse(null); }}
      />
    );
  }

  return (
    <QuranIndex
      translation={translationCode}
      onTranslation={(code) => setTranslation(code)}
      onOpenSurah={(id, verse) => { beginReading(id, verse ?? 1); setPendingVerse(verse ?? null); setOpenSurah(id); }}
    />
  );
}

function QuranIndex({
  translation,
  onTranslation,
  onOpenSurah,
}: {
  translation: QuranTranslationCode;
  onTranslation: (code: QuranTranslationCode) => void;
  onOpenSurah: (surah: number, verse?: number) => void;
}) {
  const bookmarks = usePlayer((s) => s.quranBookmarks);
  const lastRead = usePlayer((s) => s.quranLastRead);
  const khatamPlan = usePlayer((s) => s.khatamPlan);
  const setKhatamPlan = usePlayer((s) => s.setKhatamPlan);
  const [index, setIndex] = useState<SurahSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [dailyVerse, setDailyVerse] = useState<{ arabic: string; translation: string; reference: string; surah: number; verse: number } | null>(null);
  const [dailyDua, setDailyDua] = useState<{ theme: string; reference: string; arabic: string; translation: string; surah: number; verse: number } | null>(null);
  const [planDays, setPlanDays] = useState(30);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [surahLimit, setSurahLimit] = useState(24);
  const surahMoreRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const result = await getSurahIndex(translation);
        if (!cancelled) setIndex(result);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Surah list could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [translation]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const today = localDateKey(new Date());
        const verseRef = verseOfTheDayReference(today);
        const [vs, vv] = verseRef.split(":").map(Number);
        const verse = await getVerse(vs!, vv!, translation);
        if (!cancelled) setDailyVerse({ arabic: verse.text, translation: verse.translation, reference: verseRef, surah: vs!, verse: vv! });
        const dua = duaOfTheDay(today);
        const range = parseVerseRange(dua.reference);
        const surah = await getSurah(range.surah, translation);
        const slice = surah.verses.filter((v) => v.id >= range.from && v.id <= range.to);
        if (!cancelled && slice.length) {
          setDailyDua({
            theme: dua.theme,
            reference: dua.reference,
            arabic: slice.map((v) => v.text).join(" "),
            translation: slice.map((v) => v.translation).join(" "),
            surah: range.surah,
            verse: range.from,
          });
        }
      } catch {
        /* daily picks are optional chrome */
      }
    })();
    return () => { cancelled = true; };
  }, [translation]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return index;
    return index.filter((s) =>
      `${s.id} ${s.name} ${s.transliteration} ${s.translation}`.toLowerCase().includes(q),
    );
  }, [index, search]);

  useNearViewport(surahMoreRef, !loading && !error && surahLimit < filtered.length, () => setSurahLimit((limit) => Math.min(limit + 24, filtered.length)));

  const lastReadParts = lastRead ? lastRead.split(":").map(Number) : null;
  const lastReadSummary = lastReadParts ? index.find((s) => s.id === lastReadParts[0]) : null;
  const todayKey = localDateKey(new Date());
  const khatam = khatamPlan ? khatamStatus(khatamPlan, todayKey) : null;

  return (
    <div className="quran-index">
      <div className="page-head">
        <div>
          <span className="eyebrow">THE NOBLE QUR'AN</span>
          <h1>Read &amp; listen</h1>
          <p>All 114 surahs in Uthmani script with transliteration, ten translations and verse-by-verse recitation.</p>
        </div>
        <div className="page-head-actions">
          <Select ariaLabel="Translation language" value={translation} onValueChange={(v) => onTranslation(v as QuranTranslationCode)} options={quranTranslationLanguages.map((l) => ({ value: l.code, label: `${l.label} · ${l.native}` }))} />
        </div>
      </div>

      {lastReadParts && lastReadSummary && (
        <button className="continue-card" onClick={() => onOpenSurah(lastReadParts[0]!, lastReadParts[1])}>
          <BookOpen size={20} />
          <span>
            <b>Continue reading</b>
            <small>{lastReadSummary.transliteration} · verse {lastReadParts[1]}</small>
          </span>
        </button>
      )}

      <div className="quran-daily-grid">
        {dailyVerse && (
          <button className="quran-daily-card" onClick={() => onOpenSurah(dailyVerse.surah, dailyVerse.verse)}>
            <span className="eyebrow"><BookOpen size={12} /> VERSE OF THE DAY · {dailyVerse.reference}</span>
            <p className="quran-arabic-preview" lang="ar" dir="rtl">{dailyVerse.arabic}</p>
            <p className="quran-translation-preview" dir={translationDirection(translation)}>{dailyVerse.translation}</p>
            <span className="quran-daily-link">Read verse <ChevronRight size={14} aria-hidden="true" /></span>
          </button>
        )}
        {dailyDua && (
          <button className="quran-daily-card" onClick={() => onOpenSurah(dailyDua.surah, dailyDua.verse)}>
            <span className="eyebrow"><HandHeart size={12} /> DU'A OF THE DAY · {dailyDua.theme} ({dailyDua.reference})</span>
            <p className="quran-arabic-preview" lang="ar" dir="rtl">{dailyDua.arabic}</p>
            <p className="quran-translation-preview" dir={translationDirection(translation)}>{dailyDua.translation}</p>
            <span className="quran-daily-link">Read passage <ChevronRight size={14} aria-hidden="true" /></span>
          </button>
        )}
      </div>

      <section className="section quran-planner">
        <div className="section-head">
          <div>
            <span className="eyebrow">COMPLETE THE QUR'AN</span>
            <h2>Khatam planner</h2>
          </div>
        </div>
        {!khatamPlan || !khatam ? (
          <div className="khatam-start">
            <div className="khatam-start-copy"><span className="eyebrow">BUILD A READING ROUTINE</span><h3>Choose your pace</h3><p>Divide the 604 Mushaf pages into daily portions, beginning on page boundaries.</p></div>
            <div className="khatam-pace-options" role="group" aria-label="Choose plan duration">
              {khatamDayOptions.map((d) => (
                <button key={d} type="button" className={`khatam-pace ${planDays === d ? "selected" : ""}`} aria-pressed={planDays === d} onClick={() => setPlanDays(d)}>
                  <strong>{d}</strong><span>days</span>
                </button>
              ))}
            </div>
            <div className="khatam-start-footer"><span>Approximately <b>{Math.round((604 / planDays) * 10) / 10} pages</b> per day</span><Button onClick={() => setKhatamPlan({ days: planDays, startDate: todayKey, done: [], createdAt: Date.now() })}>Start {planDays}-day plan <ChevronRight size={15} /></Button></div>
          </div>
        ) : (
          <div className="khatam-card">
            <div className="khatam-overview">
              <div className="khatam-summary">
                <div className="khatam-progress-heading"><div><span className="eyebrow">YOUR PROGRESS</span><h3>{khatam.completed} <span>of {khatamPlan.days} days complete</span></h3></div><strong>{khatam.percent}%</strong></div>
                <div className="khatam-progress" role="progressbar" aria-label="Khatam progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={khatam.percent}>
                  <span style={{ width: `${khatam.percent}%` }} />
                </div>
                <div className="khatam-stats"><span>Schedule <b>Day {khatam.scheduledDay} of {khatamPlan.days}</b></span><span>Daily pace <b>~{khatam.pagesPerDay} pages</b></span><span>Target finish <b>{khatam.finishDate}</b></span></div>
                {(khatam.behind > 0 || khatam.ahead > 0) && <p className="khatam-pace-status">{khatam.behind > 0 ? `${khatam.behind} day${khatam.behind === 1 ? "" : "s"} behind schedule` : `${khatam.ahead} day${khatam.ahead === 1 ? "" : "s"} ahead of schedule`}</p>}
              </div>
              <div className="khatam-next">
                {khatam.nextPortion ? <>
                  <span className="eyebrow">NEXT UNFINISHED PORTION · DAY {khatam.nextPortion.day}</span>
                  <h3>Pages {khatam.nextPortion.fromPage}–{khatam.nextPortion.toPage}</h3>
                  <p>{khatam.nextPortion.toPage - khatam.nextPortion.fromPage + 1} pages · {khatam.nextPortion.start.surah}:{khatam.nextPortion.start.verse}–{khatam.nextPortion.end.surah}:{khatam.nextPortion.end.verse}</p>
                  <Button onClick={() => onOpenSurah(khatam.nextPortion!.start.surah, khatam.nextPortion!.start.verse)}><BookOpen size={15} /> Read day {khatam.nextPortion.day} <ChevronRight size={15} /></Button>
                </> : <><span className="eyebrow">PLAN COMPLETE</span><h3>All portions completed</h3><p>Every day in this plan is marked complete.</p></>}
              </div>
            </div>
            <div className="khatam-tracker">
              <div className="khatam-tracker-heading"><div><h4>Reading days</h4><p>Days are checked as you advance past completed portions; you can also mark them manually.</p></div><span><i aria-hidden="true" /> Scheduled day {khatam.scheduledDay}</span></div>
              <div className="khatam-days" role="group" aria-label="Mark reading days complete">
                {khatam.portions.map((portion) => {
                  const done = khatamPlan.done.includes(portion.day);
                  return (
                    <button
                      key={portion.day}
                      className={`khatam-day ${done ? "done" : ""} ${portion.day === khatam.scheduledDay ? "scheduled" : ""}`}
                      aria-pressed={done}
                      aria-label={`Day ${portion.day}, pages ${portion.fromPage} to ${portion.toPage}, ${done ? "completed" : "not completed"}`}
                      onClick={() => setKhatamPlan(toggleKhatamDay(khatamPlan, portion.day))}
                      title={`Day ${portion.day}: pages ${portion.fromPage}–${portion.toPage} (${portion.start.surah}:${portion.start.verse} to ${portion.end.surah}:${portion.end.verse})`}
                    >
                      <span>{portion.day}</span>{done && <Check size={12} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <div className="khatam-tracker-footer"><span><Check size={13} aria-hidden="true" /> Completed</span><button type="button" className="khatam-cancel-trigger" onClick={() => setCancelOpen(true)}><Trash2 size={14} /> Cancel plan</button></div>
            </div>
          </div>
        )}
      </section>

      <GooeyModal open={cancelOpen} onClose={() => setCancelOpen(false)} sourceSelector=".khatam-cancel-trigger" title="Cancel Khatam plan?" icon={<Trash2 size={16} />} width={460}>
        <p className="khatam-cancel-copy">This removes the plan and its completion checks from this device. Your bookmarks and reading position will stay.</p>
        <div className="khatam-cancel-actions"><Button variant="ghost" onClick={() => setCancelOpen(false)}>Keep plan</Button><button className="btn btn-danger" onClick={() => { setKhatamPlan(null); setCancelOpen(false); notify("Khatam plan cancelled"); }}><Trash2 size={15} /> Cancel plan</button></div>
      </GooeyModal>

      {bookmarks.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">SAVED</span>
              <h2>Bookmarks</h2>
            </div>
          </div>
          <div className="chip-row">
            {bookmarks.map((ref) => {
              const [s, v] = ref.split(":").map(Number);
              const summary = index.find((x) => x.id === s);
              return (
                <button key={ref} className="filter-chip" onClick={() => onOpenSurah(s!, v)}>
                  <Bookmark size={12} /> {summary?.transliteration ?? `Surah ${s}`} · {ref}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="quran-surahs" aria-labelledby="surah-list-heading">
      <div className="section-head quran-surahs-heading"><div><span className="eyebrow">EXPLORE THE QUR'AN</span><h2 id="surah-list-heading">Surahs</h2></div>{!loading && !error && <span className="online-count">{filtered.length} of {index.length} surahs</span>}</div>
      <div className="online-search quran-search">
        <Search size={16} />
        <Input value={search} onChange={(e) => { setSearch(e.target.value); setSurahLimit(24); }} placeholder="Search surahs by number, name or transliteration…" aria-label="Search surahs" className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />
      </div>

      {loading ? (
        <div className="loading-grid" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton-card" />)}</div>
      ) : error ? (
        <div className="empty-state"><h2>Surah list unavailable</h2><p>{error}</p></div>
      ) : (
        <div className="surah-grid">
          {filtered.slice(0, surahLimit).map((surah) => (
            <button key={surah.id} className="surah-card" onClick={() => onOpenSurah(surah.id)}>
              <span className="surah-number">{surah.id}</span>
              <span className="surah-meta">
                <b>{surah.transliteration}</b>
                <small className="surah-meaning">{surah.translation}</small>
                <small className="surah-facts">{surah.totalVerses} verses · {surah.type === "meccan" ? "Makki" : "Madani"}</small>
              </span>
              <span className="surah-arabic" lang="ar" dir="rtl">{surah.name}</span>
            </button>
          ))}
          {filtered.length === 0 && <p className="online-count">No surahs match “{search}”.</p>}
          {surahLimit < filtered.length && <button ref={surahMoreRef} type="button" className="quran-load-more" onClick={() => setSurahLimit((limit) => Math.min(limit + 24, filtered.length))}>Load more surahs <span>{Math.min(surahLimit, filtered.length)} of {filtered.length} shown</span></button>}
        </div>
      )}
      </section>
    </div>
  );
}

function QuranReader({
  surahId,
  translation,
  initialVerse,
  onBack,
  onOpenSurah,
  onFinish,
}: {
  surahId: number;
  translation: QuranTranslationCode;
  initialVerse: number | null;
  onBack: () => void;
  onOpenSurah: (surah: number, verse?: number) => void;
  onFinish: () => void;
}) {
  const reciterId = usePlayer((s) => s.quranReciter);
  const setReciter = usePlayer((s) => s.setQuranReciter);
  const fontSize = usePlayer((s) => s.quranFontSize);
  const setFontSize = usePlayer((s) => s.setQuranFontSize);
  const bookmarks = usePlayer((s) => s.quranBookmarks);
  const toggleBookmark = usePlayer((s) => s.toggleQuranBookmark);
  const setLastRead = usePlayer((s) => s.setQuranLastRead);
  const khatamPlan = usePlayer((s) => s.khatamPlan);
  const memorise = usePlayer((s) => s.quranMemorise);
  const setMemorise = usePlayer((s) => s.setQuranMemorise);
  const tafsirSlugPref = usePlayer((s) => s.tafsirSlug);
  const setTafsirSlug = usePlayer((s) => s.setTafsirSlug);

  const [surah, setSurah] = useState<Surah | null>(null);
  const [verseRange, setVerseRange] = useState(() => initialVerseRange(surahVerseCounts[surahId - 1] ?? 0, initialVerse));
  const [pendingAudioVerse, setPendingAudioVerse] = useState<number | null>(null);
  const beforeRef = useRef<HTMLButtonElement | null>(null);
  const afterRef = useRef<HTMLButtonElement | null>(null);
  const prependAnchor = useRef<{ element: HTMLElement; top: number } | null>(null);
  const [error, setError] = useState("");
  const [playingVerse, setPlayingVerse] = useState<number | null>(null);
  const [readingVerse, setReadingVerse] = useState(initialVerse ?? 1);
  const [hasVisibleVerse, setHasVisibleVerse] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [tafsirOpen, setTafsirOpen] = useState<number | null>(null);
  const [tafsirText, setTafsirText] = useState("");
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const setAudioElement = useCallback((node: HTMLAudioElement | null) => {
    if (!node) audioRef.current?.pause();
    audioRef.current = node;
  }, []);
  const playAllRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadEarlier = () => {
    const element = scrollRef.current?.querySelector<HTMLElement>("[data-reading-verse]");
    if (element) prependAnchor.current = { element, top: element.getBoundingClientRect().top };
    setVerseRange((range) => extendVerseRange(range, surah?.verses.length ?? 0, "earlier"));
  };
  const loadLater = () => setVerseRange((range) => extendVerseRange(range, surah?.verses.length ?? range.end, "later"));
  useNearViewport(beforeRef, Boolean(surah && verseRange.start > 0), loadEarlier);
  useNearViewport(afterRef, Boolean(surah && verseRange.end < surah.verses.length), loadLater);
  useLayoutEffect(() => {
    const anchor = prependAnchor.current;
    if (!anchor) return;
    prependAnchor.current = null;
    const delta = anchor.element.getBoundingClientRect().top - anchor.top;
    const scroller = scrollRef.current?.closest<HTMLElement>(".canvas-scroll");
    if (scroller) scroller.scrollTop += delta;
    else window.scrollBy(0, delta);
  }, [verseRange.start]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getSurah(surahId, translation);
        if (!cancelled) setSurah(result);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "This surah could not be loaded.");
      }
    })();
    return () => { cancelled = true; };
  }, [surahId, translation]);

  useEffect(() => {
    if (!surah) return;
    const target = initialVerse ?? null;
    const frame = requestAnimationFrame(() => {
      if (target) {
        document.getElementById(`qverse-${target}`)?.scrollIntoView({ block: "center", behavior: "instant" });
      } else {
        // Navigation between surahs should start at the heading, not retain the previous scroll offset.
        const scroller = scrollRef.current?.closest<HTMLElement>(".canvas-scroll");
        if (scroller) scroller.scrollTo({ top: 0, behavior: "instant" });
        else window.scrollTo({ top: 0, behavior: "instant" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [surah, initialVerse]);

  // Track the verse at a stable reading line in the app's actual scroll container.
  // Only update while the verse list is visible; merely opening a surah is not reading it.
  useEffect(() => {
    if (!surah) return;
    const list = scrollRef.current;
    if (!list) return;
    const scroller = list.closest<HTMLElement>(".canvas-scroll");
    const target: HTMLElement | Window = scroller ?? window;
    const verses = Array.from(list.querySelectorAll<HTMLElement>("[data-reading-verse]"));
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = scroller?.getBoundingClientRect();
      const top = bounds?.top ?? 0;
      const bottom = bounds?.bottom ?? window.innerHeight;
      const listRect = list.getBoundingClientRect();
      if (listRect.bottom <= top || listRect.top >= bottom) return;
      const line = top + (bottom - top) * 0.35;
      const index = readingLineIndex(verses.length, line, (index) => verses[index]!.getBoundingClientRect().top);
      const verse = Number(verses[index]?.dataset.readingVerse);
      if (Number.isInteger(verse) && verse >= 1) { setReadingVerse(verse); setHasVisibleVerse(true); }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    target.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // The deep-link scroll runs on the first frame; measure after it has settled.
    const initialFrame = requestAnimationFrame(() => { frame = requestAnimationFrame(update); });
    return () => { target.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); cancelAnimationFrame(initialFrame); if (frame) cancelAnimationFrame(frame); };
  }, [surah, verseRange.start, verseRange.end]);

  useEffect(() => {
    if (pendingAudioVerse === null || !surah) return;
    const element = document.getElementById(`qverse-${pendingAudioVerse}`);
    if (!element) return;
    const frame = requestAnimationFrame(() => { element.scrollIntoView({ block: "center", behavior: "smooth" }); setPendingAudioVerse(null); });
    return () => cancelAnimationFrame(frame);
  }, [pendingAudioVerse, verseRange.start, verseRange.end, surah]);

  useEffect(() => {
    if (!hasVisibleVerse) return;
    const timer = window.setTimeout(() => setLastRead(`${surahId}:${readingVerse}`), 700);
    return () => window.clearTimeout(timer);
  }, [hasVisibleVerse, readingVerse, setLastRead, surahId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => {
      if (!playAllRef.current || playingVerse === null || !surah) {
        setPlayingVerse(null);
        return;
      }
      const next = surah.verses.find((v) => v.id === playingVerse + 1);
      if (next) void playVerse(next.id, true);
      else {
        playAllRef.current = false;
        setPlayingVerse(null);
      }
    };
    audio.addEventListener("ended", onEnded);
    return () => audio.removeEventListener("ended", onEnded);
    // playVerse is stable enough via refs/state below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingVerse, surah]);

  const playVerse = useCallback(async (verse: number, continueAll = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    const reciter = quranReciter(reciterId);
    playAllRef.current = continueAll;
    audio.src = recitationUrl(surahId, verse, reciter.id as typeof reciter.id);
    setPlayingVerse(verse);
    setLastRead(`${surahId}:${verse}`);
    try {
      await audio.play();
    } catch {
      notify("Recitation audio could not be played. Check your connection and retry.");
      setPlayingVerse(null);
    }
    setVerseRange((range) => rangeForAudioVerse(range, surahVerseCounts[surahId - 1] ?? verse, verse));
    setPendingAudioVerse(verse);
  }, [reciterId, setLastRead, surahId]);

  const stopAudio = () => {
    playAllRef.current = false;
    audioRef.current?.pause();
    setPlayingVerse(null);
  };

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  const openTafsir = async (verse: number) => {
    if (tafsirOpen === verse) {
      setTafsirOpen(null);
      return;
    }
    setTafsirOpen(verse);
    setTafsirLoading(true);
    setTafsirText("");
    const edition = tafsirFor(tafsirSlugPref ?? undefined, translation);
    try {
      const text = await getTafsir(edition.slug, surahId, verse);
      setTafsirText(text);
    } catch {
      setTafsirText("This commentary could not be loaded. Check your connection and retry.");
    } finally {
      setTafsirLoading(false);
    }
  };

  if (error) {
    return (
      <>
        <Button variant="ghost" size="sm" onClick={onBack}><ChevronLeft size={15} /> All surahs</Button>
        <div className="empty-state"><h2>Surah unavailable</h2><p>{error}</p></div>
      </>
    );
  }
  if (!surah) {
    return <div className="loading-grid" aria-busy="true"><div className="skeleton-card" /><div className="skeleton-card" /></div>;
  }

  const edition = tafsirFor(tafsirSlugPref ?? undefined, translation);
  const firstGlobal = globalVerseNumber(surahId, 1);
  const dir = translationDirection(translation);
  const position = quranReadingPosition(surahId, readingVerse, khatamPlan);

  return (
    <div className="quran-reader">
      <audio ref={setAudioElement} preload="none" />
      <div className="reader-toolbar">
        <Button variant="ghost" size="sm" onClick={() => { if (hasVisibleVerse) setLastRead(`${surahId}:${readingVerse}`); onBack(); }}><ChevronLeft size={15} /> All surahs</Button>
        <div className="reader-toolbar-actions">
          <Select ariaLabel="Reciter" value={reciterId} onValueChange={setReciter} options={quranReciters.map((r) => ({ value: r.id, label: r.name }))} />
          <Select
            ariaLabel="Tafsir edition"
            value={edition.slug}
            onValueChange={(v) => { setTafsirSlug(v); setTafsirOpen(null); }}
            options={tafsirEditions.map((e) => ({ value: e.slug, label: `${e.language} · ${e.name}` }))}
          />
          <label className="reader-fontsize">
            <span>Text</span>
            <Slider value={[fontSize]} min={20} max={44} step={1} onValueChange={(v) => setFontSize(v[0]!)} className="w-24" />
          </label>
          <button className={`filter-chip ${memorise ? "selected" : ""}`} onClick={() => setMemorise(!memorise)} aria-pressed={memorise} title="Memorisation mode: Arabic stays hidden until you tap a verse">
            <Eye size={13} /> Memorise
          </button>
        </div>
      </div>

      <header className="reader-head">
        <div className="reader-head-copy">
        <span className="eyebrow">{surah.type === "meccan" ? "MAKKI" : "MADANI"} · {surah.totalVerses} VERSES</span>
        <h1>{surah.transliteration}</h1>
        <p className="reader-surah-meaning">{surah.translation}</p>
        <p className="online-count">
          Mushaf page {pageOfVerse(firstGlobal)} · Juz {juzOfVerse(firstGlobal)}
          {" · "}
          {playingVerse !== null ? (
            <button className="linklike" onClick={stopAudio}><Pause size={13} /> Stop recitation</button>
          ) : (
            <button className="linklike" onClick={() => void playVerse(1, true)}><Play size={13} /> Play from the start</button>
          )}
        </p>
        </div>
        <p className="reader-arabic-name" lang="ar" dir="rtl">{surah.name}</p>
      </header>

      {position && <section className="quran-reading-progress" aria-label="Reading position">
        <div className="quran-reading-progress-main">
          <div><span className="eyebrow">READING POSITION</span><strong>{surah.transliteration} · Verse {position.verse} of {position.totalVerses}</strong></div>
          <span className="quran-reading-page">Mushaf page {position.page} <span>/ {position.totalPages}</span></span>
        </div>
        <div className="quran-position-bar" role="progressbar" aria-label="Position in surah" aria-valuemin={1} aria-valuemax={position.totalVerses} aria-valuenow={position.verse} aria-valuetext={`Verse ${position.verse} of ${position.totalVerses}`}><span style={{ width: `${position.versePercent}%` }} /></div>
        {position.portion && <div className="quran-reading-portion"><span>Khatam day {position.portion.day} of {position.portion.days}{position.portion.done ? " · Completed" : ""}</span><span>Page {position.portion.pageIndex} of {position.portion.pageTotal} <span className="quran-portion-range">(Mushaf {position.portion.fromPage}–{position.portion.toPage})</span></span></div>}
      </section>}

      {showsBasmalahHeader(surahId) && (
        <p className="reader-basmalah" lang="ar" dir="rtl" style={{ fontSize: Math.max(20, fontSize - 4) }}>{BASMALAH}</p>
      )}

      <div className="reader-verses" ref={scrollRef}>
        {verseRange.start > 0 && <button ref={beforeRef} type="button" className="quran-load-more quran-load-verses" onClick={loadEarlier}>Load earlier verses <span>{verseRange.start} above</span></button>}
        {surah.verses.slice(verseRange.start, verseRange.end).map((verse) => {
          const reference = `${surahId}:${verse.id}`;
          const bookmarked = bookmarks.includes(reference);
          const active = playingVerse === verse.id;
          const hidden = memorise && !revealed.has(verse.id) && !active;
          return (
            <article key={verse.id} id={`qverse-${verse.id}`} data-reading-verse={verse.id} className={`verse-card ${active ? "active" : ""}`}>
              <div className="verse-head">
                <span className="verse-number">{verse.id}</span>
                <span className="verse-actions">
                  <HintTooltip label={active ? "Stop" : "Listen to this verse"} side="top">
                    <button
                      className="tool-btn"
                      aria-label={`${active ? "Stop" : "Play"} verse ${verse.id}`}
                      onClick={() => (active ? stopAudio() : void playVerse(verse.id))}
                    >
                      {active ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}
                    </button>
                  </HintTooltip>
                  <HintTooltip label={bookmarked ? "Remove bookmark" : "Bookmark this verse"} side="top">
                    <button
                      className={`tool-btn ${bookmarked ? "is-favorite" : ""}`}
                      aria-label={`${bookmarked ? "Remove bookmark from" : "Bookmark"} verse ${verse.id}`}
                      aria-pressed={bookmarked}
                      onClick={() => toggleBookmark(reference)}
                    >
                      {bookmarked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                    </button>
                  </HintTooltip>
                  <HintTooltip label="Copy verse" side="top">
                  <button
                    className="tool-btn"
                    aria-label={`Copy verse ${verse.id}`}
                    onClick={() => {
                      void navigator.clipboard?.writeText(`${verse.text}\n${verse.translation}\n— Qur'an ${reference}`)
                        .then(() => notify("Verse copied."), () => notify("Could not copy the verse."));
                    }}
                  >
                    <Copy size={14} />
                  </button>
                  </HintTooltip>
                  <HintTooltip label="Copy link to this verse" side="top">
                  <button
                    className="tool-btn"
                    aria-label={`Copy link to verse ${verse.id}`}
                    onClick={() => {
                      const link = absoluteUrl(`/quran/${surahId}/${verse.id}`) ?? "";
                      void navigator.clipboard?.writeText(link).then(() => notify("Verse link copied."), () => notify("Could not copy the link."));
                    }}
                  >
                    <Link2 size={14} />
                  </button>
                  </HintTooltip>
                  <button className="filter-chip" onClick={() => void openTafsir(verse.id)} aria-expanded={tafsirOpen === verse.id} title={`Tafsir: ${edition.name}`}>
                    Tafsir
                  </button>
                </span>
              </div>
              <button
                className="verse-body"
                onClick={() => {
                  setReadingVerse(verse.id);
                  setHasVisibleVerse(true);
                  setLastRead(reference);
                  if (memorise) setRevealed((prev) => { const next = new Set(prev); next.add(verse.id); return next; });
                }}
                title={memorise ? "Tap to reveal the Arabic" : undefined}
              >
                <p className={`verse-arabic ${hidden ? "verse-hidden" : ""}`} lang="ar" dir="rtl" style={{ fontSize }}>{verse.text}</p>
                {verse.transliteration && <p className="verse-transliteration" dir="ltr">{verse.transliteration}</p>}
                <p className="verse-translation" dir={dir}>{verse.translation}</p>
              </button>
              {tafsirOpen === verse.id && (
                <div className="tafsir-panel">
                  <span className="eyebrow">TAFSIR · {edition.name} — {edition.author}</span>
                  {tafsirLoading ? (
                    <p className="online-count">Loading commentary…</p>
                  ) : (
                    tafsirParagraphs(tafsirText).map((paragraph, i) => (
                      <p key={i} dir={edition.direction}>{paragraph}</p>
                    ))
                  )}
                </div>
              )}
            </article>
          );
        })}
        {verseRange.end < surah.verses.length && <button ref={afterRef} type="button" className="quran-load-more quran-load-verses" onClick={loadLater}>Load more verses <span>{verseRange.end} of {surah.verses.length} shown</span></button>}
      </div>

      <div className="reader-nav">
        {surahId > 1 && (
          <Button variant="ghost" onClick={() => onOpenSurah(surahId - 1)}>
            <ChevronLeft size={16} aria-hidden="true" /> {surahId - 1}. Previous surah
          </Button>
        )}
        <span className="online-count">Surah {surahId} of 114</span>
        {verseRange.end < surah.verses.length ? <span className="reader-nav-pending">Continue scrolling to reach the end of this surah</span> : surahId < 114 ? (
          <Button variant="ghost" onClick={() => { setLastRead(`${surahId + 1}:1`); onOpenSurah(surahId + 1); }}>
            Next surah <ChevronRight size={16} aria-hidden="true" />
          </Button>
        ) : <Button variant="ghost" onClick={onFinish}>Finish reading <Check size={16} aria-hidden="true" /></Button>}
      </div>
    </div>
  );
}
