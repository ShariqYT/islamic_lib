import { describe, expect, it } from 'vitest';
import { catalogDiscoveryQuery } from './catalog-discovery-query';

describe('discovery cache keys', () => {
  it('uses the same unpaginated trending query as desktop', () => {
    expect(catalogDiscoveryQuery('trending', 1)).toBe('limit=24');
    expect(catalogDiscoveryQuery('trending', 4)).toBe('limit=24');
  });
  it('keeps pagination for paginated feeds', () => {
    expect(catalogDiscoveryQuery('new-releases', 2)).toBe('page=2&limit=24');
    expect(catalogDiscoveryQuery('public-playlists', 3)).toBe('page=3&limit=24');
  });
});
