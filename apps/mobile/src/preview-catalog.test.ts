import { describe, expect, it } from 'vitest';
import { isPublicCatalogRead } from '../../desktop/src/services/catalog-access';

describe('browser preview catalog access', () => {
  it('uses anonymous access only for public catalog reads', () => {
    for (const path of ['/api/catalog/tracks?q=hello', '/api/catalog/tracks/recording/lyrics', '/api/catalog/trending?limit=5', '/api/catalog/detail/track/recording', '/api/catalog/public-playlists/abc']) expect(isPublicCatalogRead('GET', path)).toBe(true);
    for (const path of ['/api/catalog/tracks/recording/media', '/api/catalog/tracks/recording/download', '/api/library/favorites', '/api/auth/csrf']) expect(isPublicCatalogRead('GET', path)).toBe(false);
    expect(isPublicCatalogRead('POST', '/api/catalog/tracks')).toBe(false);
  });
});
