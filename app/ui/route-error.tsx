"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowLeft, RefreshCw, WifiOff } from "lucide-react";
import * as Sentry from "@sentry/nextjs";

export function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { Sentry.captureException(error); }, [error]);
  return <main className="route-state page-width"><section className="route-state-card"><span className="route-state-icon"><WifiOff size={30} strokeWidth={1.5} /></span><p className="state-kicker">LET’S TAKE A BREATH</p><h1>A little pause.<br /><em>Not the end of the story.</em></h1><p>We couldn’t load this part of the library. Check your connection and try again. Your account and saved items haven’t been changed by this screen.</p><div className="route-state-actions"><button className="button button-dark" type="button" onClick={retry}><RefreshCw size={16} /> Try again</button><Link className="button button-outline" href="/"><ArrowLeft size={16} /> Back to discovery</Link></div>{error.digest && <small className="state-reference">Support reference: {error.digest}</small>}</section></main>;
}
