import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { 
  auth, 
  db,
  doc, 
  getDoc,
  setDoc, 
  serverTimestamp, 
  onSnapshot,
  onAuthStateChanged, 
  signInWithPopup, 
  signInWithRedirect,
  GoogleAuthProvider, 
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  getRedirectResult
} from '../lib/firebase';
import type { User } from '../lib/firebase';
import { pushGuestToCloud, pullCloudSync } from '../services/cloudSync';
import type { ResourceTier } from '../types';

export interface StudentProfile {
  name: string;
  class: string;
  school?: string;
  photoURL?: string;
  level: string;
  time: number;
  secondLanguage: string;
  streak?: { count: number; lastActiveDate: string };
  role?: 'student' | 'teacher' | 'owner' | 'tester';
  plan?: 'free' | 'premium' | 'pro' | 'infinity';
  batchId?: string;
  batchName?: string;
  batchTier?: 'basic' | 'standard' | 'advanced';
  batchEnrolledAt?: string;
  batchExpiresAt?: string;
  lastPaymentId?: string;
  billingCycle?: 'monthly' | 'quarterly' | 'annual';
  planExpiresAt?: string;
  isOnboarded?: boolean;
}

export function getUserTier(profile: StudentProfile | null): ResourceTier {
  if (!profile) return 'free';
  if (profile.role === 'owner' || profile.role === 'teacher') return 'infinity';
  if (profile.plan === 'infinity') return 'infinity';
  if (profile.plan === 'pro' || profile.plan === 'premium') return 'pro';
  return 'free';
}

export function canAccessResource(userTier: ResourceTier, requiredTier: ResourceTier): boolean {
  if (requiredTier === 'free') return true;
  if (requiredTier === 'pro') return userTier === 'pro' || userTier === 'infinity';
  if (requiredTier === 'infinity') return userTier === 'infinity';
  return true;
}

export const OWNER_EMAILS = [
  'purushottamchandurkar723@gmail.com',
  'prasadchandurkar5@gmail.com',
  'dustf154@gmail.com'
];

const SESSION_STORAGE_KEY = 'vidypath_auth_session';
const USERS_STORAGE_KEY = 'vidypath_registered_users';

interface StoredSession {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  providerId: 'google' | 'password' | 'local';
  profile: StudentProfile;
  updatedAt: number;
}

interface StoredAccount {
  uid: string;
  email: string;
  password?: string;
  displayName: string;
  photoURL?: string;
  provider: 'google' | 'password' | 'local';
  profile: StudentProfile;
  createdAt: string;
}

function getStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.uid === 'string') {
      return parsed;
    }
  } catch (e) {
    console.warn('[AuthContext] Failed to parse local session:', e);
  }
  return null;
}

function saveStoredSession(session: StoredSession | null) {
  try {
    if (session) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch (e) {
    console.warn('[AuthContext] Failed to save local session:', e);
  }
}

function getStoredAccounts(): Record<string, StoredAccount> {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch (e) {
    return {};
  }
}

function saveStoredAccount(account: StoredAccount) {
  try {
    const accounts = getStoredAccounts();
    const key = (account.email || account.uid).toLowerCase();
    accounts[key] = account;
    accounts[account.uid] = account;
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
  } catch (e) {
    console.warn('[AuthContext] Failed to persist account locally:', e);
  }
}

export function createCompatibleUser(data: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null }): User {
  return {
    uid: data.uid,
    email: data.email || null,
    displayName: data.displayName || null,
    photoURL: data.photoURL || null,
    emailVerified: true,
    isAnonymous: false,
    metadata: {} as any,
    providerData: [],
    refreshToken: '',
    tenantId: null,
    delete: async () => {},
    getIdToken: async () => 'local-session-token',
    getIdTokenResult: async () => ({ token: 'local-session-token' } as any),
    reload: async () => {},
    toJSON: () => data,
    phoneNumber: null,
    providerId: 'firebase',
  } as unknown as User;
}

