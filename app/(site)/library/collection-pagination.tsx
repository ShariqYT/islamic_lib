import { Pagination } from "@/app/ui/pagination";

/** Numbered pagination for collection pages. Extra query parameters (for example a search term) are kept. */
export function CollectionPagination({
  href,
  page,
  pages,
  label,
  params,
  total,
  noun,
}: {
  href: string;
  page: number;
  pages: number;
  label: string;
  params?: Record<string, string | undefined>;
  total?: number;
  noun?: [singular: string, plural: string];
}) {
  return <Pagination href={href} page={page} pages={pages} label={label} params={params} total={total} noun={noun} />;
}
