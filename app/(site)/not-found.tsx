import Link from "next/link";
import { ArrowLeft, Compass, Search } from "lucide-react";
import { getDictionary } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getDictionary();
  const e = t.errors;
  return <main className="route-state page-width"><section className="route-state-card"><span className="route-state-icon"><Compass size={32} strokeWidth={1.5} /></span><p className="state-kicker">{e.notFoundKicker}</p><h1>{e.notFoundLine1}<br /><em>{e.notFoundLine2}</em></h1><p>{e.notFoundBody}</p><div className="route-state-actions"><Link className="button button-dark" href="/explore"><Compass size={16} /> {e.exploreNasheeds}</Link><Link className="button button-outline" href="/search"><Search size={16} /> {e.searchLibrary}</Link></div><Link className="state-home-link" href="/"><ArrowLeft size={14} /> {t.common.home}</Link></section></main>;
}
