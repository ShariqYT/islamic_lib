import Link from "next/link";
import { ArrowLeft, Compass, Search } from "lucide-react";
export default function NotFound() {
  return <main className="route-state page-width"><section className="route-state-card"><span className="route-state-icon"><Compass size={32} strokeWidth={1.5} /></span><p className="state-kicker">A SMALL DETOUR / 404</p><h1>A little off track?<br /><em>Find your way back.</em></h1><p>This page may have moved, or the recording is no longer available. There’s still plenty to discover.</p><div className="route-state-actions"><Link className="button button-dark" href="/explore"><Compass size={16} /> Explore nasheeds</Link><Link className="button button-outline" href="/search"><Search size={16} /> Search the library</Link></div><Link className="state-home-link" href="/"><ArrowLeft size={14} /> Back to home</Link></section></main>;
}
