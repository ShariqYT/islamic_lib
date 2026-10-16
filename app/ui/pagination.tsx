"use client";

import Link from "next/link";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageWindow } from "@/lib/ui/page-window";

/**
 * Link-based pagination (works without JavaScript and keeps every page crawlable).
 * Extra query parameters, such as a search term or filter, are preserved.
 */
export function Pagination({
  href,
  page,
  pages,
  label,
  params,
  total,
  noun,
  anchor,
}: {
  href: string;
  page: number;
  pages: number;
  label: string;
  params?: Record<string, string | undefined>;
  /** Optional total item count, shown as "120 nasheeds". */
  total?: number;
  noun?: [singular: string, plural: string];
  /** Element id to land on after navigating, so long pages open at the list instead of the hero. */
  anchor?: string;
}) {
  const { locale, t } = useI18n();
  if (pages <= 1) return null;
  const [before, after] = t.pagination.page.split("{page}");
  const [, pagesAfter] = (after ?? "").split("{pages}");
  const between = (after ?? "").split("{pages}")[0];

  function pageHref(target: number) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) if (value) search.set(key, value);
    if (target > 1) search.set("page", String(target));
    const query = search.toString();
    return `${query ? `${href}?${query}` : href}${anchor ? `#${anchor}` : ""}`;
  }

  return (
    <nav className="ui-pagination ui-pager" aria-label={`${label} pages`}>
      <span className="ui-pager-summary">
        {before}<strong>{page}</strong>{between}{pages}{pagesAfter}
        {total !== undefined && noun ? <> · {total.toLocaleString("en")}{locale === "en" ? ` ${total === 1 ? noun[0] : noun[1]}` : ""}</> : null}
      </span>
      <div className="ui-pager-controls">
        {page > 1
          ? <Link className="ui-pager-step" href={pageHref(page - 1)} rel="prev" aria-label={t.pagination.previousPage}><ChevronLeft size={16} aria-hidden="true" /><span>{t.pagination.previous}</span></Link>
          : <span className="ui-pager-step" aria-disabled="true"><ChevronLeft size={16} aria-hidden="true" /><span>{t.pagination.previous}</span></span>}
        <ol className="ui-pager-pages">
          {pageWindow(page, pages).map((item, index) => item === "gap"
            ? <li key={`gap-${index}`} className="ui-pager-gap" aria-hidden="true">…</li>
            : <li key={item}>{item === page
              ? <span className="ui-pager-page" aria-current="page">{item}</span>
              : <Link className="ui-pager-page" href={pageHref(item)} aria-label={fill(t.pagination.pageN, { page: item })}>{item}</Link>}</li>)}
        </ol>
        {page < pages
          ? <Link className="ui-pager-step" href={pageHref(page + 1)} rel="next" aria-label={t.pagination.nextPage}><span>{t.pagination.next}</span><ChevronRight size={16} aria-hidden="true" /></Link>
          : <span className="ui-pager-step" aria-disabled="true"><span>{t.pagination.next}</span><ChevronRight size={16} aria-hidden="true" /></span>}
      </div>
    </nav>
  );
}
