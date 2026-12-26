import type { LanguageId } from '../shared/types';
import { BUILTIN_PRO_LANGUAGES, PRO_PACK_LANGUAGES } from './runtimeManager';

export const PRO_LIFETIME_UNLOCK_KEY = 'pro_lifetime_unlock';

/**
 * Allows testing all Pro languages (.jsx, .tsx, .ts, .lua, .pl, .awk) locally
 * without completing an in-app purchase. Set VITE_ENABLE_LOCAL_PREVIEW_MODE=false
 * to enforce the pro_lifetime_unlock gate strictly.
 */
export const ENABLE_LOCAL_PREVIEW_MODE =
  (import.meta.env.VITE_ENABLE_LOCAL_PREVIEW_MODE as string | undefined)?.toLowerCase() !==
  'false';

export function isProGatedLanguage(language: LanguageId): boolean {
  return BUILTIN_PRO_LANGUAGES.has(language) || PRO_PACK_LANGUAGES.has(language);
}

export function loadProLifetimeUnlock(): boolean {
  try {
    return localStorage.getItem(PRO_LIFETIME_UNLOCK_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveProLifetimeUnlock(unlocked: boolean): void {
  try {
    if (unlocked) {
      localStorage.setItem(PRO_LIFETIME_UNLOCK_KEY, 'true');
    } else {
      localStorage.removeItem(PRO_LIFETIME_UNLOCK_KEY);
    }
  } catch {
    // Ignore storage write errors.
  }
}

export function hasProAccess(proLifetimeUnlocked: boolean): boolean {
  return ENABLE_LOCAL_PREVIEW_MODE || proLifetimeUnlocked;
}
