import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import {
  auth,
  db,
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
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
  sendEmailVerification,
  deleteUser,
} from '../lib/firebase';
import type { User } from '../lib/firebase';
import { pushGuestToCloud, pullCloudSync } from '../services/cloudSync';
import { getOrCreateDeviceId, getDeviceLabel } from '../services/deviceSessionService';
import type { ResourceTier } from '../types';
import { secureFetch } from '../lib/hackingShield';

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
  if (profile.planExpiresAt) {
    const exp = Date.parse(profile.planExpiresAt);
    if (!Number.isNaN(exp) && exp <= Date.now()) {
      return 'free';
    }
  }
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
  'dustf154@gmail.com',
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
  displayName: string;
  photoURL?: string;
  provider: 'google' | 'password' | 'local';
  profile: StudentProfile;
  createdAt: string;
  emailVerified?: boolean;
}

function devTrace(...args: any[]) {
  if (import.meta.env.DEV) {
    console.log(...args);
  }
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
    devTrace('[AuthContext] Failed to parse local session:', e);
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
    devTrace('[AuthContext] Failed to save local session:', e);
  }
}

function getStoredAccounts(): Record<string, StoredAccount> {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) || {};
    let mutated = false;
    if (parsed['local_owner_admin'] || parsed['local_topper_scholar']) {
      delete parsed['local_owner_admin'];
      delete parsed['local_topper_scholar'];
      mutated = true;
    }
    // Strip any legacy plaintext passwords stored previously
    for (const key of Object.keys(parsed)) {
      if (parsed[key] && 'password' in parsed[key]) {
        delete parsed[key].password;
        mutated = true;
      }
    }
    if (mutated) {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return {};
  }
}

function saveStoredAccount(account: StoredAccount) {
  try {
    const accounts = getStoredAccounts();
    const cleanAcc: StoredAccount = {
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      photoURL: account.photoURL,
      provider: account.provider,
      profile: account.profile,
      createdAt: account.createdAt,
      emailVerified: account.emailVerified,
    };
    const key = (cleanAcc.email || cleanAcc.uid).toLowerCase();
    accounts[key] = cleanAcc;
    accounts[cleanAcc.uid] = cleanAcc;
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
  } catch (e) {
    devTrace('[AuthContext] Failed to persist account locally:', e);
  }
}

export function createCompatibleUser(data: {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
}): User {
  const cleanEmail = (data.email || '').toLowerCase().trim();
  const isOwner = OWNER_EMAILS.includes(cleanEmail) && Boolean(data.emailVerified);
  const isVerified = isOwner ? true : Boolean(data.emailVerified);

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
    getIdToken: async () => {
      try {
        return localStorage.getItem('vidypath_session_token') || '';
      } catch {
        return '';
      }
    },
    getIdTokenResult: async () => ({ token: '' } as any),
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
  deleteAccountAndData: () => Promise<void>;
  selectedClass: string;
  setSelectedClass: (cls: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  checkEmailVerificationStatus: () => Promise<boolean>;
  manuallyConfirmEmail: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PRIVILEGED_PROFILE_FIELDS = new Set([
  'role',
  'plan',
  'lastPaymentId',
  'billingCycle',
  'planExpiresAt',
]);

function stripPrivilegedFields(updates: Partial<StudentProfile> & Record<string, any>): Record<string, any> {
  const safe: Record<string, any> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (!PRIVILEGED_PROFILE_FIELDS.has(key) && key !== 'createdAt' && value !== undefined) {
      safe[key] = value;
    }
  }
  return safe;
}

function sanitizeFirestorePayload(payload: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value !== undefined) {
      if (key === 'lastPaymentId' && value === null) continue;
      clean[key] = value;
    }
  }
  return clean;
}

