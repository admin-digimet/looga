import { createDesignSystemResponse } from '../../../lib/experience/design-system-preview';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request): Response {
  return createDesignSystemResponse(request, {
    mode: process.env.NODE_ENV,
    enabled: process.env.LOOGA_EXP_PREVIEW_ENABLED,
  });
}
