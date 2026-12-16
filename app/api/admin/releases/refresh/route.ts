import { revalidateTag } from 'next/cache';
import { apiErrorResponse } from '@/lib/api/errors';
import { requirePermission } from '@/lib/auth/require-permission';
import { sameOriginFailureResponse } from '@/lib/auth/same-origin';
import { RELEASE_CACHE_TAG } from '@/lib/releases';

/** Invalidate release metadata after publishing, without exposing a public purge. */
export async function POST(request: Request) {
  try {
    const origin = sameOriginFailureResponse(request);
    if (origin) return origin;
    await requirePermission('catalog:manage', request);
    revalidateTag(RELEASE_CACHE_TAG, { expire: 0 });
    return Response.json({ refreshed: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return apiErrorResponse(error, 'Could not refresh release information.');
  }
}