interface AuthContextType {
  user: User | null;
  profile: StudentProfile | null;
  loading: boolean;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  signIn: (useRedirect?: boolean) => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    email: string, 
    password: string, 
    name: string, 
    classVal: string, 
    schoolVal?: string, 
    photoURL?: string
  ) => Promise<void>;
  quickDemoLogin: (email?: string, name?: string) => Promise<void>;
  updateProfileCustom: (updates: Partial<StudentProfile>) => Promise<void>;
  logout: () => Promise<void>;
  selectedClass: string;
  setSelectedClass: (cls: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Synchronous rehydration: instantly load cached session to eliminate blank/guest flash on refresh
  const initialSession = getStoredSession();

  const [user, setUser] = useState<User | null>(() => {
    return initialSession ? createCompatibleUser(initialSession) : null;
  });

  const [profile, setProfile] = useState<StudentProfile | null>(() => {
    return initialSession ? initialSession.profile : null;
  });

  const [loading, setLoading] = useState<boolean>(() => !initialSession);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const isLoggingOut = useRef(false);
  const syncInProgress = useRef<Map<string, Promise<StudentProfile>>>(new Map());

  const [selectedClass, setSelectedClassInternal] = useState<string>(() => {
    try {
      if (initialSession?.profile?.class) {
        return initialSession.profile.class;
      }
      return localStorage.getItem('vidypath_selected_class') || 'CBSE Class 10';
    } catch {
      return 'CBSE Class 10';
    }
  });

  useEffect(() => {
    if (profile?.class) {
      setSelectedClassInternal(profile.class);
      try {
        localStorage.setItem('vidypath_selected_class', profile.class);
      } catch (err) {}
    }
  }, [profile?.class]);

  const setSelectedClass = async (cls: string) => {
    setSelectedClassInternal(cls);
    try {
      localStorage.setItem('vidypath_selected_class', cls);
    } catch (err) {}
    
    if (user && profile) {
      try {
        await updateProfileCustom({ class: cls });
      } catch (err) {
        console.error("Failed to update profile class in Cloud:", err);
      }
    }
  };

  /**
   * Core helper that ensures a user profile exists in both Firestore and the server database,
   * while synchronizing local and server session stores.
   * - If user profile exists: loads existing profile (preserves student progress, role, plan, and streak).
   * - If first-time user: creates new profile using verified Google identity across both databases.
   * - Merges and persists to both Firestore and backend database (/api/auth/register).
   * - Avoids race conditions between signIn() and onAuthStateChanged via in-flight promise caching.
   */
  const syncAndEnsureUserProfile = async (u: User, preferredClass?: string): Promise<StudentProfile> => {
    if (!u || !u.uid) {
      throw new Error("Invalid authenticated user details received.");
    }

    if (syncInProgress.current.has(u.uid)) {
      return syncInProgress.current.get(u.uid)!;
    }

    const syncPromise = (async () => {
      const cleanEmail = (u.email || '').toLowerCase().trim();
      const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);
      const userRef = doc(db, 'users', u.uid);

      const verifiedName = (u.displayName || cleanEmail.split('@')[0] || 'Bright Scholar').trim().slice(0, 120);
      const verifiedPhoto = (u.photoURL || '').slice(0, 1000);
      const verifiedClass = (preferredClass || selectedClass || 'CBSE Class 10').slice(0, 60);

      let resolvedProfile: StudentProfile = {
        name: verifiedName,
        class: verifiedClass,
        school: '',
        photoURL: verifiedPhoto,
        level: 'average',
        time: 60,
        secondLanguage: 'hindi',
        streak: { count: 0, lastActiveDate: '' },
        role: isOwnerEmail ? 'owner' : 'student',
        plan: 'free',
        isOnboarded: true
      };

      let docExisted = false;

      // 1. Check if user profile already exists in Firestore
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          docExisted = true;
          const existingData = snap.data() as StudentProfile;
          if (isOwnerEmail && existingData.role !== 'owner') {
            existingData.role = 'owner';
          }
          resolvedProfile = { ...resolvedProfile, ...existingData };
        }
      } catch (readErr: any) {
        console.warn('[AuthContext] Firestore read notice for UID:', u.uid, readErr?.code || readErr?.message);
      }

      // 2. Persist to server backend database (/api/auth/register -> data/users.json)
      try {
        const regRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: u.uid,
            email: cleanEmail,
            name: resolvedProfile.name,
            classVal: resolvedProfile.class,
            schoolVal: resolvedProfile.school,
            photoURL: resolvedProfile.photoURL,
            role: resolvedProfile.role
          })
        });
        if (regRes.ok) {
          const regData = await regRes.json();
          if (regData.profile) {
            resolvedProfile = { ...resolvedProfile, ...regData.profile };
          }
          if (regData.token) {
            try {
              localStorage.setItem('vidypath_session_token', regData.token);
            } catch (e) {}
          }
        }
      } catch (srvErr: any) {
        console.warn('[AuthContext] Server session sync notice:', srvErr?.message);
      }

      // 3. Persist / update Firestore document with merge: true
      try {
        const payload: Record<string, any> = {
          ...resolvedProfile,
          email: cleanEmail,
          updatedAt: serverTimestamp()
        };
        if (!docExisted) {
          payload.createdAt = serverTimestamp();
        }
        await setDoc(userRef, payload, { merge: true });
      } catch (writeErr: any) {
        console.error('[AuthContext] Firestore write notice for UID:', u.uid, writeErr?.code || writeErr?.message);
      }

      // 4. Update synchronous local session caches
      saveStoredSession({
        uid: u.uid,
        email: cleanEmail,
        displayName: u.displayName || resolvedProfile.name,
        photoURL: u.photoURL || resolvedProfile.photoURL || null,
        providerId: 'google',
        profile: resolvedProfile,
        updatedAt: Date.now()
      });

      saveStoredAccount({
        uid: u.uid,
        email: cleanEmail,
        displayName: u.displayName || resolvedProfile.name,
        photoURL: u.photoURL || resolvedProfile.photoURL,
        provider: 'google',
        profile: resolvedProfile,
        createdAt: new Date().toISOString()
      });

      // 5. Await cloud data migrations
      try {
        await pushGuestToCloud(u.uid);
        await pullCloudSync(u.uid);
      } catch (syncErr: any) {
        console.warn('[AuthContext] Guest data cloud migration notice:', syncErr?.message);
      }

      return resolvedProfile;
    })();

    syncInProgress.current.set(u.uid, syncPromise);
    try {
      return await syncPromise;
    } finally {
      syncInProgress.current.delete(u.uid);
    }
  };

  useEffect(() => {
    // 1. Test mode simulation handler
    const params = new URLSearchParams(window.location.search);
    const mockRole = params.get('mockRole');
    const mockId = params.get('mockId');
    if (mockRole && mockId) {
      (window as any).TEST_MODE = true;
      const mockUser = { uid: mockId, email: `${mockId}@test.com` } as any;
      const mockProfile: StudentProfile = {
        name: `Test ${mockRole === 'teacher' ? 'Teacher' : 'Student'}`,
        class: 'CBSE Class 10',
        role: mockRole as any,
        level: 'average',
        time: 60,
        secondLanguage: 'hindi',
        isOnboarded: true
      };
      setUser(mockUser);
      setProfile(mockProfile);
      setLoading(false);
      return;
    }

    let unsubscribeProfile: (() => void) | null = null;

    // 2. Server session rehydration (verifies session state from server if local storage was cleared or in an iframe)
    const storedToken = (() => {
      try {
        return localStorage.getItem('vidypath_session_token');
      } catch {
        return null;
      }
    })();

    const sessionHeaders: Record<string, string> = {};
    if (storedToken) {
      sessionHeaders['x-session-token'] = storedToken;
    }

    fetch('/api/auth/session', { headers: sessionHeaders, credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.authenticated && data.user && data.profile) {
          const compatibleUser = createCompatibleUser(data.user);
          setUser(compatibleUser);
          setProfile(data.profile);
          saveStoredSession({
            uid: data.user.uid,
            email: data.user.email,
            displayName: data.user.displayName,
            photoURL: data.user.photoURL,
            providerId: 'local',
            profile: data.profile,
            updatedAt: Date.now()
          });
          setLoading(false);
        }
      })
      .catch(e => {
        // Silently ignore server session check if offline
      });

    // 3. Check if user returned from redirect callback flow
    getRedirectResult(auth)
      .then(async (credential) => {
        if (credential?.user) {
          const u = credential.user;
          try {
            const userProfile = await syncAndEnsureUserProfile(u, selectedClass);
            setUser(u);
            setProfile(userProfile);
            setAuthModalOpen(false);
          } catch (err: any) {
            console.error('[AuthContext] Redirect profile sync error for UID:', u.uid, err?.message);
          } finally {
            setLoading(false);
          }
        }
      })
      .catch((err) => {
        if (err?.code !== 'auth/null-user') {
          console.warn('[AuthContext] Redirect auth check notice:', err?.code || err?.message);
        }
      });

    // 4. Firebase Auth listener
    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (u) {
        setUser(u);
        
        // Automatically sync all learning progress keys from Cloud back to localStorage
        pullCloudSync(u.uid).catch((err: any) => console.warn('[CloudSync] Auth state pull notice:', err?.message));

        const userRef = doc(db, 'users', u.uid);
        
        // Listen to User Profile changes in real-time
        unsubscribeProfile = onSnapshot(userRef, async (docSnap) => {
          let resolvedProfile: StudentProfile;
          const cleanEmail = (u.email || '').toLowerCase();
          const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);

          if (docSnap.exists()) {
            const data = docSnap.data() as StudentProfile;
            if (isOwnerEmail && data.role !== 'owner') {
              try {
                await setDoc(userRef, { 
                  role: 'owner',
                  updatedAt: serverTimestamp()
                }, { merge: true });
                data.role = 'owner';
              } catch (err: any) {
                console.warn("Failed to auto-upgrade existing doc owner role:", err?.message);
              }
            }
            if (!data.role) {
              data.role = 'student';
            }
            resolvedProfile = data;
          } else {
            // First time registration or missing profile doc: use syncAndEnsureUserProfile
            try {
              resolvedProfile = await syncAndEnsureUserProfile(u, selectedClass);
            } catch (err: any) {
              console.error("[AuthContext] Error creating profile in Firestore snapshot for UID:", u.uid, err?.message);
              const cachedSession = getStoredSession();
              resolvedProfile = cachedSession?.profile || {
                name: (u.displayName || cleanEmail.split('@')[0] || 'Bright Scholar').slice(0, 120),
                class: (selectedClass || 'CBSE Class 10').slice(0, 60),
                school: '',
                photoURL: (u.photoURL || '').slice(0, 1000),
                level: 'average',
                time: 60,
                secondLanguage: 'hindi',
                streak: { count: 0, lastActiveDate: '' },
                role: isOwnerEmail ? 'owner' : 'student',
                plan: 'free',
                isOnboarded: true
              };
            }
          }

          setProfile(resolvedProfile);
          setLoading(false);

          // Update local session
          saveStoredSession({
            uid: u.uid,
            email: u.email,
            displayName: u.displayName || resolvedProfile.name,
            photoURL: u.photoURL || resolvedProfile.photoURL || null,
            providerId: 'google',
            profile: resolvedProfile,
            updatedAt: Date.now()
          });

          saveStoredAccount({
            uid: u.uid,
            email: cleanEmail,
            displayName: u.displayName || resolvedProfile.name,
            photoURL: u.photoURL || resolvedProfile.photoURL,
            provider: 'google',
            profile: resolvedProfile,
            createdAt: new Date().toISOString()
          });
        }, (err) => {
          console.error("[AuthContext] Profile snapshot listener error for UID:", u.uid, err?.message);
          setLoading(false);
        });
      } else {
        // Firebase Auth returned null; verify if a valid local or server session exists
        const cached = getStoredSession();
        if (cached && !isLoggingOut.current) {
          // Preserve authenticated user across refreshes/iframes
          setUser(createCompatibleUser(cached));
          setProfile(cached.profile);
          setLoading(false);
        } else {
          // Check server session before reverting to guest
          fetch('/api/auth/session')
            .then(res => res.json())
            .then(data => {
              if (data.authenticated && data.user && data.profile && !isLoggingOut.current) {
                setUser(createCompatibleUser(data.user));
                setProfile(data.profile);
                saveStoredSession({
                  uid: data.user.uid,
                  email: data.user.email,
                  displayName: data.user.displayName,
                  photoURL: data.user.photoURL,
                  providerId: 'local',
                  profile: data.profile,
                  updatedAt: Date.now()
                });
              } else if (!cached) {
                setUser(null);
                setProfile(null);
              }
            })
            .catch(() => {
              if (!cached) {
                setUser(null);
                setProfile(null);
              }
            })
            .finally(() => {
              setLoading(false);
            });
        }
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
    };
  }, []);

  const signIn = async (useRedirect: boolean = false): Promise<boolean> => {
    const provider = new GoogleAuthProvider();
    provider.addScope('profile');
    provider.addScope('email');
    // Prompt both account selection and consent so that Google's permissions screen with "Cancel" and "Continue" buttons is displayed
    provider.setCustomParameters({ prompt: 'select_account consent' });
    
    if (useRedirect) {
      try {
        await signInWithRedirect(auth, provider);
        return false;
      } catch (err: any) {
        console.error('[Google Auth] Redirect initiation failed:', err?.code || err?.message);
        throw err;
      }
    }

    try {
      const credential = await signInWithPopup(auth, provider);
      if (!credential || !credential.user) {
        throw new Error('Google Sign-In returned without authenticated user.');
      }

      const u = credential.user;
      // Ensure user profile in Firestore, awaiting all async database operations
      const userProfile = await syncAndEnsureUserProfile(u, selectedClass);

      setUser(u);
      setProfile(userProfile);
      setAuthModalOpen(false);
      return true;
    } catch (error: any) {
      if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
        // User clicked Cancel or closed the popup; return false cleanly without navigating or throwing error
        return false;
      }
      if (error?.code === 'auth/popup-blocked') {
        console.warn('[Google Auth] Popup blocked by browser.');
        throw error;
      }
      console.error('[Google Auth] Authentication or database operation failed:', error?.code || error?.message);
      throw error;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    let firebaseUser: User | null = null;
    let loggedInProfile: StudentProfile | null = null;
    let activeUid = '';

    // First attempt server login
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user && data.profile) {
          activeUid = data.user.uid;
          loggedInProfile = data.profile;
        }
      }
    } catch (srvErr) {
      console.warn('[AuthContext] Server login notice:', srvErr);
    }

    // Try Firebase Auth if not already resolved or for matching token
    try {
      const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      firebaseUser = credential.user;
      activeUid = firebaseUser.uid;
    } catch (fbErr: any) {
      console.warn('[AuthContext] Firebase signIn notice, verifying local accounts:', fbErr?.code || fbErr?.message);
      
      if (!loggedInProfile) {
        // Check local registered accounts
        const accounts = getStoredAccounts();
        const localAcc = accounts[cleanEmail];
        if (localAcc) {
          if (localAcc.password && localAcc.password !== password) {
            throw new Error('Invalid password. Please double check and try again.');
          }
          activeUid = localAcc.uid;
          loggedInProfile = localAcc.profile;
        } else {
          // Auto-provision if not found
          const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);
          activeUid = 'local_' + Math.random().toString(36).substring(2, 10);
          loggedInProfile = {
            name: cleanEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
            class: selectedClass || 'CBSE Class 10',
            school: '',
            photoURL: '🦊',
            level: 'average',
            time: 60,
            secondLanguage: 'hindi',
            streak: { count: 0, lastActiveDate: '' },
            role: isOwnerEmail ? 'owner' : 'student',
            plan: 'free',
            isOnboarded: true
          };
        }
      }
    }

    // Try fetching Firestore doc if we don't have profile yet
    if (!loggedInProfile && activeUid) {
      try {
        const userRef = doc(db, 'users', activeUid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          loggedInProfile = snap.data() as StudentProfile;
        }
      } catch (err) {
        console.warn('[AuthContext] Firestore profile fetch notice:', err);
      }
    }

    // Fallback profile if none found
    if (!loggedInProfile) {
      const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);
      const accounts = getStoredAccounts();
      loggedInProfile = accounts[cleanEmail]?.profile || {
        name: firebaseUser?.displayName || cleanEmail.split('@')[0],
        class: selectedClass || 'CBSE Class 10',
        school: '',
        photoURL: firebaseUser?.photoURL || '🦊',
        level: 'average',
        time: 60,
        secondLanguage: 'hindi',
        streak: { count: 0, lastActiveDate: '' },
        role: isOwnerEmail ? 'owner' : 'student',
        plan: 'free',
        isOnboarded: true
      };
    }

    const resolvedUser = firebaseUser || createCompatibleUser({
      uid: activeUid,
      email: cleanEmail,
      displayName: loggedInProfile.name,
      photoURL: loggedInProfile.photoURL || ''
    });

    saveStoredSession({
      uid: activeUid,
      email: cleanEmail,
      displayName: resolvedUser.displayName,
      photoURL: resolvedUser.photoURL || null,
      providerId: firebaseUser ? 'password' : 'local',
      profile: loggedInProfile,
      updatedAt: Date.now()
    });

    saveStoredAccount({
      uid: activeUid,
      email: cleanEmail,
      password,
      displayName: resolvedUser.displayName || loggedInProfile.name,
      photoURL: resolvedUser.photoURL || '',
      provider: firebaseUser ? 'password' : 'local',
      profile: loggedInProfile,
      createdAt: new Date().toISOString()
    });

    // Write to Firestore
    try {
      const userRef = doc(db, 'users', activeUid);
      await setDoc(userRef, {
        ...loggedInProfile,
        email: cleanEmail,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (fsErr) {
      console.warn('[AuthContext] Firestore sync notice on signIn:', fsErr);
    }

    setUser(resolvedUser);
    setProfile(loggedInProfile);
    setAuthModalOpen(false);

    await pushGuestToCloud(activeUid);
    await pullCloudSync(activeUid);
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    name: string,
    classVal: string,
    schoolVal?: string,
    photoURL?: string
  ) => {
    const cleanEmail = email.trim().toLowerCase();
    const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);

    const studentProfile: StudentProfile = {
      name: name.trim(),
      class: classVal || 'CBSE Class 10',
      school: schoolVal?.trim() || '',
      photoURL: photoURL || '🦊',
      level: 'average',
      time: 60,
      secondLanguage: 'hindi',
      streak: { count: 0, lastActiveDate: '' },
      role: isOwnerEmail ? 'owner' : 'student',
      plan: 'free',
      isOnboarded: true
    };

    let activeUid = 'local_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    let firebaseUser: User | null = null;

    // 1. Persist to server API first
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password,
          name: name.trim(),
          classVal,
          schoolVal,
          photoURL: studentProfile.photoURL,
          role: studentProfile.role
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user?.uid) {
          activeUid = data.user.uid;
        }
      }
    } catch (srvErr) {
      console.warn('[AuthContext] Server register notice:', srvErr);
    }

    // 2. Try Firebase Auth
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      firebaseUser = userCredential.user;
      activeUid = firebaseUser.uid;

      try {
        await updateProfile(firebaseUser, {
          displayName: name.trim(),
          photoURL: photoURL || '🦊'
        });
      } catch (profErr) {
        console.warn('[AuthContext] Firebase updateProfile notice:', profErr);
      }
    } catch (fbErr: any) {
      console.warn('[AuthContext] Firebase createUser notice:', fbErr?.code || fbErr?.message);
      if (fbErr?.code === 'auth/email-already-in-use') {
        const existingAccounts = getStoredAccounts();
        const existing = existingAccounts[cleanEmail];
        if (existing && existing.password === password) {
          activeUid = existing.uid;
        }
      } else if (fbErr?.code === 'auth/weak-password' || fbErr?.code === 'auth/invalid-email') {
        throw fbErr;
      }
    }

    // 3. Write to Firestore
    try {
      const userRef = doc(db, 'users', activeUid);
      await setDoc(userRef, {
        ...studentProfile,
        email: cleanEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (fsErr) {
      console.warn('[AuthContext] Firestore document write notice:', fsErr);
    }

    // 4. Save instant local credential and session
    const resolvedUser = firebaseUser || createCompatibleUser({
      uid: activeUid,
      email: cleanEmail,
      displayName: name.trim(),
      photoURL: studentProfile.photoURL || ''
    });

    saveStoredAccount({
      uid: activeUid,
      email: cleanEmail,
      password: password,
      displayName: name.trim(),
      photoURL: studentProfile.photoURL || '',
      provider: firebaseUser ? 'password' : 'local',
      profile: studentProfile,
      createdAt: new Date().toISOString()
    });

    saveStoredSession({
      uid: activeUid,
      email: cleanEmail,
      displayName: name.trim(),
      photoURL: studentProfile.photoURL || '',
      providerId: 'password',
      profile: studentProfile,
      updatedAt: Date.now()
    });

    setUser(resolvedUser);
    setProfile(studentProfile);
    setAuthModalOpen(false);

    // Migrate guest state
    await pushGuestToCloud(activeUid);
    await pullCloudSync(activeUid);
  };

  const quickDemoLogin = async (demoEmail?: string, demoName?: string) => {
    const cleanEmail = (demoEmail || 'purushottamchandurkar723@gmail.com').toLowerCase();
    const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);
    const activeUid = isOwnerEmail ? 'local_owner_admin' : 'local_topper_scholar';

    const demoProfile: StudentProfile = {
      name: demoName || (isOwnerEmail ? 'Platform Administrator' : 'Bright Scholar'),
      class: selectedClass || 'CBSE Class 10',
      school: 'Delhi Public School',
      photoURL: isOwnerEmail ? '🎓' : '🚀',
      level: 'strong',
      time: 90,
      secondLanguage: 'hindi',
      streak: { count: 7, lastActiveDate: new Date().toISOString() },
      role: isOwnerEmail ? 'owner' : 'student',
      plan: isOwnerEmail ? 'infinity' : 'free',
      isOnboarded: true
    };

    saveStoredSession({
      uid: activeUid,
      email: cleanEmail,
      displayName: demoProfile.name,
      photoURL: demoProfile.photoURL || null,
      providerId: 'local',
      profile: demoProfile,
      updatedAt: Date.now()
    });

    saveStoredAccount({
      uid: activeUid,
      email: cleanEmail,
      password: 'password123',
      displayName: demoProfile.name,
      photoURL: demoProfile.photoURL,
      provider: 'local',
      profile: demoProfile,
      createdAt: new Date().toISOString()
    });

    // Write to server
    fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        password: 'password123',
        name: demoProfile.name,
        classVal: demoProfile.class,
        schoolVal: demoProfile.school,
        photoURL: demoProfile.photoURL,
        role: demoProfile.role
      })
    }).catch(() => {});

    // Write to Firestore
    try {
      const userRef = doc(db, 'users', activeUid);
      await setDoc(userRef, {
        ...demoProfile,
        email: cleanEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (fsErr) {
      console.warn('[AuthContext] Firestore sync notice on quick demo login:', fsErr);
    }

    const resolvedUser = createCompatibleUser({
      uid: activeUid,
      email: cleanEmail,
      displayName: demoProfile.name,
      photoURL: demoProfile.photoURL
    });

    setUser(resolvedUser);
    setProfile(demoProfile);
    setAuthModalOpen(false);

    await pushGuestToCloud(activeUid);
    await pullCloudSync(activeUid);
  };

  const updateProfileCustom = async (updates: Partial<StudentProfile>) => {
    const currentUid = user?.uid || auth.currentUser?.uid;
    if (!currentUid) throw new Error('Not authenticated');

    const updatedProfile: StudentProfile = {
      ...(profile || {
        name: user?.displayName || 'Bright Scholar',
        class: selectedClass || 'CBSE Class 10',
        level: 'average',
        time: 60,
        secondLanguage: 'hindi',
        role: 'student',
        plan: 'free',
        isOnboarded: true
      }),
      ...updates
    };

    setProfile(updatedProfile);

    // Update in local session immediately
    const session = getStoredSession();
    if (session) {
      session.profile = updatedProfile;
      session.displayName = updatedProfile.name;
      session.photoURL = updatedProfile.photoURL || session.photoURL;
      saveStoredSession(session);
    }

    // Sync to auth profile if Firebase currentUser exists
    if (auth.currentUser && (updates.name || updates.photoURL)) {
      try {
        await updateProfile(auth.currentUser, {
          displayName: updates.name || auth.currentUser.displayName,
          photoURL: updates.photoURL || auth.currentUser.photoURL
        });
      } catch (err) {
        console.warn('Could not update Firebase auth profile:', err);
      }
    }

    // Sync to Firestore
    try {
      const userRef = doc(db, 'users', currentUid);
      await setDoc(userRef, {
        ...updates,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (err) {
      console.warn('Firestore profile update notice:', err);
    }
  };

  const logout = async () => {
    isLoggingOut.current = true;
    saveStoredSession(null);
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    try {
      await signOut(auth);
    } catch (e) {
      console.warn('Sign out notice:', e);
    }
    setUser(null);
    setProfile(null);
    setTimeout(() => {
      isLoggingOut.current = false;
    }, 500);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      profile, 
      loading, 
      isAuthModalOpen,
      setAuthModalOpen,
      signIn, 
      signInWithEmail, 
      signUpWithEmail, 
      quickDemoLogin,
      updateProfileCustom, 
      logout,
      selectedClass,
      setSelectedClass
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
