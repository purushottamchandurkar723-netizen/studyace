import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  setPersistence, 
  browserLocalPersistence, 
  browserSessionPersistence, 
  indexedDBLocalPersistence 
} from 'firebase/auth';
import { getFirestore, doc as fsDoc, collection as fsCollection, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Enable browser local persistence defensively to guarantee session retention across refreshes & redirects
try {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('[Firebase Auth] browserLocalPersistence notice, trying fallback:', err?.message || err);
    setPersistence(auth, indexedDBLocalPersistence).catch(() => {});
  });
} catch (err) {
  console.warn('[Firebase Auth] Persistence initialization warning:', err);
}

// Export all Firestore helpers to guarantee they are bound to the exact same module registry
export {
  getDocs,
  query,
  writeBatch,
  setDoc,
  updateDoc,
  serverTimestamp,
  addDoc,
  orderBy,
  limit,
  onSnapshot,
  deleteDoc,
  getDoc,
  where
} from 'firebase/firestore';

// Export all Auth helpers and classes to ensure matching imports
export { initializeApp } from 'firebase/app';
export { getAuth } from 'firebase/auth';
export {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  GoogleAuthProvider,
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  getRedirectResult,
  sendEmailVerification,
  deleteUser
} from 'firebase/auth';

export type { User } from 'firebase/auth';

// Validate connection with defensive fallback
async function testConnection() {
  try {
    if (!db) {
      return;
    }
    await getDocFromServer(fsDoc(db, 'test', 'connection'));
    if (import.meta.env.DEV) {
      console.log('Firebase connected successfully');
    }
  } catch (error: any) {
    const isPermissionError = error && (
      error.code === 'permission-denied' || 
      (error.message && (
        error.message.toLowerCase().includes('permission') || 
        error.message.toLowerCase().includes('insufficient')
      ))
    );

    if (isPermissionError) {
      if (import.meta.env.DEV) {
        console.log('Firebase initialized successfully: Firestore API is accessible & secured by rules.');
      }
    } else if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firebase: The client is offline.");
    } else if (import.meta.env.DEV) {
      console.error("Firebase startup connection validation failed:", error);
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
    },
    operationType,
    path
  };
  if (import.meta.env.DEV) {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

export const collection = fsCollection;
export const doc = fsDoc;

