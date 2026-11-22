/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const DB_NAME = 'vidypath_files_db';
const STORE_NAME = 'resource_files';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export interface StoredFileData {
  id: string;
  fileData: string; // Base64 data URL
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

/**
 * Save file data URL in IndexedDB
 */
export async function saveFileBlob(
  id: string, 
  fileData: string, 
  fileName: string, 
  mimeType: string,
  sizeBytes: number
): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredFileData = {
        id,
        fileData,
        fileName,
        mimeType,
        sizeBytes,
        uploadedAt: new Date().toISOString()
      };
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('[FileStorage] IndexedDB save warning:', err);
  }
}

/**
 * Retrieve file data URL from IndexedDB
 */
export async function getFileBlob(id: string): Promise<StoredFileData | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('[FileStorage] IndexedDB retrieve warning:', err);
    return null;
  }
}

/**
 * Delete file from IndexedDB
 */
export async function deleteFileBlob(id: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('[FileStorage] IndexedDB delete warning:', err);
  }
}

export function isSafeResourceUrl(urlOrData: string): boolean {
  const trimmed = String(urlOrData || '').trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return false;
  }
  if (lower.startsWith('data:')) {
    return (
      lower.startsWith('data:application/pdf') ||
      lower.startsWith('data:image/png') ||
      lower.startsWith('data:image/jpeg') ||
      lower.startsWith('data:image/jpg') ||
      lower.startsWith('data:image/webp') ||
      lower.startsWith('data:image/gif')
    );
  }
  return (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('blob:') ||
    lower.startsWith('/')
  );
}

/**
 * Helper to download any safe data URL or URL directly as a file
 */
export function downloadFile(urlOrData: string, fileName: string): void {
  if (!isSafeResourceUrl(urlOrData)) {
    throw new Error('Blocked unsafe file type or URL scheme.');
  }
  try {
    const a = document.createElement('a');
    a.href = urlOrData;
    a.download = fileName || 'vidypath_resource';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (err) {
    console.error('Download error:', err);
    window.open(urlOrData, '_blank', 'noopener,noreferrer');
  }
}

/**
 * Helper to format bytes to human-readable format
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
