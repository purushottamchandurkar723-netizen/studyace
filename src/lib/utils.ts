/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { auth } from "./firebase";
import { enqueueCloudSync } from "../services/cloudSync";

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
 * if the server returned HTML (e.g. 404/502/SPA fallback) instead of JSON.
 */
export async function safeFetchJson<T = any>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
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
    if (!isJson) {
      // Returned HTML or non-JSON (e.g., 404 from static host or 502 Bad Gateway)
      const preview = textBody.slice(0, 100).replace(/<[^>]*>?/gm, '').trim();
      throw new Error(`Server returned non-JSON response (${response.status}): ${preview || 'Ensure backend API functions are running.'}`);
    }
    throw new Error(`Server error (${response.status})`);
  }

  if (!isJson || data === null) {
    throw new Error(`Expected JSON response from server, but received ${contentType || 'non-JSON'}. If deployed statically, ensure serverless API functions are enabled.`);
  }

  return data as T;
}

