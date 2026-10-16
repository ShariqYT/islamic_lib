import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Previous/next pagination for collection pages. Extra query parameters (for example a search term) are kept. */
export function CollectionPagination({
  href,
  page,
  pages,
  label,
  params,
  previousLabel = "Previous",
  nextLabel = "Next",
}: {
  href: string;
  page: number;
  pages: number;
  label: string;
  params?: Record<string, string | undefined>;
  previousLabel?: string;
  nextLabel?: string;
}) {
  if (pages <= 1) return null;

  function pageHref(target: number) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) if (value) search.set(key, value);
    search.set("page", String(target));
    return `${href}?${search.toString()}`;
  }

  return (
    <nav className="ui-pagination collection-pagination" aria-label={`${label} pages`}>
      <span>Page <strong>{page}</strong> of {pages}</span>
      <div className="ui-pagination-controls">
        {page > 1
          ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={pageHref(page - 1)}><ChevronLeft size={15} aria-hidden="true" /> {previousLabel}</Link>
          : <span className="ui-btn ui-btn-secondary ui-btn-sm" aria-disabled="true"><ChevronLeft size={15} aria-hidden="true" /> {previousLabel}</span>}
        {page < pages
          ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={pageHref(page + 1)}>{nextLabel} <ChevronRight size={15} aria-hidden="true" /></Link>
          : <span className="ui-btn ui-btn-secondary ui-btn-sm" aria-disabled="true">{nextLabel} <ChevronRight size={15} aria-hidden="true" /></span>}
      </div>
    </nav>
  );
}
