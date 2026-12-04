import React, { ComponentType, LazyExoticComponent } from 'react';

const CHUNK_RELOAD_KEY = 'auctionpitch_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function safeGetItem(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetItem(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in private browsing or restricted iframes
  }
}

export function safeRemoveItem(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    message
  );
}

/**
 * Triggers a single guarded reload when a stale deployment chunk fails to fetch.
 */
export function triggerGuardedChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const lastReload = parseInt(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0', 10);
    const now = Date.now();
    if (!Number.isNaN(lastReload) && now - lastReload < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

/**
 * Drop-in replacement for React.lazy that automatically recovers from stale
 * deployment chunk mismatches on Vercel/CDNs instead of crashing the page.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await factory();
    } catch (error) {
      if (isChunkLoadError(error)) {
        // Retry once after a brief pause before triggering a guarded reload
        try {
          await new Promise((resolve) => setTimeout(resolve, 400));
          return await factory();
        } catch (retryError) {
          if (triggerGuardedChunkReload()) {
            // Keep Suspense pending while browser reloads fresh assets
            return new Promise<{ default: T }>(() => {});
          }
          throw retryError;
        }
      }
      throw error;
    }
  });
}