function mergeActiveDeviceList(existingDevices: any): Array<{
  deviceId: string;
  deviceLabel: string;
  createdAt: string;
  lastActiveAt: string;
}> {
  const deviceId = getOrCreateDeviceId();
  const deviceLabel = getDeviceLabel();
  const now = new Date().toISOString();
  let activeDevices = Array.isArray(existingDevices)
    ? existingDevices.filter((d: any) => d && typeof d.deviceId === 'string' && d.deviceId !== deviceId)
    : [];
  activeDevices.push({
    deviceId,
    deviceLabel,
    createdAt: now,
    lastActiveAt: now,
  });
  if (activeDevices.length > 2) {
    activeDevices = activeDevices.slice(activeDevices.length - 2);
  }
  return activeDevices;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialSession = getStoredSession();

  const [user, setUser] = useState<User | null>(() =>
    initialSession ? createCompatibleUser(initialSession) : null
  );
  const [profile, setProfile] = useState<StudentProfile | null>(() =>
    initialSession ? initialSession.profile : null
  );
  const [loading, setLoading] = useState<boolean>(() => !initialSession);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);

  const isLoggingOut = useRef(false);
  const completingAuthRef = useRef(false);
  const deviceRegisteredUidRef = useRef<string | null>(null);
  const syncInProgress = useRef<Map<string, Promise<StudentProfile>>>(new Map());
  // Tracks authoritative server entitlement (role/plan/expiry) so Firestore reads cannot overwrite paid plans
  const serverEntitlementRef = useRef<{
    uid: string;
    role?: StudentProfile['role'];
    plan?: StudentProfile['plan'];
    billingCycle?: StudentProfile['billingCycle'];
    planExpiresAt?: string;
    lastPaymentId?: string;
  } | null>(null);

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
      } catch {
        // Ignore storage error
      }
    }
  }, [profile?.class]);

  const setSelectedClass = async (cls: string) => {
    setSelectedClassInternal(cls);
    try {
      localStorage.setItem('vidypath_selected_class', cls);
    } catch {
      // Ignore storage error
    }

    if (user && profile) {
      try {
        await updateProfileCustom({ class: cls });
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('Failed to update profile class in Cloud:', err);
        }
      }
    }
  };

  const registerDeviceSession = async (uid: string) => {
    try {
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) return;
      const activeDevices = mergeActiveDeviceList((snap.data() as any).activeDevices);
      await setDoc(userRef, { activeDevices }, { merge: true });
      deviceRegisteredUidRef.current = uid;
    } catch (err) {
      devTrace('[AuthContext] Device session registration notice:', err);
    }
  };

  const syncAndEnsureUserProfile = async (
    u: User,
    preferredClass?: string
  ): Promise<StudentProfile> => {
    if (!u || !u.uid) {
      throw new Error('Invalid authenticated user details received.');
    }

    devTrace('[AuthContext Trace] syncAndEnsureUserProfile started for UID:', u.uid);

    if (syncInProgress.current.has(u.uid)) {
      return syncInProgress.current.get(u.uid)!;
    }

    const syncPromise = (async () => {
      const cleanEmail = (u.email || '').toLowerCase().trim();
      const isVerifiedOwner = Boolean(u.emailVerified && OWNER_EMAILS.includes(cleanEmail));
      const userRef = doc(db, 'users', u.uid);

      const verifiedName = (
        u.displayName ||
        cleanEmail.split('@')[0] ||
        'Bright Scholar'
      )
        .trim()
        .slice(0, 120);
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
        role: isVerifiedOwner ? 'owner' : 'student',
        plan: 'free',
        isOnboarded: true,
      };

      let docExisted = false;
      let existingDevices: any = [];

      // 1. Check existing Firestore profile
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          docExisted = true;
          const rawExisting = snap.data() as any;
          existingDevices = rawExisting.activeDevices || [];
          const existingData = { ...rawExisting } as StudentProfile;
          if (isVerifiedOwner && existingData.role !== 'owner') {
            existingData.role = 'owner';
          }
          if (!existingData.photoURL && verifiedPhoto) {
            existingData.photoURL = verifiedPhoto;
          }
          if ((!existingData.name || existingData.name === 'Bright Scholar') && verifiedName) {
            existingData.name = verifiedName;
          }
          resolvedProfile = { ...resolvedProfile, ...existingData };
        }
      } catch (readErr: any) {
        devTrace('[AuthContext] Firestore read error:', readErr?.code || readErr?.message);
        throw readErr;
      }

      // 2. Persist & obtain authoritative role/plan/session from server backend
      try {
        const idToken = await u.getIdToken();
        const regRes = await secureFetch('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({
            name: resolvedProfile.name,
            classVal: resolvedProfile.class,
            schoolVal: resolvedProfile.school,
            photoURL: resolvedProfile.photoURL,
          }),
        });
        if (regRes.ok) {
          const regData = await regRes.json();
          if (regData.profile) {
            resolvedProfile = { ...resolvedProfile, ...regData.profile };
            serverEntitlementRef.current = {
              uid: u.uid,
              role: regData.profile.role,
              plan: regData.profile.plan,
              billingCycle: regData.profile.billingCycle,
              planExpiresAt: regData.profile.planExpiresAt,
              lastPaymentId: regData.profile.lastPaymentId,
            };
          }
          if (regData.token) {
            try {
              localStorage.setItem('vidypath_session_token', regData.token);
            } catch {
              // Ignore storage write error
            }
          }
        }
      } catch (srvErr: any) {
        devTrace('[AuthContext Trace] Backend sync notice:', srvErr?.message);
      }

      // 3. Persist safe user fields + register device session atomically in Firestore
      const updatedDevices = mergeActiveDeviceList(existingDevices);
      try {
        if (!docExisted) {
          const createPayload = sanitizeFirestorePayload({
            name: (resolvedProfile.name || verifiedName).slice(0, 120),
            class: (resolvedProfile.class || verifiedClass).slice(0, 60),
            school: (resolvedProfile.school || '').slice(0, 200),
            photoURL: (resolvedProfile.photoURL || '').slice(0, 1000),
            level: resolvedProfile.level || 'average',
            time: typeof resolvedProfile.time === 'number' ? resolvedProfile.time : 60,
            secondLanguage: resolvedProfile.secondLanguage || 'hindi',
            streak: resolvedProfile.streak || { count: 0, lastActiveDate: '' },
            isOnboarded: resolvedProfile.isOnboarded ?? true,
            role: isVerifiedOwner ? 'owner' : 'student',
            plan: 'free',
            email: cleanEmail.slice(0, 200),
            emailVerified: Boolean(u.emailVerified),
            activeDevices: updatedDevices,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(userRef, createPayload);
        } else {
          const safeUpdate = sanitizeFirestorePayload({
            name: (resolvedProfile.name || verifiedName).slice(0, 120),
            class: (resolvedProfile.class || verifiedClass).slice(0, 60),
            school: (resolvedProfile.school || '').slice(0, 200),
            photoURL: (resolvedProfile.photoURL || '').slice(0, 1000),
            email: cleanEmail.slice(0, 200),
            emailVerified: Boolean(u.emailVerified),
            activeDevices: updatedDevices,
            updatedAt: serverTimestamp(),
          });
          await setDoc(userRef, safeUpdate, { merge: true });
        }
        deviceRegisteredUidRef.current = u.uid;
      } catch (writeErr: any) {
        devTrace('[AuthContext] Firestore write error:', writeErr?.code || writeErr?.message);
        throw writeErr;
      }

      saveStoredSession({
        uid: u.uid,
        email: cleanEmail,
        displayName: u.displayName || resolvedProfile.name,
        photoURL: u.photoURL || resolvedProfile.photoURL || null,
        providerId: u.providerData?.[0]?.providerId === 'password' ? 'password' : 'google',
        profile: resolvedProfile,
        updatedAt: Date.now(),
        emailVerified: Boolean(u.emailVerified),
      });

      saveStoredAccount({
        uid: u.uid,
        email: cleanEmail,
        displayName: u.displayName || resolvedProfile.name,
        photoURL: u.photoURL || resolvedProfile.photoURL,
        provider: u.providerData?.[0]?.providerId === 'password' ? 'password' : 'google',
        profile: resolvedProfile,
        createdAt: new Date().toISOString(),
        emailVerified: Boolean(u.emailVerified),
      });

      try {
        await pushGuestToCloud(u.uid);
        await pullCloudSync(u.uid);
      } catch (syncErr: any) {
        devTrace('[AuthContext] Guest data migration notice:', syncErr?.message);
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
    let unsubscribeProfile: (() => void) | null = null;
    let mounted = true;

    // 1. Check Google sign-in redirect callback (if popup was blocked)
    getRedirectResult(auth)
      .then(async (credential) => {
        if (credential?.user && mounted) {
          const u = credential.user;
          completingAuthRef.current = true;
          try {
            const userProfile = await syncAndEnsureUserProfile(u, selectedClass);
            if (!mounted) return;
            setUser(u);
            setProfile(userProfile);
            setAuthModalOpen(false);
          } catch (err: any) {
            if (import.meta.env.DEV) {
              console.error('[AuthContext] Redirect sync error:', err?.message);
            }
          } finally {
            completingAuthRef.current = false;
            if (mounted) setLoading(false);
          }
        }
      })
      .catch((err) => {
        if (err?.code !== 'auth/null-user') {
          devTrace('[AuthContext] Redirect check notice:', err?.code || err?.message);
        }
      });

    // 2. Firebase Auth listener
    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      if (!mounted) return;
      devTrace('[AuthContext Trace] onAuthStateChanged user present:', Boolean(u));
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (u) {
        setUser(u);
        pullCloudSync(u.uid).catch(() => {});

        // Fetch authoritative server entitlement for this Firebase user
        try {
          const idToken = await u.getIdToken();
          const entRes = await secureFetch('/api/payments/entitlement', {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (entRes.ok) {
            const ent = await entRes.json();
            if (ent.success) {
              serverEntitlementRef.current = {
                uid: u.uid,
                plan: ent.plan,
                billingCycle: ent.billingCycle || undefined,
                planExpiresAt: ent.planExpiresAt || undefined,
              };
            }
          }
        } catch {
          // Offline fallback
        }

        const userRef = doc(db, 'users', u.uid);
        unsubscribeProfile = onSnapshot(
          userRef,
          async (docSnap) => {
            if (!mounted) return;
            if (completingAuthRef.current) {
              return;
            }

            let resolvedProfile: StudentProfile;
            const cleanEmail = (u.email || '').toLowerCase();
            const isVerifiedOwner = Boolean(
              u.emailVerified && OWNER_EMAILS.includes(cleanEmail)
            );

            if (docSnap.exists()) {
              const rawData = docSnap.data() as any;
              const devices = Array.isArray(rawData.activeDevices) ? rawData.activeDevices : [];
              const myDeviceId = getOrCreateDeviceId();
              if (
                devices.length > 0 &&
                !devices.some((d: any) => d.deviceId === myDeviceId)
              ) {
                await logout();
                return;
              }
              deviceRegisteredUidRef.current = u.uid;
              const data = { ...rawData } as StudentProfile;
              if (isVerifiedOwner) {
                data.role = 'owner';
              } else if (!data.role) {
                data.role = 'student';
              }
              resolvedProfile = data;
            } else {
              try {
                resolvedProfile = await syncAndEnsureUserProfile(u, selectedClass);
              } catch {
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
                  role: isVerifiedOwner ? 'owner' : 'student',
                  plan: 'free',
                  isOnboarded: true,
                };
              }
            }

            if (serverEntitlementRef.current?.uid === u.uid) {
              const ent = serverEntitlementRef.current;
              if (ent.plan) resolvedProfile.plan = ent.plan;
              if (ent.billingCycle !== undefined) resolvedProfile.billingCycle = ent.billingCycle;
              if (ent.planExpiresAt !== undefined) resolvedProfile.planExpiresAt = ent.planExpiresAt;
              if (ent.lastPaymentId !== undefined) resolvedProfile.lastPaymentId = ent.lastPaymentId;
              if (ent.role) resolvedProfile.role = ent.role;
            }

            setProfile(resolvedProfile);
            setLoading(false);

            saveStoredSession({
              uid: u.uid,
              email: u.email,
              displayName: u.displayName || resolvedProfile.name,
              photoURL: u.photoURL || resolvedProfile.photoURL || null,
              providerId: u.providerData?.[0]?.providerId === 'password' ? 'password' : 'google',
              profile: resolvedProfile,
              updatedAt: Date.now(),
              emailVerified: Boolean(u.emailVerified),
            });

            saveStoredAccount({
              uid: u.uid,
              email: cleanEmail,
              displayName: u.displayName || resolvedProfile.name,
              photoURL: u.photoURL || resolvedProfile.photoURL,
              provider: u.providerData?.[0]?.providerId === 'password' ? 'password' : 'google',
              profile: resolvedProfile,
              createdAt: new Date().toISOString(),
              emailVerified: Boolean(u.emailVerified),
            });
          },
          (error) => {
            if (!mounted) return;
            console.warn('[AuthContext] Firestore permission or sync notice:', error?.message);
            const cachedSession = getStoredSession();
            if (cachedSession?.profile) {
              setProfile(cachedSession.profile);
            } else {
              const cleanEmail = (u.email || '').toLowerCase();
              const isOwner = Boolean(u.emailVerified && OWNER_EMAILS.includes(cleanEmail));
              setProfile({
                name: u.displayName || 'Bright Scholar',
                class: selectedClass || 'CBSE Class 10',
                school: '',
                photoURL: u.photoURL || '🦊',
                level: 'average',
                time: 60,
                secondLanguage: 'hindi',
                streak: { count: 1, lastActiveDate: new Date().toISOString() },
                role: isOwner ? 'owner' : 'student',
                plan: 'free',
                isOnboarded: true,
              });
            }
            setLoading(false);
          }
        );
      } else {
        deviceRegisteredUidRef.current = null;
        if (completingAuthRef.current) {
          return;
        }
        const cached = getStoredSession();
        if (cached && !isLoggingOut.current) {
          setUser(createCompatibleUser(cached));
          setProfile(cached.profile);
          setLoading(false);
        }

        const provisionGuestSession = async () => {
          if (!mounted || completingAuthRef.current || isLoggingOut.current) return;
          try {
            const guestRes = await secureFetch('/api/auth/guest', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ classVal: selectedClass || 'CBSE Class 10' }),
            });
            if (!mounted || completingAuthRef.current || isLoggingOut.current) return;
            if (guestRes.ok) {
              const guestData = await guestRes.json();
              if (guestData?.user && guestData?.profile) {
                if (guestData.token) {
                  try {
                    localStorage.setItem('vidypath_session_token', guestData.token);
                  } catch {}
                }
                setUser(createCompatibleUser(guestData.user));
                setProfile(guestData.profile);
                saveStoredSession({
                  uid: guestData.user.uid,
                  email: guestData.user.email,
                  displayName: guestData.user.displayName,
                  photoURL: guestData.user.photoURL,
                  providerId: 'local',
                  profile: guestData.profile,
                  updatedAt: Date.now(),
                  emailVerified: true,
                });
                return;
              }
            }
          } catch {
            // Fall back to local-only guest profile when offline
          }

          if (!mounted || completingAuthRef.current || isLoggingOut.current || cached) return;
          const guestId = `guest_scholar_${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
          const guestUser = {
            uid: guestId,
            email: 'guest@padhlo.app',
            displayName: 'Guest Scholar',
            photoURL: '🦊',
            emailVerified: true,
          };
          const guestProfile: StudentProfile = {
            name: 'Guest Scholar',
            class: selectedClass || 'CBSE Class 10',
            school: 'Padhlo Guest Space',
            photoURL: '🦊',
            level: 'average',
            time: 60,
            secondLanguage: 'hindi',
            streak: { count: 1, lastActiveDate: new Date().toISOString() },
            role: 'student',
            plan: 'free',
            isOnboarded: true,
          };
          setUser(createCompatibleUser(guestUser));
          setProfile(guestProfile);
          saveStoredSession({
            uid: guestId,
            email: guestUser.email,
            displayName: guestUser.displayName,
            photoURL: guestUser.photoURL,
            providerId: 'local',
            profile: guestProfile,
            updatedAt: Date.now(),
            emailVerified: true,
          });
        };

        try {
          const res = await secureFetch('/api/auth/session');
          if (!mounted || completingAuthRef.current) return;
          if (res.ok) {
            const data = await res.json();
            if (data?.authenticated && data.user && data.profile && !isLoggingOut.current) {
              serverEntitlementRef.current = {
                uid: data.user.uid,
                role: data.profile.role,
                plan: data.profile.plan,
                billingCycle: data.profile.billingCycle,
                planExpiresAt: data.profile.planExpiresAt,
                lastPaymentId: data.profile.lastPaymentId,
              };
              if (data.token) {
                try {
                  localStorage.setItem('vidypath_session_token', data.token);
                } catch {}
              }
              setUser(createCompatibleUser(data.user));
              setProfile(data.profile);
              saveStoredSession({
                uid: data.user.uid,
                email: data.user.email,
                displayName: data.user.displayName,
                photoURL: data.user.photoURL,
                providerId: 'local',
                profile: data.profile,
                updatedAt: Date.now(),
                emailVerified: Boolean(data.user.emailVerified),
              });
            } else {
              await provisionGuestSession();
            }
          } else {
            await provisionGuestSession();
          }
        } catch {
          await provisionGuestSession();
        } finally {
          if (mounted) setLoading(false);
        }
      }
    });

    return () => {
      mounted = false;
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

    if (useRedirect) {
      await signInWithRedirect(auth, provider);
      return false;
    }

    completingAuthRef.current = true;
    try {
      const credential = await signInWithPopup(auth, provider);
      if (!credential?.user) {
        throw new Error('Google Sign-In returned without an authenticated user.');
      }

      const u = credential.user;
      const userProfile = await syncAndEnsureUserProfile(u, selectedClass);
      setUser(u);
      setProfile(userProfile);
      setAuthModalOpen(false);
      return true;
    } catch (error: any) {
      if (
        error?.code === 'auth/popup-closed-by-user' ||
        error?.code === 'auth/cancelled-popup-request'
      ) {
        return false;
      }
      if (error?.code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, provider);
        return false;
      }
      throw error;
    } finally {
      completingAuthRef.current = false;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Email and password are required.');
    }

    let firebaseUser: User | null = null;
    let loggedInProfile: StudentProfile | null = null;
    let activeUid = '';
    let isVerified = false;

    completingAuthRef.current = true;
    try {
      // 1. Try Firebase Auth first
      try {
        const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        firebaseUser = credential.user;
        activeUid = firebaseUser.uid;
        isVerified = Boolean(firebaseUser.emailVerified);

        // Sync verified Firebase user to server session & get authoritative plan/role
        const idToken = await firebaseUser.getIdToken();
        const syncRes = await secureFetch('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            email: cleanEmail,
            name: firebaseUser.displayName || undefined,
          }),
        });
        if (syncRes.ok) {
          const data = await syncRes.json();
          if (data.token) {
            try {
              localStorage.setItem('vidypath_session_token', data.token);
            } catch {}
          }
          if (data.profile) {
            loggedInProfile = data.profile;
          }
        }
      } catch (fbErr: any) {
        if (fbErr?.code === 'auth/too-many-requests') {
          throw new Error('Too many failed sign-in attempts. Please wait a few minutes and try again.');
        }
        if (fbErr?.code === 'auth/user-disabled') {
          throw new Error('This account has been disabled.');
        }
        if (fbErr?.code === 'auth/invalid-email') {
          throw fbErr;
        }

        // 2. Fall back to server password verification (e.g., if email/password provider disabled in Firebase or local account)
        const res = await secureFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });

        let data: any = null;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (!res.ok || !data?.success || !data.user || !data.profile) {
          if (res.status === 429 && data?.error) {
            throw new Error(data.error);
          }
          if (
            fbErr?.code === 'auth/wrong-password' ||
            fbErr?.code === 'auth/invalid-credential' ||
            fbErr?.code === 'auth/user-not-found' ||
            fbErr?.code === 'auth/operation-not-allowed'
          ) {
            throw new Error(data?.error || 'Invalid email or password.');
          }
          throw new Error(data?.error || fbErr?.message || 'Sign in failed.');
        }

        activeUid = data.user.uid;
        loggedInProfile = data.profile;
        isVerified = Boolean(data.user.emailVerified);
        if (data.token) {
          try {
            localStorage.setItem('vidypath_session_token', data.token);
          } catch {}
        }
      }

      const isVerifiedOwner = Boolean(isVerified && OWNER_EMAILS.includes(cleanEmail));

      if (firebaseUser) {
        const userRef = doc(db, 'users', activeUid);
        let docExisted = false;
        let existingDevices: any = [];
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            docExisted = true;
            const existingData = snap.data() as any;
            existingDevices = existingData.activeDevices || [];
            loggedInProfile = { ...(loggedInProfile || {}), ...existingData } as StudentProfile;
          }
        } catch {
          // Ignore read warning
        }

        if (!loggedInProfile) {
          loggedInProfile = {
            name: (firebaseUser.displayName || cleanEmail.split('@')[0] || 'Bright Scholar').slice(0, 120),
            class: selectedClass || 'CBSE Class 10',
            school: '',
            photoURL: firebaseUser.photoURL || '🦊',
            level: 'average',
            time: 60,
            secondLanguage: 'hindi',
            streak: { count: 0, lastActiveDate: '' },
            role: isVerifiedOwner ? 'owner' : 'student',
            plan: 'free',
            isOnboarded: true,
          };
        }

        const updatedDevices = mergeActiveDeviceList(existingDevices);
        try {
          if (!docExisted) {
            const createPayload = sanitizeFirestorePayload({
              name: (loggedInProfile.name || cleanEmail.split('@')[0]).slice(0, 120),
              class: (loggedInProfile.class || selectedClass || 'CBSE Class 10').slice(0, 60),
              school: (loggedInProfile.school || '').slice(0, 200),
              photoURL: (loggedInProfile.photoURL || '🦊').slice(0, 1000),
              level: loggedInProfile.level || 'average',
              time: typeof loggedInProfile.time === 'number' ? loggedInProfile.time : 60,
              secondLanguage: loggedInProfile.secondLanguage || 'hindi',
              streak: loggedInProfile.streak || { count: 0, lastActiveDate: '' },
              isOnboarded: loggedInProfile.isOnboarded ?? true,
              role: isVerifiedOwner ? 'owner' : 'student',
              plan: 'free',
              email: cleanEmail.slice(0, 200),
              emailVerified: isVerified,
              activeDevices: updatedDevices,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(userRef, createPayload);
          } else {
            const safeUpdate = sanitizeFirestorePayload({
              email: cleanEmail.slice(0, 200),
              emailVerified: isVerified,
              activeDevices: updatedDevices,
              updatedAt: serverTimestamp(),
            });
            await setDoc(userRef, safeUpdate, { merge: true });
          }
          deviceRegisteredUidRef.current = activeUid;
        } catch {
          // Ignore non-critical sync warnings
        }
      }

      if (!loggedInProfile) {
        loggedInProfile = {
          name: cleanEmail.split('@')[0],
          class: selectedClass || 'CBSE Class 10',
          school: '',
          photoURL: '🦊',
          level: 'average',
          time: 60,
          secondLanguage: 'hindi',
          streak: { count: 0, lastActiveDate: '' },
          role: 'student',
          plan: 'free',
          isOnboarded: true,
        };
      }

      serverEntitlementRef.current = {
        uid: activeUid,
        role: loggedInProfile.role,
        plan: loggedInProfile.plan,
        billingCycle: loggedInProfile.billingCycle,
        planExpiresAt: loggedInProfile.planExpiresAt,
        lastPaymentId: loggedInProfile.lastPaymentId,
      };

      const resolvedUser =
        firebaseUser ||
        createCompatibleUser({
          uid: activeUid,
          email: cleanEmail,
          displayName: loggedInProfile.name,
          photoURL: loggedInProfile.photoURL || '',
          emailVerified: isVerified,
        });

      saveStoredSession({
        uid: activeUid,
        email: cleanEmail,
        displayName: resolvedUser.displayName,
        photoURL: resolvedUser.photoURL || null,
        providerId: firebaseUser ? 'password' : 'local',
        profile: loggedInProfile,
        updatedAt: Date.now(),
        emailVerified: isVerified,
      });

      saveStoredAccount({
        uid: activeUid,
        email: cleanEmail,
        displayName: resolvedUser.displayName || loggedInProfile.name,
        photoURL: resolvedUser.photoURL || '',
        provider: firebaseUser ? 'password' : 'local',
        profile: loggedInProfile,
        createdAt: new Date().toISOString(),
        emailVerified: isVerified,
      });

      setUser(resolvedUser);
      setProfile(loggedInProfile);
      setAuthModalOpen(false);

      if (firebaseUser) {
        await pushGuestToCloud(activeUid).catch(() => {});
        await pullCloudSync(activeUid).catch(() => {});
      }
    } finally {
      completingAuthRef.current = false;
    }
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
    if (!cleanEmail || !password || password.length < 6) {
      throw new Error('A valid email and a password of at least 6 characters are required.');
    }

    let firebaseUser: User | null = null;
    let activeUid = '';
    let serverProfile: StudentProfile | null = null;

    completingAuthRef.current = true;
    try {
      // 1. Try creating Firebase Auth account first
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        firebaseUser = userCredential.user;
        activeUid = firebaseUser.uid;

        try {
          await updateProfile(firebaseUser, {
            displayName: name.trim(),
            photoURL: photoURL || '🦊',
          });
        } catch {}

        try {
          await sendEmailVerification(firebaseUser);
        } catch {}

        const idToken = await firebaseUser.getIdToken();
        const res = await secureFetch('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            name: name.trim(),
            classVal: classVal || 'CBSE Class 10',
            schoolVal: schoolVal?.trim() || '',
            photoURL: photoURL || '🦊',
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.token) {
            try {
              localStorage.setItem('vidypath_session_token', data.token);
            } catch {}
          }
          if (data.profile) serverProfile = data.profile;
        }
      } catch (fbErr: any) {
        if (
          fbErr?.code === 'auth/operation-not-allowed' ||
          fbErr?.code === 'auth/configuration-not-found'
        ) {
          // Register securely on backend when Firebase email/password signup is disabled
          const res = await secureFetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: cleanEmail,
              password,
              name: name.trim(),
              classVal: classVal || 'CBSE Class 10',
              schoolVal: schoolVal?.trim() || '',
              photoURL: photoURL || '🦊',
            }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.success || !data.user?.uid) {
            throw new Error(data?.error || 'Could not create account.');
          }
          activeUid = data.user.uid;
          serverProfile = data.profile;
          if (data.token) {
            try {
              localStorage.setItem('vidypath_session_token', data.token);
            } catch {}
          }
        } else {
          throw fbErr;
        }
      }

      const studentProfile: StudentProfile = serverProfile || {
        name: name.trim().slice(0, 120),
        class: (classVal || 'CBSE Class 10').slice(0, 60),
        school: (schoolVal?.trim() || '').slice(0, 200),
        photoURL: (photoURL || '🦊').slice(0, 1000),
        level: 'average',
        time: 60,
        secondLanguage: 'hindi',
        streak: { count: 0, lastActiveDate: '' },
        role: 'student',
        plan: 'free',
        isOnboarded: true,
      };

      const initialVerified = Boolean(firebaseUser?.emailVerified);
      const isVerifiedOwner = Boolean(initialVerified && OWNER_EMAILS.includes(cleanEmail));

      if (firebaseUser) {
        const userRef = doc(db, 'users', activeUid);
        try {
          const snap = await getDoc(userRef);
          const updatedDevices = mergeActiveDeviceList(snap.exists() ? (snap.data() as any).activeDevices : []);
          if (!snap.exists()) {
            const createPayload = sanitizeFirestorePayload({
              name: studentProfile.name.slice(0, 120),
              class: studentProfile.class.slice(0, 60),
              school: (studentProfile.school || '').slice(0, 200),
              photoURL: (studentProfile.photoURL || '🦊').slice(0, 1000),
              level: studentProfile.level || 'average',
              time: typeof studentProfile.time === 'number' ? studentProfile.time : 60,
              secondLanguage: studentProfile.secondLanguage || 'hindi',
              streak: studentProfile.streak || { count: 0, lastActiveDate: '' },
              isOnboarded: true,
              role: isVerifiedOwner ? 'owner' : 'student',
              plan: 'free',
              email: cleanEmail.slice(0, 200),
              emailVerified: initialVerified,
              activeDevices: updatedDevices,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(userRef, createPayload);
          } else {
            const safeUpdate = sanitizeFirestorePayload({
              name: studentProfile.name.slice(0, 120),
              class: studentProfile.class.slice(0, 60),
              school: (studentProfile.school || '').slice(0, 200),
              photoURL: (studentProfile.photoURL || '🦊').slice(0, 1000),
              isOnboarded: true,
              email: cleanEmail.slice(0, 200),
              emailVerified: initialVerified,
              activeDevices: updatedDevices,
              updatedAt: serverTimestamp(),
            });
            await setDoc(userRef, safeUpdate, { merge: true });
          }
          deviceRegisteredUidRef.current = activeUid;
        } catch {}
      }

      serverEntitlementRef.current = {
        uid: activeUid,
        role: studentProfile.role,
        plan: studentProfile.plan,
        billingCycle: studentProfile.billingCycle,
        planExpiresAt: studentProfile.planExpiresAt,
      };

      const resolvedUser =
        firebaseUser ||
        createCompatibleUser({
          uid: activeUid,
          email: cleanEmail,
          displayName: name.trim(),
          photoURL: studentProfile.photoURL || '',
          emailVerified: initialVerified,
        });

      saveStoredAccount({
        uid: activeUid,
        email: cleanEmail,
        displayName: name.trim(),
        photoURL: studentProfile.photoURL || '',
        provider: firebaseUser ? 'password' : 'local',
        profile: studentProfile,
        createdAt: new Date().toISOString(),
        emailVerified: initialVerified,
      });

      saveStoredSession({
        uid: activeUid,
        email: cleanEmail,
        displayName: name.trim(),
        photoURL: studentProfile.photoURL || '',
        providerId: firebaseUser ? 'password' : 'local',
        profile: studentProfile,
        updatedAt: Date.now(),
        emailVerified: initialVerified,
      });

      setUser(resolvedUser);
      setProfile(studentProfile);
      setAuthModalOpen(false);

      if (firebaseUser) {
        await pushGuestToCloud(activeUid).catch(() => {});
        await pullCloudSync(activeUid).catch(() => {});
      }
    } finally {
      completingAuthRef.current = false;
    }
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
        isOnboarded: true,
      }),
      ...updates,
    };

    if (
      updates.plan !== undefined ||
      updates.billingCycle !== undefined ||
      updates.planExpiresAt !== undefined ||
      updates.lastPaymentId !== undefined
    ) {
      serverEntitlementRef.current = {
        uid: currentUid,
        role: updatedProfile.role,
        plan: updatedProfile.plan,
        billingCycle: updatedProfile.billingCycle,
        planExpiresAt: updatedProfile.planExpiresAt,
        lastPaymentId: updatedProfile.lastPaymentId,
      };
    }

    setProfile(updatedProfile);

    const session = getStoredSession();
    if (session) {
      session.profile = updatedProfile;
      session.displayName = updatedProfile.name;
      session.photoURL = updatedProfile.photoURL || session.photoURL;
      saveStoredSession(session);
    }

    if (auth.currentUser && (updates.name || updates.photoURL)) {
      try {
        await updateProfile(auth.currentUser, {
          displayName: updates.name || auth.currentUser.displayName,
          photoURL: updates.photoURL || auth.currentUser.photoURL,
        });
      } catch {}
    }

    // Write only user-editable fields to Firestore (role/plan are locked in Firestore rules)
    const safeFirestoreUpdates = stripPrivilegedFields(updates);
    if (Object.keys(safeFirestoreUpdates).length > 0 && auth.currentUser) {
      try {
        const userRef = doc(db, 'users', currentUid);
        await setDoc(
          userRef,
          {
            ...safeFirestoreUpdates,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        devTrace('Firestore profile update notice:', err);
      }
    }
  };

  const sendVerificationEmail = async () => {
    if (auth.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser);
      } catch (err) {
        devTrace('[AuthContext] sendEmailVerification warning:', err);
      }
    }
    try {
      if (user?.email) {
        await secureFetch('/api/auth/send-verification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
      }
    } catch {}
  };

  const checkEmailVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return Boolean(user?.emailVerified);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        const idToken = await auth.currentUser.getIdToken(true);
        const res = await secureFetch('/api/auth/verify-email', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({}),
        });
        if (res.ok) {
          const verifiedUser = { ...auth.currentUser, emailVerified: true } as User;
          setUser(verifiedUser);
          const session = getStoredSession();
          if (session) {
            session.emailVerified = true;
            saveStoredSession(session);
          }
          return true;
        }
      }
    } catch (err) {
      devTrace('[AuthContext] Verification check error:', err);
    }
    return false;
  };

  const manuallyConfirmEmail = async () => {
    const verified = await checkEmailVerificationStatus();
    if (!verified) {
      throw new Error('Please click the verification link sent to your email inbox first.');
    }
  };

  const logout = async () => {
    isLoggingOut.current = true;
    serverEntitlementRef.current = null;
    saveStoredSession(null);
    try {
      localStorage.removeItem('vidypath_session_token');
    } catch {}
    secureFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    try {
      await signOut(auth);
    } catch {}
    setUser(null);
    setProfile(null);
    setTimeout(() => {
      isLoggingOut.current = false;
    }, 500);
  };

  const deleteAccountAndData = async () => {
    const currentUid = user?.uid || auth.currentUser?.uid;
    if (!currentUid) throw new Error('Not authenticated');

    isLoggingOut.current = true;

    // 1. Delete nested Firestore subcollections & docs owned by user
    if (auth.currentUser) {
      const subcollections = [
        'plans',
        'mistakes',
        'progress',
        'flashcards',
        'chatMessages',
        'syncData',
        'custom_pyqs',
      ];
      for (const sub of subcollections) {
        try {
          const snap = await getDocs(collection(db, 'users', currentUid, sub));
          if (!snap.empty) {
            const batch = writeBatch(db);
            snap.docs.forEach((d) => batch.delete(d.ref));
            await batch.commit();
          }
        } catch {}
      }

      try {
        await deleteDoc(doc(db, 'leaderboard', currentUid));
      } catch {}

      try {
        await deleteDoc(doc(db, 'users', currentUid));
      } catch {}
    }

    // 2. Delete backend user record, sessions, orders & redact payment PII
    try {
      const res = await secureFetch('/api/auth/account', {
        method: 'DELETE',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Failed to delete server account data.');
      }
    } catch (err) {
      isLoggingOut.current = false;
      throw err;
    }

    // 3. Delete Firebase Auth identity if active
    if (auth.currentUser) {
      try {
        await deleteUser(auth.currentUser);
      } catch (fbErr: any) {
        // Sign out cleanly if Firebase requires recent re-authentication
        try {
          await signOut(auth);
        } catch {}
        devTrace('[AuthContext] Firebase deleteUser notice:', fbErr?.code || fbErr?.message);
      }
    }

    // 4. Purge localStorage user-scoped keys & caches
    try {
      const prefix = `${currentUid}_`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith(prefix) || k === `user_payments_${currentUid}`)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(USERS_STORAGE_KEY);
      localStorage.removeItem('vidypath_session_token');
    } catch {}

    serverEntitlementRef.current = null;
    setUser(null);
    setProfile(null);
    setTimeout(() => {
      isLoggingOut.current = false;
    }, 500);
  };

  return (
    <AuthContext.Provider
      value={{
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
        deleteAccountAndData,
        selectedClass,
        setSelectedClass,
        sendVerificationEmail,
        checkEmailVerificationStatus,
        manuallyConfirmEmail,
      }}
    >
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
