/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { auth } from './firebase';

/**
 * Legacy helper preserved for compatibility; returns minimal non-secret headers.
 */
export function getHackingShieldHeaders(): Record<string, string> {
  return {
    'x-requested-with': 'XMLHttpRequest',
  };
}

async function waitForFirebaseAuthReady(timeoutMs = 1500): Promise<void> {
  try {
    const authWithReady = auth as typeof auth & { authStateReady?: () => Promise<void> };
    if (typeof authWithReady?.authStateReady === 'function') {
      await Promise.race([
        authWithReady.authStateReady(),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    }
  } catch {
    // Ignore Firebase readiness race errors
  }
}

async function resolveClientAuthToken(): Promise<string | null> {
  try {
    if (!auth?.currentUser) {
      await waitForFirebaseAuthReady();
    }
    if (auth?.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) return idToken;
    }
  } catch {
    // Fall back to stored session token if Firebase token retrieval fails
  }
  try {
    const stored = localStorage.getItem('vidypath_session_token');
    if (stored && stored !== 'local-session-token') {
      return stored;
    }
  } catch {
    // Ignore storage access failures
  }
  return null;
}

export async function secureFetch(
  url: RequestInfo | URL,
  options: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(options.headers || {});
  const shieldHeaders = getHackingShieldHeaders();

  Object.entries(shieldHeaders).forEach(([key, value]) => {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  });

  if (!headers.has('Authorization')) {
    const token = await resolveClientAuthToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
      if (token.startsWith('sess_') && !headers.has('x-session-token')) {
        headers.set('x-session-token', token);
      }
    }
  }

  try {
    const storedSess = localStorage.getItem('vidypath_session_token');
    if (storedSess && storedSess.startsWith('sess_') && !headers.has('x-session-token')) {
      headers.set('x-session-token', storedSess);
    }
    const customKey = localStorage.getItem('vidypath_user_gemini_key');
    if (customKey && customKey.trim().startsWith('AIza') && !headers.has('x-user-gemini-key')) {
      headers.set('x-user-gemini-key', customKey.trim());
    }
  } catch {
    // Ignore storage access failures
  }

  const res = await fetch(url, {
    ...options,
    credentials: options.credentials || 'include',
    headers,
  });

  if (res.status === 401 && auth?.currentUser) {
    try {
      const freshToken = await auth.currentUser.getIdToken(true);
      if (freshToken) {
        headers.set('Authorization', `Bearer ${freshToken}`);
        return fetch(url, {
          ...options,
          credentials: options.credentials || 'include',
          headers,
        });
      }
    } catch {
      // Return original 401 response if forced refresh fails
    }
  }

  return res;
}
