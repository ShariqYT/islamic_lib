import type { CSSProperties } from "react";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BookOpenText, Compass, Disc3, Flame, ListMusic, CalendarDays as ContextIcon, UsersRound } from "lucide-react";
import { countPublishedTracksByLanguage, listTrendingTracks, searchPublishedTracks } from "@/lib/catalog/service";
import { listPublicCreatorProfiles } from "@/lib/creator/service";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";

/** Native names (and a language tag for the right font) for each browse category. */
const languageLabels: Record<string, { native: string; lang?: string; hue: number }> = {
  Arabic: { native: "العربية", lang: "ar", hue: 158 },
  Urdu: { native: "اردو", lang: "ur", hue: 262 },
  Bengali: { native: "বাংলা", lang: "bn", hue: 18 },
  English: { native: "English", hue: 214 },
  Malay: { native: "Bahasa Melayu", hue: 192 },
  Turkish: { native: "Türkçe", hue: 350 },
  Other: { native: "More voices", hue: 40 },
};

const browseLinks = [
  { href: "/trending", key: "trending", icon: Flame },
  { href: "/new-releases", key: "releases", icon: ContextIcon },
  { href: "/playlists", key: "playlists", icon: ListMusic },
  { href: "/quran", key: "quran", icon: BookOpenText },
  { href: "/explore", key: "everything", icon: Compass },
] as const;

/** What /search shows before anything is typed: trending recordings, language categories and creators. */
export async function SearchLanding() {
  const t = await getDictionary();
  const x = t.searchLanding;
  const count = (value: number) => value === 1 ? t.common.oneRecording : fill(t.common.recordings, { count: value.toLocaleString("en") });
  const [trending, languages, creators] = await Promise.all([
    listTrendingTracks(8, 30).catch(() => []),
    countPublishedTracksByLanguage().catch(() => []),
    listPublicCreatorProfiles(1, 6, { sort: "releases" }).catch(() => null),
  ]);
  // A quiet week has no qualifying listens yet; fall back to the newest recordings.
  const fresh = trending.length ? null : await searchPublishedTracks({ sort: "recent", page: 1, limit: 8 }).catch(() => null);
  const shelf = trending.length ? trending : fresh?.items ?? [];

  return (
    <div className="search-landing">
      <section className="search-landing-section" aria-labelledby="search-browse-title">
        <header className="search-landing-head">
          <div><p className="search-landing-kicker">{x.browseKicker}</p><h2 id="search-browse-title">{x.browseTitle}</h2></div>
        </header>
        <ul className="search-browse-links">
          {browseLinks.map(({ href, key, icon: Icon }) => (
            <li key={href}>
              <Link className="search-browse-link" href={href}>
                <span className="search-browse-icon" aria-hidden="true"><Icon size={18} /></span>
                <span><strong>{x.shortcuts[key]}</strong><small>{x.shortcuts[`${key}Hint`]}</small></span>
                <ArrowRight className="search-browse-arrow" size={15} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {shelf.length ? (
        <section className="search-landing-section" aria-labelledby="search-trending-title">
          <header className="search-landing-head">
            <div>
              <p className="search-landing-kicker">{trending.length ? x.trendingKicker : x.freshKicker}</p>
              <h2 id="search-trending-title">{trending.length ? x.trendingTitle : x.freshTitle}</h2>
            </div>
            <Link className="ui-btn ui-btn-ghost ui-btn-sm" href={trending.length ? "/trending" : "/explore"}>{trending.length ? x.fullChart : x.seeAll} <ArrowRight size={14} aria-hidden="true" /></Link>
          </header>
          <TrackList label={trending.length ? x.trendingList : x.newList} layout="grid">
            {shelf.map((track, index) => <li key={track.id}>
              <TrackCard track={track} position={index + 1} positionLabel={trending.length ? fill(x.rank, { rank: index + 1 }) : undefined} highlight={Boolean(trending.length) && index < 3} />
            </li>)}
          </TrackList>
        </section>
      ) : null}

      {languages.length ? (
        <section className="search-landing-section" aria-labelledby="search-languages-title">
          <header className="search-landing-head">
            <div><p className="search-landing-kicker">{x.categoriesKicker}</p><h2 id="search-languages-title">{x.languagesTitle}</h2></div>
          </header>
          <ul className="search-language-tiles">
            {languages.map(({ language, count: total }) => {
              const known = languageLabels[language] ?? { native: language, hue: 230 };
              const label = language === "Other" ? { ...known, native: x.moreVoices } : known;
              return (
                <li key={language}>
                  <Link className="search-language-tile" href={`/search?language=${encodeURIComponent(language)}`} style={{ "--tile-hue": label.hue } as CSSProperties} aria-label={`${language}: ${count(total)}`}>
                    <span className="search-language-native" lang={label.lang} dir={label.lang === "ar" || label.lang === "ur" ? "rtl" : undefined}>{label.native}</span>
                    <span className="search-language-meta">{label.native !== language ? <strong>{language}</strong> : null}<small>{count(total)}</small></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {creators?.items.length ? (
        <section className="search-landing-section" aria-labelledby="search-creators-title">
          <header className="search-landing-head">
            <div><p className="search-landing-kicker">{x.creatorsKicker}</p><h2 id="search-creators-title">{x.creatorsTitle}</h2></div>
            <Link className="ui-btn ui-btn-ghost ui-btn-sm" href="/creators"><UsersRound size={14} aria-hidden="true" /> {x.allCreators}</Link>
          </header>
          <ul className="search-creator-strip">
            {creators.items.map((creator) => (
              <li key={creator.id}>
                <Link className="search-creator" href={`/creators/${creator.id}`}>
                  <span className="ui-avatar ui-avatar-lg" data-tone={avatarToneFor(creator.displayName)} aria-hidden="true">{initialsFor(creator.displayName)}</span>
                  <strong>{creator.displayName}</strong>
                  <small><BadgeCheck size={12} aria-hidden="true" /> {x.verified} · <Disc3 size={12} aria-hidden="true" /> {count(creator.releaseCount)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
