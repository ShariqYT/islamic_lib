/** Find the most specific visible destination, so nested links don't both claim the current page. */
export function activeWorkspaceHref(pathname: string, hrefs: readonly string[], exactOnly: readonly string[] = []): string | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  return hrefs.filter((href) => path === href || (!exactOnly.includes(href) && path.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}
