"use client";

import Link from "next/link";
import { useI18n } from "@/app/ui/i18n";
import { useEffect } from "react";
import { ArrowLeft, RefreshCw, WifiOff } from "lucide-react";
import * as Sentry from "@sentry/nextjs";

export function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { Sentry.captureException(error); }, [error]);
  const { t } = useI18n();
  const e = t.errors;
  return <main className="route-state page-width"><section className="route-state-card"><span className="route-state-icon"><WifiOff size={30} strokeWidth={1.5} /></span><p className="state-kicker">{e.errorKicker}</p><h1>{e.errorLine1}<br /><em>{e.errorLine2}</em></h1><p>{e.errorBody}</p><div className="route-state-actions"><button className="button button-dark" type="button" onClick={retry}><RefreshCw size={16} /> {t.common.tryAgain}</button><Link className="button button-outline" href="/"><ArrowLeft size={16} /> {e.backToDiscovery}</Link></div>{error.digest && <small className="state-reference">Support reference: {error.digest}</small>}</section></main>;
}
