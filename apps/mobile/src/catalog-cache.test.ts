// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => { vi.resetModules(); localStorage.clear(); });
describe('public catalog cache', () => {
  it('deduplicates concurrent requests and serves fresh results without another call', async () => {
    const { cachedCatalogRequest } = await import('./catalog-cache');
    let resolve!: (value: { items: number[] }) => void;
    const load = vi.fn(() => new Promise<{ items: number[] }>((done) => { resolve = done; }));
    const a = cachedCatalogRequest('feed', load, { ttlMs: 10000 });
    const b = cachedCatalogRequest('feed', load, { ttlMs: 10000 });
    expect(load).toHaveBeenCalledTimes(1);
    resolve({ items: [1] });
    expect(await a).toEqual({ items: [1] }); expect(await b).toEqual({ items: [1] });
    expect(await cachedCatalogRequest('feed', load, { ttlMs: 10000 })).toEqual({ items: [1] });
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('refreshes fresh entries on demand and deduplicates other readers during refresh', async () => {
    const { cachedCatalogRequest } = await import('./catalog-cache');
    await cachedCatalogRequest('feed', async () => ({ value: 1 }), { ttlMs: 10000 });
    let resolve!: (value: { value: number }) => void;
    const load = vi.fn(() => new Promise<{ value: number }>((done) => { resolve = done; }));
    const a = cachedCatalogRequest('feed', load, { ttlMs: 10000, forceRefresh: true });
    const b = cachedCatalogRequest('feed', load, { ttlMs: 10000 });
    resolve({ value: 2 });
    expect(await a).toEqual({ value: 2 }); expect(await b).toEqual({ value: 2 });
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('uses stale public content on failure but does not persist private searches', async () => {
    const { cachedCatalogRequest } = await import('./catalog-cache');
    await cachedCatalogRequest('public', async () => ({ value: 1 }), { ttlMs: 0, staleMs: 60000 });
    expect(await cachedCatalogRequest('public', async () => { throw Error('offline'); }, { ttlMs: 1000 })).toEqual({ value: 1 });
    await cachedCatalogRequest('search:sensitive', async () => ({ value: 2 }), { ttlMs: 1000, persist: false });
    expect(localStorage.getItem('islamiclib.mobile.catalog-cache.v1')).not.toContain('sensitive');
  });
});
