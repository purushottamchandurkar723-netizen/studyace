/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { loadItem, saveItem } from './utils';
import { auth, db } from './firebase';
import { doc, setDoc } from 'firebase/firestore';

export interface StreakData {
  count: number;
  lastActiveDate: string; // ISO date string 'YYYY-MM-DD'
  lastCelebratedDate?: string; // Date string when celebration was last displayed
}

/**
 * Returns current date in standardized 'YYYY-MM-DD' format using local timezone
 */
export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses any date string (ISO or toDateString) into a normalized Date object at 00:00:00
 */
function parseDateNormalized(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return null;
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

/**
 * Calculates calendar day difference (d2 - d1)
 */
export function getCalendarDayDiff(fromDateStr?: string | null, toDateStr?: string | null): number {
  const d1 = parseDateNormalized(fromDateStr);
  const d2 = parseDateNormalized(toDateStr);
  if (!d1 || !d2) return 999;
  const diffMs = d2.getTime() - d1.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates the current status of the streak for today without modifying state
 */
export function getStreakStatus(): {
  streak: StreakData;
  activeToday: boolean;
  isBroken: boolean;
  currentCount: number;
} {
  const saved = loadItem<StreakData | null>('vidypath_streak_v1', null);
  const todayStr = getTodayDateString();

  if (!saved || !saved.lastActiveDate) {
    return {
      streak: { count: 0, lastActiveDate: '' },
      activeToday: false,
      isBroken: false,
      currentCount: 0
    };
  }

  const diffDays = getCalendarDayDiff(saved.lastActiveDate, todayStr);

  if (diffDays === 0) {
    // Already extended today
    return {
      streak: saved,
      activeToday: true,
      isBroken: false,
      currentCount: saved.count || 1
    };
  } else if (diffDays === 1) {
    // Active yesterday, pending today's study activity
    return {
      streak: saved,
      activeToday: false,
      isBroken: false,
      currentCount: saved.count || 1
    };
  } else {
    // Missed at least one consecutive day - streak has lapsed
    return {
      streak: saved,
      activeToday: false,
      isBroken: true,
      currentCount: 0 // Reset visual count until they complete today's activity
    };
  }
}

export interface ActivityResult {
  streak: StreakData;
  justExtended: boolean;
  alreadyExtendedToday: boolean;
  newCount: number;
  message: string;
}

/**
 * Records completion of an educational activity (quiz, test, or question bank practice).
 * Rules:
 * 1. Only extends once per calendar day.
 * 2. If yesterday was active (diffDays === 1), streak extends by +1.
 * 3. If a consecutive day was missed (diffDays > 1) or first time, streak restarts from 1.
 * 4. Only notifies and displays celebrations on the exact activity that triggered extension.
 */
export function recordStudyActivity(
  source: 'quiz' | 'test' | 'qbank' | 'practice',
  showToast?: (msg: string) => void
): ActivityResult {
  const todayStr = getTodayDateString();
  const saved = loadItem<StreakData | null>('vidypath_streak_v1', null);

  let newCount = 1;
  let justExtended = false;
  let alreadyExtendedToday = false;
  let message = '';

  if (!saved || !saved.lastActiveDate) {
    // First time ever
    newCount = 1;
    justExtended = true;
    message = '🔥 Day 1 streak started! Great job completing your first study session.';
  } else {
    const diffDays = getCalendarDayDiff(saved.lastActiveDate, todayStr);

    if (diffDays === 0) {
      // Already active today! Don't increment and don't re-celebrate
      alreadyExtendedToday = true;
      return {
        streak: saved,
        justExtended: false,
        alreadyExtendedToday: true,
        newCount: saved.count || 1,
        message: 'Streak already preserved for today.'
      };
    } else if (diffDays === 1) {
      // Active yesterday -> consecutive extension!
      newCount = (saved.count || 0) + 1;
      justExtended = true;
      message = `🔥 Awesome! Your study streak has extended to ${newCount} days!`;
    } else {
      // Missed consecutive day(s) -> restart from 1 as requested
      newCount = 1;
      justExtended = true;
      message = '🔥 New study streak started! Day 1 completed today.';
    }
  }

  const updatedStreak: StreakData = {
    count: newCount,
    lastActiveDate: todayStr,
    lastCelebratedDate: todayStr
  };

  saveItem('vidypath_streak_v1', updatedStreak);

  // Sync to Firestore quietly if user is logged in
  const currentUser = auth?.currentUser;
  if (currentUser) {
    setDoc(doc(db, 'users', currentUser.uid), {
      streak: updatedStreak
    }, { merge: true }).catch(() => {
      // Handled silently by offline fallback
    });
  }

  // Notify user once on streak extension
  if (justExtended && showToast) {
    showToast(message);
  }

  // Dispatch custom window event so open components (Home, etc.) can update immediately
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('vidypath-streak-updated', {
      detail: { updatedStreak, justExtended, source }
    }));
  }

  return {
    streak: updatedStreak,
    justExtended,
    alreadyExtendedToday,
    newCount,
    message
  };
}
