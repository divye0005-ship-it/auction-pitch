export const QUOTA_FRIENDLY_MESSAGE =
  "This game is free to play and today's live server limit has been reached. Support us so we can keep multiplayer fast and free for everyone!";

const QUOTA_ERROR_PATTERN =
  /quota|resource_exhausted|free daily read|free daily write|project_number|firestore\.googleapis\.com|enable billing|rate.?limit|too many requests|429/i;

const TECHNICAL_ERROR_PATTERN =
  /project_number|firestore\.googleapis\.com|firebase|firebaseerror|authinfo|operationtype|\{"error":|missing or insufficient permissions|permission-denied|unavailable|deadline-exceeded|internal error|failed-precondition/i;

export function isQuotaExceededError(err: unknown): boolean {
  const raw =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : String(err || '');

  return QUOTA_ERROR_PATTERN.test(raw);
}

export function sanitizeUserError(
  err: unknown,
  fallback = 'Something went wrong. Please try again in a moment.'
): { message: string; isQuota: boolean } {
  const raw =
    typeof err === 'string'
      ? err.trim()
      : err instanceof Error
        ? err.message.trim()
        : err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '').trim()
          : '';

  if (QUOTA_ERROR_PATTERN.test(raw)) {
    return {
      message: QUOTA_FRIENDLY_MESSAGE,
      isQuota: true,
    };
  }

  if (!raw) {
    return { message: fallback, isQuota: false };
  }

  // Never leak Firebase project IDs, raw JSON diagnostics, or stack/service details to end users
  if (TECHNICAL_ERROR_PATTERN.test(raw) || raw.length > 220) {
    return { message: fallback, isQuota: false };
  }

  return { message: raw, isQuota: false };
}
