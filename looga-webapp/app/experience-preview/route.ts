import { createExperiencePreviewResponse } from '../../lib/experience/foundation';

// Route Handler instead of page.tsx: the live root layout/providers/analytics
// must not be mounted by the EXP sandbox.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request): Response {
  return createExperiencePreviewResponse(request, {
    mode: process.env.NODE_ENV,
    enabled: process.env.LOOGA_EXP_PREVIEW_ENABLED,
  });
}
