"use client";

import Link from "next/link";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { ArrowRight, MoonStar, PartyPopper, Sparkles } from "lucide-react";
import { currentSeason, toHijri } from "@/lib/hijri/calendar";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";

/** A greeting during Ramadan, the first ten days of Dhu al-Hijjah and both Eids; nothing the rest of the year. */
export function SeasonBanner() {
  const hydrated = useHydrated();
  const now = useNow(0);
  const { t } = useI18n();
  if (!hydrated || !now) return null;
  const season = currentSeason(toHijri(new Date(now)));
  if (season.kind === "none") return null;
  const copy = season.kind === "ramadan"
    ? { icon: MoonStar, title: t.season.ramadanTitle, detail: fill(t.season.ramadanDetail, { day: season.day }), tone: "ramadan" }
    : season.kind === "dhul-hijjah"
      ? { icon: Sparkles, title: t.season.hajjTitle, detail: season.day === 9 ? t.season.arafahToday : fill(t.season.hajjDay, { day: season.day }), tone: "hajj" }
      : { icon: PartyPopper, title: season.kind === "eid-al-fitr" ? t.season.eidFitr : t.season.eidAdha, detail: t.season.eidDetail, tone: "eid" };
  const Icon = copy.icon;
  return (
    <Link className="season-banner" data-tone={copy.tone} href="/ramadan">
      <span className="season-banner-icon" aria-hidden="true"><Icon size={18} /></span>
      <span className="season-banner-copy"><strong>{copy.title}</strong><small>{copy.detail}</small></span>
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
