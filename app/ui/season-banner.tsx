"use client";

import Link from "next/link";
import { ArrowRight, MoonStar, PartyPopper, Sparkles } from "lucide-react";
import { currentSeason, toHijri } from "@/lib/hijri/calendar";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";

/** A greeting during Ramadan, the first ten days of Dhu al-Hijjah and both Eids; nothing the rest of the year. */
export function SeasonBanner() {
  const hydrated = useHydrated();
  const now = useNow(0);
  if (!hydrated || !now) return null;
  const season = currentSeason(toHijri(new Date(now)));
  if (season.kind === "none") return null;
  const copy = season.kind === "ramadan"
    ? { icon: MoonStar, title: "Ramadan Mubarak", detail: `Day ${season.day} · suhoor & iftar times, Ramadan nasheeds and your khatam`, tone: "ramadan" }
    : season.kind === "dhul-hijjah"
      ? { icon: Sparkles, title: "The best ten days of the year", detail: season.day === 9 ? "Today is the Day of Arafah" : `Day ${season.day} of Dhu al-Hijjah`, tone: "hajj" }
      : { icon: PartyPopper, title: season.kind === "eid-al-fitr" ? "Eid Mubarak!" : "Eid al-Adha Mubarak", detail: "Celebrate with the Eid playlist", tone: "eid" };
  const Icon = copy.icon;
  return (
    <Link className="season-banner" data-tone={copy.tone} href="/ramadan">
      <span className="season-banner-icon" aria-hidden="true"><Icon size={18} /></span>
      <span className="season-banner-copy"><strong>{copy.title}</strong><small>{copy.detail}</small></span>
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
