/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { auth } from "./firebase";
import { enqueueCloudSync } from "../services/cloudSync";
import { secureFetch } from "./hackingShield";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function loadItem<T>(key: string, defaultValue: T): T {
  try {
    // Determine user-scoped key if logged in
    const currentUser = auth?.currentUser;
    const scopedKey = currentUser ? `${currentUser.uid}_${key}` : `guest_${key}`;
    
    let saved = localStorage.getItem(scopedKey);
    
    // Fallback logic for graceful transition
    if (saved === null) {
      // Check legacy global key (for upgrading local-only guest user logs)
      const legacySaved = localStorage.getItem(key);
      if (legacySaved !== null) {
        // If a student just signed in, migrate their guest history to their account namespace
        if (currentUser) {
          localStorage.setItem(scopedKey, legacySaved);
        }
        saved = legacySaved;
      }
    }
    
    return saved ? JSON.parse(saved) : defaultValue;
  } catch (e) {
    return defaultValue;
  }
}

export function saveItem<T>(key: string, value: T): void {
  try {
    const currentUser = auth?.currentUser;
    const scopedKey = currentUser ? `${currentUser.uid}_${key}` : `guest_${key}`;
    
    localStorage.setItem(scopedKey, JSON.stringify(value));

    // Quietly schedule background cloud synchronization if authenticated
    if (currentUser) {
      enqueueCloudSync(currentUser.uid, key, value);
    }
  } catch (e) {
    console.error('localStorage write failed:', e);
  }
}

export function normalizeAnswer(val: string): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?]$/g, '');
}

export function isAnswerCorrect(selected: string | string[], correct: string | string[]): boolean {
  const sel = Array.isArray(selected) ? selected : [selected];
  const cor = Array.isArray(correct) ? correct : [correct];
  if (sel.length !== cor.length) return false;
  const s1 = [...sel].map(normalizeAnswer).sort();
  const s2 = [...cor].map(normalizeAnswer).sort();
  return s1.every((v, i) => v === s2[i]);
}

/**
 * Safely parses JSON response from API routes, providing clear descriptive errors
 * for timeouts, network failures, authorization errors, and non-JSON responses.
 */
export async function safeFetchJson<T = any>(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = 25000
): Promise<T> {
  const controller = !init?.signal ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;

  let response: Response;
  try {
    response = await secureFetch(input, {
      ...init,
      signal: init?.signal || controller?.signal,
    });
  } catch (err: any) {
    if (timer) clearTimeout(timer);
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. The server took too long to respond—please try again.');
    }
    throw new Error('Network connection error: unable to reach the server. Check your internet connection.');
  } finally {
    if (timer) clearTimeout(timer);
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  let data: any = null;
  let textBody = '';

  if (isJson) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    try {
      textBody = await response.text();
    } catch {
      textBody = '';
    }
  }

  if (!response.ok) {
    if (data && (data.error || data.message)) {
      throw new Error(data.error || data.message);
    }
    if (response.status === 401) {
      throw new Error('Authentication required. Please sign in to continue.');
    }
    if (response.status === 429) {
      throw new Error('Rate limit or AI quota exceeded. Please wait a moment and try again.');
    }
    if (response.status === 504) {
      throw new Error('Server timed out waiting for AI response. Please retry with a shorter request.');
    }
    if (!isJson) {
      const preview = textBody.slice(0, 120).replace(/<[^>]*>?/gm, '').trim();
      throw new Error(
        `Server returned non-JSON response (${response.status}): ${preview || 'Ensure Vercel API serverless functions are active.'}`
      );
    }
    throw new Error(`Server error (${response.status})`);
  }

  if (!isJson || data === null) {
    throw new Error(
      `Expected JSON response from server, but received ${contentType || 'non-JSON'}. Ensure Vercel serverless API routes are deployed properly.`
    );
  }

  return data as T;
}

