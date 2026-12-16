/** Keep the unpaginated trending feed URL identical across clients for CDN reuse. */
export function catalogDiscoveryQuery(kind: string, page: number): string {
  return kind === 'trending' ? 'limit=24' : `page=${page}&limit=24`;
}
