"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageWindow } from "@/lib/ui/page-window";

/** Button-based pagination for client-rendered lists (admin queues, dialogs). */
export function PaginationButtons({
  page,
  pages,
  label,
  onPageChange,
  disabled = false,
  total,
  noun,
}: {
  page: number;
  pages: number;
  label: string;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  total?: number;
  noun?: [singular: string, plural: string];
}) {
  if (pages <= 1) return null;
  return (
    <nav className="ui-pagination ui-pager" aria-label={`${label} pages`}>
      <span className="ui-pager-summary">
        Page <strong>{page}</strong> of {pages}
        {total !== undefined && noun ? <> · {total.toLocaleString("en")} {total === 1 ? noun[0] : noun[1]}</> : null}
      </span>
      <div className="ui-pager-controls">
        <button className="ui-pager-step" type="button" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page"><ChevronLeft size={16} aria-hidden="true" /><span>Previous</span></button>
        <ol className="ui-pager-pages">
          {pageWindow(page, pages).map((item, index) => item === "gap"
            ? <li key={`gap-${index}`} className="ui-pager-gap" aria-hidden="true">…</li>
            : <li key={item}><button className="ui-pager-page" type="button" disabled={disabled && item !== page} aria-current={item === page ? "page" : undefined} aria-label={`Page ${item}`} onClick={() => { if (item !== page) onPageChange(item); }}>{item}</button></li>)}
        </ol>
        <button className="ui-pager-step" type="button" disabled={disabled || page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Next page"><span>Next</span><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
    </nav>
  );
}
