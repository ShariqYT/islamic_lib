import Link from "next/link";

export function CollectionPagination({
  href,
  page,
  pages,
  label,
}: {
  href: string;
  page: number;
  pages: number;
  label: string;
}) {
  if (pages <= 1) return null;

  return (
    <nav className="history-pagination" aria-label={`${label} pages`}>
      {page > 1 ? <Link className="button button-outline" href={`${href}?page=${page - 1}`}>← Previous</Link> : <span />}
      <span>Page {page} of {pages}</span>
      {page < pages ? <Link className="button button-outline" href={`${href}?page=${page + 1}`}>Next →</Link> : <span />}
    </nav>
  );
}
