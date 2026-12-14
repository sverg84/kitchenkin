import "server-only";

import { DEMO_READ_ONLY_MESSAGE, isDemoMode } from "@kk/shared";

import { ForbiddenError } from "./auth/errors";

/**
 * Defense in depth for the read-only demo: `apps/web/src/proxy.ts` already
 * rejects writes, but every mutation (and therefore every Bedrock call and
 * image upload) also refuses here.
 */
export function assertWritable(): void {
  if (isDemoMode()) {
    throw new ForbiddenError(DEMO_READ_ONLY_MESSAGE);
  }
}
