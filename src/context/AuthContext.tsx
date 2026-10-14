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
  signIn: (useRedirect?: boolean) => Promise<void>;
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
    fetch('/api/auth/session')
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
    getRedirectResult(auth).then(async (credential) => {
      if (credential?.user) {
        const u = credential.user;
        const cleanEmail = (u.email || '').toLowerCase();
        const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);

        let userProfile: StudentProfile = {
          name: u.displayName || 'Bright Scholar',
          class: selectedClass || 'CBSE Class 10',
          school: '',
          photoURL: u.photoURL || '',
          level: 'average',
          time: 60,
          secondLanguage: 'hindi',
          streak: { count: 0, lastActiveDate: '' },
          role: isOwnerEmail ? 'owner' : 'student',
          plan: 'free',
          isOnboarded: true
        };

        try {
          const userRef = doc(db, 'users', u.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            userProfile = snap.data() as StudentProfile;
          } else {
            await setDoc(userRef, {
              ...userProfile,
              email: cleanEmail,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          }
        } catch (e) {
          console.warn('[AuthContext] Redirect profile fetch notice:', e);
        }

        saveStoredSession({
          uid: u.uid,
          email: u.email,
          displayName: u.displayName || userProfile.name,
          photoURL: u.photoURL || userProfile.photoURL || null,
          providerId: 'google',
          profile: userProfile,
          updatedAt: Date.now()
        });

        saveStoredAccount({
          uid: u.uid,
          email: cleanEmail,
          displayName: u.displayName || userProfile.name,
          photoURL: u.photoURL || userProfile.photoURL,
          provider: 'google',
          profile: userProfile,
          createdAt: new Date().toISOString()
        });

        // Also persist on server
        fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            name: userProfile.name,
            classVal: userProfile.class,
            schoolVal: userProfile.school,
            photoURL: userProfile.photoURL,
            role: userProfile.role
          })
        }).catch(() => {});

        setUser(u);
        setProfile(userProfile);
        setLoading(false);
        await pushGuestToCloud(u.uid);
        await pullCloudSync(u.uid);
      }
    }).catch((err) => {
      console.warn('[AuthContext] Redirect auth check notice:', err?.message || err);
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
        pullCloudSync(u.uid).catch((err: any) => console.warn('[CloudSync] Auth state pull notice:', err));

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
              } catch (err) {
                console.error("Failed to auto-upgrade existing doc owner role:", err);
              }
            }
            if (!data.role) {
              data.role = 'student';
            }
            resolvedProfile = data;
          } else {
            // Document doesn't exist yet, populate default
            const cachedSession = getStoredSession();
            resolvedProfile = cachedSession?.profile || {
              name: u.displayName || 'Bright Scholar',
              class: selectedClass || 'CBSE Class 10',
              school: '',
              photoURL: u.photoURL || '',
              level: 'average',
              time: 60,
              secondLanguage: 'hindi',
              streak: { count: 0, lastActiveDate: '' },
              role: isOwnerEmail ? 'owner' : 'student',
              plan: 'free',
              isOnboarded: true
            };

            try {
              await setDoc(userRef, {
                ...resolvedProfile,
                email: cleanEmail,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            } catch (err) {
              console.warn("[AuthContext] Notice creating default profile document in Firestore:", err);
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
          console.warn("[AuthContext] Profile snapshot listener warning:", err);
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

  const signIn = async (useRedirect: boolean = false) => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    
    if (useRedirect) {
      try {
        await signInWithRedirect(auth, provider);
        return;
      } catch (err) {
        console.warn('Redirect sign-in error:', err);
      }
    }

    try {
      const credential = await signInWithPopup(auth, provider);
      if (credential.user) {
        const u = credential.user;
        const cleanEmail = (u.email || '').toLowerCase();
        const isOwnerEmail = OWNER_EMAILS.includes(cleanEmail);

        let userProfile: StudentProfile = {
          name: u.displayName || 'Bright Scholar',
          class: selectedClass || 'CBSE Class 10',
          school: '',
          photoURL: u.photoURL || '',
          level: 'average',
          time: 60,
          secondLanguage: 'hindi',
          streak: { count: 0, lastActiveDate: '' },
          role: isOwnerEmail ? 'owner' : 'student',
          plan: 'free',
          isOnboarded: true
        };

        try {
          const userRef = doc(db, 'users', u.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            userProfile = snap.data() as StudentProfile;
          } else {
            await setDoc(userRef, {
              ...userProfile,
              email: cleanEmail,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          }
        } catch (fsErr) {
          console.warn('[AuthContext] Firestore sync notice during Google signIn:', fsErr);
        }

        saveStoredSession({
          uid: u.uid,
          email: u.email,
          displayName: u.displayName || userProfile.name,
          photoURL: u.photoURL || userProfile.photoURL || null,
          providerId: 'google',
          profile: userProfile,
          updatedAt: Date.now()
        });

        saveStoredAccount({
          uid: u.uid,
          email: cleanEmail,
          displayName: u.displayName || userProfile.name,
          photoURL: u.photoURL || userProfile.photoURL,
          provider: 'google',
          profile: userProfile,
          createdAt: new Date().toISOString()
        });

        // Persist on server
        fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            name: userProfile.name,
            classVal: userProfile.class,
            schoolVal: userProfile.school,
            photoURL: userProfile.photoURL,
            role: userProfile.role
          })
        }).catch(() => {});

        setUser(u);
        setProfile(userProfile);
        setAuthModalOpen(false);

        await pushGuestToCloud(u.uid);
        await pullCloudSync(u.uid);
      }
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        console.log('User closed the login popup.');
        return;
      }
      if (error.code === 'auth/popup-blocked') {
        console.log('Popup blocked, attempting redirect flow fallback...');
        await signInWithRedirect(auth, provider);
        return;
      }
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
