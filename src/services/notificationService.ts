/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  db, 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  deleteDoc, 
  updateDoc,
  query, 
  orderBy, 
  limit, 
  onSnapshot 
} from '../lib/firebase';
import { AppNotification } from '../types';

const NOTIFICATIONS_COLLECTION = 'notifications';
const READ_KEY_PREFIX = 'vidypath_read_notifications_';

// Initial default announcements if none exist yet in database
const DEFAULT_ANNOUNCEMENTS: AppNotification[] = [
  {
    id: 'notif_cbse_2026_datesheet',
    title: '📢 CBSE Class 10 Board Exam Dates Announced',
    message: 'CBSE has released official guidelines and dates for Class 10 Board Examinations 2026. Review high-yield chapters and download question blueprint.',
    type: 'exam',
    targetAudience: 'all',
    actionUrl: 'sample-papers',
    actionLabel: 'View Question Bank',
    senderName: 'Padhlo Academic Board',
    senderRole: 'owner',
    createdAt: new Date(Date.now() - 3600000 * 24 * 2).toISOString()
  },
  {
    id: 'notif_study_plan_reminder',
    title: '⚡ Daily Revision Habit Builder',
    message: 'Students solving at least 15 practice MCQs every morning achieve a 27% higher retention score in Science & Maths. Keep your streak alive!',
    type: 'reminder',
    targetAudience: 'all',
    actionUrl: 'revision-center',
    actionLabel: 'Start Practice',
    senderName: 'VidyaGuru AI',
    senderRole: 'system',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString()
  },
  {
    id: 'notif_pyq_papers_uploaded',
    title: '📄 New 2025 Board Solved Papers Added',
    message: 'Official marking schemes and step-by-step theorem proofs for Class 10 Mathematics Standard & Basic are now live in the Resource Library.',
    type: 'update',
    targetAudience: 'all',
    actionUrl: 'resources',
    actionLabel: 'Open Resources',
    senderName: 'Principal Academic Lead',
    senderRole: 'teacher',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
  }
];

/**
 * Listen to real-time notifications with local read status tracking
 */
export function subscribeToNotifications(
  userId: string | undefined,
  callback: (notifications: AppNotification[], unreadCount: number) => void
): () => void {
  const readIds = getReadNotificationIds(userId);

  try {
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (snapshot.empty) {
        // Return default announcements
        const mapped = DEFAULT_ANNOUNCEMENTS.map(n => ({
          ...n,
          read: readIds.has(n.id)
        }));
        const unread = mapped.filter(n => !n.read).length;
        callback(mapped, unread);
        return;
      }

      const list: AppNotification[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as AppNotification;
        list.push({
          ...data,
          id: docSnap.id,
          read: readIds.has(docSnap.id)
        });
      });

      const unreadCount = list.filter(n => !n.read).length;
      callback(list, unreadCount);
    }, (error) => {
      console.warn('Real-time notifications listener note:', error.message);
      // Fallback to local default announcements
      const mapped = DEFAULT_ANNOUNCEMENTS.map(n => ({
        ...n,
        read: readIds.has(n.id)
      }));
      callback(mapped, mapped.filter(n => !n.read).length);
    });

    return unsubscribe;
  } catch (err) {
    console.warn('Notification subscription fallback:', err);
    const mapped = DEFAULT_ANNOUNCEMENTS.map(n => ({
      ...n,
      read: readIds.has(n.id)
    }));
    callback(mapped, mapped.filter(n => !n.read).length);
    return () => {};
  }
}

/**
 * Admin: Broadcast a new notification to all students
 */
export async function sendNotification(notification: Omit<AppNotification, 'id' | 'createdAt'>): Promise<AppNotification> {
  const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const createdAt = new Date().toISOString();

  const newRecord: AppNotification = {
    ...notification,
    id,
    createdAt
  };

  try {
    const notifRef = doc(db, NOTIFICATIONS_COLLECTION, id);
    await setDoc(notifRef, newRecord);
  } catch (err: any) {
    console.error('Failed to publish notification to Firestore:', err);
    throw new Error(err.message || 'Failed to send notification');
  }

  // Trigger web notification if permission is granted in browser
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(newRecord.title, {
        body: newRecord.message,
        icon: '/favicon.ico'
      });
    } catch (_) {}
  }

  return newRecord;
}

/**
 * Admin: Update an existing broadcast notification
 */
export async function updateNotification(id: string, updates: Partial<Omit<AppNotification, 'id' | 'createdAt'>>): Promise<void> {
  try {
    const notifRef = doc(db, NOTIFICATIONS_COLLECTION, id);
    await updateDoc(notifRef, updates);
  } catch (err: any) {
    console.error('Failed to update notification:', err);
    throw new Error(err.message || 'Failed to update notification');
  }
}

/**
 * Admin: Delete an existing broadcast notification
 */
export async function deleteNotification(id: string): Promise<void> {
  try {
    const notifRef = doc(db, NOTIFICATIONS_COLLECTION, id);
    await deleteDoc(notifRef);
  } catch (err: any) {
    console.error('Failed to delete notification:', err);
    throw new Error(err.message || 'Failed to delete notification');
  }
}

/**
 * Get read notification IDs from localStorage
 */
function getReadNotificationIds(userId: string | undefined): Set<string> {
  if (typeof window === 'undefined') return new Set();
  const key = `${READ_KEY_PREFIX}${userId || 'guest'}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

/**
 * Mark a single notification as read
 */
export function markNotificationAsRead(id: string, userId: string | undefined) {
  if (typeof window === 'undefined') return;
  const key = `${READ_KEY_PREFIX}${userId || 'guest'}`;
  try {
    const readIds = getReadNotificationIds(userId);
    readIds.add(id);
    localStorage.setItem(key, JSON.stringify(Array.from(readIds)));
  } catch (_) {}
}

/**
 * Mark all notifications as read
 */
export function markAllNotificationsAsRead(notifications: AppNotification[], userId: string | undefined) {
  if (typeof window === 'undefined') return;
  const key = `${READ_KEY_PREFIX}${userId || 'guest'}`;
  try {
    const readIds = getReadNotificationIds(userId);
    notifications.forEach(n => readIds.add(n.id));
    localStorage.setItem(key, JSON.stringify(Array.from(readIds)));
  } catch (_) {}
}

/**
 * Request browser desktop notification permissions
 */
export async function requestBrowserNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }
  return false;
}
