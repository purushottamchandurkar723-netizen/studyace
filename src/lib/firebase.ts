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
  sendEmailVerification
} from 'firebase/auth';

export type { User } from 'firebase/auth';

// Validate connection with defensive fallback
async function testConnection() {
  try {
    if (!db) {
      console.error('Firestore Database service is not available during startup');
      return;
    }
    await getDocFromServer(fsDoc(db, 'test', 'connection'));
    console.log('Firebase connected successfully');
  } catch (error: any) {
    const isPermissionError = error && (
      error.code === 'permission-denied' || 
      (error.message && (
        error.message.toLowerCase().includes('permission') || 
        error.message.toLowerCase().includes('insufficient')
      ))
    );

    if (isPermissionError) {
      console.log('Firebase initialized successfully: Firestore API is accessible & secured by rules.');
    } else if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firebase: The client is offline.");
    } else {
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
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}


export const collection = (...args: any[]) => {
  if ((window as any).TEST_MODE && args.length >= 2 && typeof args[1] === 'string') {
    if (args[1] === 'liveClasses' || args[1] === 'content' || args[1] === 'users') {
      args[1] = 'sandbox_' + args[1];
    }
  }
  return (fsCollection as any)(...args);
};

export const doc = (...args: any[]) => {
  if ((window as any).TEST_MODE && args.length >= 2 && typeof args[1] === 'string') {
    if (args[1] === 'liveClasses' || args[1] === 'content' || args[1] === 'users') {
      args[1] = 'sandbox_' + args[1];
    }
  }
  return (fsDoc as any)(...args);
};
