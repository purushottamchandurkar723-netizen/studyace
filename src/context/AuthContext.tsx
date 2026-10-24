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
  getRedirectResult,
  sendEmailVerification
} from '../lib/firebase';
import type { User } from '../lib/firebase';
import { pushGuestToCloud, pullCloudSync } from '../services/cloudSync';
import { getOrCreateDeviceId, getDeviceLabel } from '../services/deviceSessionService';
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
  emailVerified?: boolean;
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
  emailVerified?: boolean;
}

function getStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.uid === 'string') {
      if (parsed.uid === 'local_owner_admin' || parsed.uid === 'local_topper_scholar') {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        return null;
      }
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
    const parsed = JSON.parse(raw) || {};
    if (parsed['local_owner_admin'] || parsed['local_topper_scholar']) {
      delete parsed['local_owner_admin'];
      delete parsed['local_topper_scholar'];
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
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

export function createCompatibleUser(data: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null; emailVerified?: boolean }): User {
  const cleanEmail = (data.email || '').toLowerCase().trim();
  const isOwner = OWNER_EMAILS.includes(cleanEmail);
  const isVerified = isOwner ? true : (data.emailVerified ?? false);

  return {
    uid: data.uid,
    email: data.email || null,
    displayName: data.displayName || null,
    photoURL: data.photoURL || null,
    emailVerified: isVerified,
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
  updateProfileCustom: (updates: Partial<StudentProfile>) => Promise<void>;
  logout: () => Promise<void>;
  selectedClass: string;
  setSelectedClass: (cls: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  checkEmailVerificationStatus: () => Promise<boolean>;
  manuallyConfirmEmail: () => Promise<void>;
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
  const registerDeviceSession = async (uid: string) => {
    try {
      const deviceId = getOrCreateDeviceId();
      const deviceLabel = getDeviceLabel();
      const now = new Date().toISOString();
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      let activeDevices: Array<{ deviceId: string; deviceLabel: string; createdAt: string; lastActiveAt: string }> = [];
      if (snap.exists() && Array.isArray((snap.data() as any).activeDevices)) {
        activeDevices = (snap.data() as any).activeDevices;
      }
      activeDevices = activeDevices.filter(d => d.deviceId !== deviceId);
      activeDevices.push({
        deviceId,
        deviceLabel,
        createdAt: now,
        lastActiveAt: now
      });
      if (activeDevices.length > 2) {
        activeDevices = activeDevices.slice(activeDevices.length - 2);
      }
      await setDoc(userRef, { activeDevices }, { merge: true });
    } catch (err) {
      console.warn('[AuthContext] Device session registration notice:', err);
    }
  };

  const syncAndEnsureUserProfile = async (u: User, preferredClass?: string): Promise<StudentProfile> => {
    if (!u || !u.uid) {
      throw new Error("Invalid authenticated user details received.");
    }

    console.log('[AuthContext Trace] syncAndEnsureUserProfile started for UID:', u.uid, 'Email:', u.email, 'Provider:', u.providerData?.[0]?.providerId || 'google');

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
        console.log('[AuthContext Trace] Firestore profile checked for UID:', u.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          docExisted = true;
          const existingData = snap.data() as StudentProfile;
          console.log('[AuthContext Trace] Existing profile loaded from Firestore for UID:', u.uid);
          if (isOwnerEmail && existingData.role !== 'owner') {
            existingData.role = 'owner';
          }
          if (!existingData.photoURL && verifiedPhoto) {
            existingData.photoURL = verifiedPhoto;
          }
          if ((!existingData.name || existingData.name === 'Bright Scholar') && verifiedName) {
            existingData.name = verifiedName;
          }
          resolvedProfile = { ...resolvedProfile, ...existingData };
        } else {
          console.log('[AuthContext Trace] New profile created (no existing Firestore document) for UID:', u.uid);
        }
      } catch (readErr: any) {
        console.error('[AuthContext] Firestore read error for UID:', u.uid, readErr?.code || readErr?.message, readErr);
        throw readErr;
      }

      // 2. Persist to server backend database (/api/auth/register)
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
          console.log('[AuthContext Trace] Backend synchronization succeeded for UID:', u.uid);
          if (regData.profile) {
            resolvedProfile = { ...resolvedProfile, ...regData.profile };
          }
          if (regData.token) {
            try {
              localStorage.setItem('vidypath_session_token', regData.token);
            } catch (e) {}
          }
        } else {
          console.warn('[AuthContext Trace] Backend synchronization failed with status:', regRes.status);
        }
      } catch (srvErr: any) {
        console.warn('[AuthContext Trace] Backend synchronization failed with error:', srvErr?.message);
      }

      // 3. Persist / update Firestore document with merge: true
      try {
        const rawPayload: Record<string, any> = {
          ...resolvedProfile,
          email: cleanEmail,
          updatedAt: serverTimestamp()
        };
        if (!docExisted) {
          rawPayload.createdAt = serverTimestamp();
        }
        const cleanPayload: Record<string, any> = {};
        for (const [key, value] of Object.entries(rawPayload)) {
          if (value !== undefined) {
            cleanPayload[key] = value;
          }
        }
        await setDoc(userRef, cleanPayload, { merge: true });
        console.log('[AuthContext Trace] Firestore document saved successfully for UID:', u.uid);
      } catch (writeErr: any) {
        console.error('[AuthContext] Firestore write error for UID:', u.uid, writeErr?.code || writeErr?.message, writeErr);
        throw writeErr;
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

      // 5. Register current device session
      await registerDeviceSession(u.uid);

      // 6. Await cloud data migrations
      try {
        await pushGuestToCloud(u.uid);
        await pullCloudSync(u.uid);
      } catch (syncErr: any) {
        console.warn('[AuthContext] Guest data cloud migration notice:', syncErr?.message);
      }

      console.log('[AuthContext Trace] Final authentication state established for UID:', u.uid);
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
      console.log('[AuthContext Trace] onAuthStateChanged callback triggered. User present:', Boolean(u), u?.email);
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (u) {
        console.log('[AuthContext Trace] onAuthStateChanged: user authenticated branch. UID:', u.uid);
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
            const rawData = docSnap.data() as any;
            const devices = rawData.activeDevices || [];
            const myDeviceId = getOrCreateDeviceId();
            if (devices.length > 0 && !devices.some((d: any) => d.deviceId === myDeviceId)) {
              console.warn('[AuthContext] Session evicted due to 3rd device login.');
              await logout();
              alert('⚠️ Session Expired: Your account was signed in on another device. Padhlo allows a maximum of 2 simultaneous active devices.');
              return;
            }
            const data = rawData as StudentProfile;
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
    provider.addScope('openid');
    provider.addScope('profile');
    provider.addScope('email');
    provider.setCustomParameters({ prompt: 'select_account' });
    
    console.log('[AuthContext Trace] Google Sign-In initiated. useRedirect:', useRedirect);

    if (useRedirect) {
      try {
        console.log('[AuthContext Trace] Initiating signInWithRedirect...');
        await signInWithRedirect(auth, provider);
        return false;
      } catch (err: any) {
        console.error('[Google Auth] Redirect initiation failed:', err?.code || err?.message);
        throw err;
      }
    }

    try {
      console.log('[AuthContext Trace] BEFORE signInWithPopup(auth, provider)');
      const credential = await signInWithPopup(auth, provider);
      console.log('[AuthContext Trace] AFTER signInWithPopup(auth, provider) - credential received:', Boolean(credential?.user));
      
      if (!credential || !credential.user) {
        throw new Error('Google Sign-In returned without authenticated user.');
      }

      const u = credential.user;
      console.log('[AuthContext Trace] Google authentication completed. Firebase user UID:', u.uid);

      const userProfile = await syncAndEnsureUserProfile(u, selectedClass);

      setUser(u);
      setProfile(userProfile);
      setAuthModalOpen(false);
      console.log('[AuthContext Trace] Final authentication state established successfully via popup.');
      return true;
    } catch (error: any) {
      if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
        console.log('[AuthContext Trace] Popup closed by user.');
        return false;
      }
      if (error?.code === 'auth/popup-blocked') {
        console.warn('[Google Auth] Popup blocked by browser, attempting redirect fallback...');
        try {
          await signInWithRedirect(auth, provider);
          return false;
        } catch (redirErr) {
          console.error('[Google Auth] Redirect fallback failed:', redirErr);
          throw error;
        }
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

    const isOwner = OWNER_EMAILS.includes(cleanEmail);
    const accounts = getStoredAccounts();
    const isVerified = isOwner ? true : (firebaseUser ? firebaseUser.emailVerified : (accounts[cleanEmail]?.emailVerified ?? false));

    const resolvedUser = firebaseUser || createCompatibleUser({
      uid: activeUid,
      email: cleanEmail,
      displayName: loggedInProfile.name,
      photoURL: loggedInProfile.photoURL || '',
      emailVerified: isVerified
    });

    saveStoredSession({
      uid: activeUid,
      email: cleanEmail,
      displayName: resolvedUser.displayName,
      photoURL: resolvedUser.photoURL || null,
      providerId: firebaseUser ? 'password' : 'local',
      profile: loggedInProfile,
      updatedAt: Date.now(),
      emailVerified: isVerified
    });

    saveStoredAccount({
      uid: activeUid,
      email: cleanEmail,
      password,
      displayName: resolvedUser.displayName || loggedInProfile.name,
      photoURL: resolvedUser.photoURL || '',
      provider: firebaseUser ? 'password' : 'local',
      profile: loggedInProfile,
      createdAt: new Date().toISOString(),
      emailVerified: isVerified
    });

    // Write to Firestore
    try {
      const userRef = doc(db, 'users', activeUid);
      await setDoc(userRef, {
        ...loggedInProfile,
        email: cleanEmail,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await registerDeviceSession(activeUid);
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

      // Dispatch Firebase email verification link
      try {
        await sendEmailVerification(firebaseUser);
        console.log('[AuthContext] Verification email sent to:', cleanEmail);
      } catch (verErr: any) {
        console.warn('[AuthContext] Firebase sendEmailVerification notice:', verErr?.message);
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

    const isOwner = OWNER_EMAILS.includes(cleanEmail);
    const initialVerified = isOwner ? true : (firebaseUser ? firebaseUser.emailVerified : false);

    // 3. Write to Firestore
    try {
      const userRef = doc(db, 'users', activeUid);
      await setDoc(userRef, {
        ...studentProfile,
        email: cleanEmail,
        emailVerified: initialVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await registerDeviceSession(activeUid);
    } catch (fsErr) {
      console.warn('[AuthContext] Firestore document write notice:', fsErr);
    }

    // 4. Save instant local credential and session
    const resolvedUser = firebaseUser || createCompatibleUser({
      uid: activeUid,
      email: cleanEmail,
      displayName: name.trim(),
      photoURL: studentProfile.photoURL || '',
      emailVerified: initialVerified
    });

    saveStoredAccount({
      uid: activeUid,
      email: cleanEmail,
      password: password,
      displayName: name.trim(),
      photoURL: studentProfile.photoURL || '',
      provider: firebaseUser ? 'password' : 'local',
      profile: studentProfile,
      createdAt: new Date().toISOString(),
      emailVerified: initialVerified
    });

    saveStoredSession({
      uid: activeUid,
      email: cleanEmail,
      displayName: name.trim(),
      photoURL: studentProfile.photoURL || '',
      providerId: 'password',
      profile: studentProfile,
      updatedAt: Date.now(),
      emailVerified: initialVerified
    });

    setUser(resolvedUser);
    setProfile(studentProfile);
    setAuthModalOpen(false);

    // Migrate guest state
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

  const sendVerificationEmail = async () => {
    if (auth.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser);
      } catch (err) {
        console.warn('[AuthContext] sendEmailVerification warning:', err);
      }
    }
    try {
      if (user?.email) {
        await fetch('/api/auth/send-verification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: user.email, uid: user.uid })
        });
      }
    } catch (e) {
      console.warn('[AuthContext] Server send-verification notice:', e);
    }
  };

  const checkEmailVerificationStatus = async (): Promise<boolean> => {
    if (!user) return false;
    const cleanEmail = (user.email || '').toLowerCase().trim();
    const isOwner = OWNER_EMAILS.includes(cleanEmail);
    if (isOwner) return true;

    // 1. Try Firebase Auth reload
    if (auth.currentUser) {
      try {
        await auth.currentUser.reload();
        if (auth.currentUser.emailVerified) {
          const verifiedUser = { ...auth.currentUser, emailVerified: true } as User;
          setUser(verifiedUser);

          const session = getStoredSession();
          if (session) {
            session.emailVerified = true;
            saveStoredSession(session);
          }

          try {
            await setDoc(doc(db, 'users', auth.currentUser.uid), {
              emailVerified: true,
              updatedAt: serverTimestamp()
            }, { merge: true });
          } catch (e) {}

          try {
            await fetch('/api/auth/verify-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ uid: auth.currentUser.uid, email: auth.currentUser.email })
            });
          } catch (e) {}

          return true;
        }
      } catch (err) {
        console.warn('[AuthContext] Error reloading Firebase user:', err);
      }
    }

    // 2. Query server API verification status
    try {
      const res = await fetch(`/api/auth/verify-status?email=${encodeURIComponent(user.email || '')}&uid=${encodeURIComponent(user.uid || '')}`);
      if (res.ok) {
        const data = await res.json();
        if (data.verified) {
          const verifiedUser = { ...user, emailVerified: true } as User;
          setUser(verifiedUser);
          const session = getStoredSession();
          if (session) {
            session.emailVerified = true;
            saveStoredSession(session);
          }
          return true;
        }
      }
    } catch (srvErr) {
      console.warn('[AuthContext] Server verify-status notice:', srvErr);
    }

    // 3. Check local stored accounts
    const accounts = getStoredAccounts();
    const key = (user.email || user.uid).toLowerCase();
    if (accounts[key]?.emailVerified) {
      const verifiedUser = { ...user, emailVerified: true } as User;
      setUser(verifiedUser);
      const session = getStoredSession();
      if (session) {
        session.emailVerified = true;
        saveStoredSession(session);
      }
      return true;
    }

    return false;
  };

  const manuallyConfirmEmail = async () => {
    if (!user) return;
    const verifiedUser = { ...user, emailVerified: true } as User;
    setUser(verifiedUser);

    const session = getStoredSession();
    if (session) {
      session.emailVerified = true;
      saveStoredSession(session);
    }

    const accounts = getStoredAccounts();
    const key = (user.email || user.uid).toLowerCase();
    if (accounts[key]) {
      accounts[key].emailVerified = true;
      saveStoredAccount(accounts[key]);
    }

    try {
      await setDoc(doc(db, 'users', user.uid), {
        emailVerified: true,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (e) {}

    try {
      await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user.uid, email: user.email })
      });
    } catch (e) {}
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
      updateProfileCustom, 
      logout,
      selectedClass,
      setSelectedClass,
      sendVerificationEmail,
      checkEmailVerificationStatus,
      manuallyConfirmEmail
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
