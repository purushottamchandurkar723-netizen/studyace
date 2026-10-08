import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  auth, 
  db,
  doc, 
  setDoc, 
  serverTimestamp, 
  onSnapshot,
  onAuthStateChanged, 
  signInWithPopup, 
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
  // Batch & Category Entitlements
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

interface AuthContextType {
  user: User | null;
  profile: StudentProfile | null;
  loading: boolean;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  signIn: () => Promise<void>;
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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);

  const [selectedClass, setSelectedClassInternal] = useState<string>(() => {
    try {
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
    
    if (auth.currentUser && profile) {
      try {
        await updateProfileCustom({ class: cls });
      } catch (err) {
        console.error("Failed to update profile class in Cloud:", err);
      }
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mockRole = params.get('mockRole');
    const mockId = params.get('mockId');
    if (mockRole && mockId) {
      (window as any).TEST_MODE = true;
      setUser({ uid: mockId, email: `${mockId}@test.com` } as any);
      setProfile({
        name: `Test ${mockRole === 'teacher' ? 'Teacher' : 'Student'}`,
        class: 'CBSE Class 10',
        role: mockRole as any,
        level: 'average',
        time: 60,
        secondLanguage: 'hindi',
        isOnboarded: true
      });
      setLoading(false);
      return;
    }

    let unsubscribeProfile: (() => void) | null = null;

    // Check if user returned from redirect callback flow
    getRedirectResult(auth).then(async (credential) => {
      if (credential?.user) {
        setUser(credential.user);
        await pushGuestToCloud(credential.user.uid);
        await pullCloudSync(credential.user.uid);
      }
    }).catch((err) => {
      console.warn('[AuthContext] Redirect auth check notice:', err?.message || err);
    });

    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (u) {
        // Automatically sync all learning progress keys from Cloud back to localStorage
        pullCloudSync(u.uid).catch((err: any) => console.error('[CloudSync] Auth state pull failed:', err));

        const userRef = doc(db, 'users', u.uid);
        
        // Listen to User Profile changes in real-time
        unsubscribeProfile = onSnapshot(userRef, async (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data() as StudentProfile;
            const isOwnerEmail = u.email && OWNER_EMAILS.includes(u.email.toLowerCase());
            // Auto-upgrade existing owners if missing role or matches list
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
            setProfile(data);
            setLoading(false);
          } else {
            // Document doesn't exist, register default profile
            const isOwnerEmail = u.email && OWNER_EMAILS.includes(u.email.toLowerCase());
            const defaultProfile: StudentProfile = {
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
                ...defaultProfile,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
              setProfile(defaultProfile);
            } catch (err) {
              console.error("Error creating default profile document:", err);
            }
            setLoading(false);
          }
        }, (err) => {
          console.error("Profile snapshot listener error:", err);
          setLoading(false);
        });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
    };
  }, []);

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      const credential = await signInWithPopup(auth, provider);
      if (credential.user) {
        setUser(credential.user);
        await pushGuestToCloud(credential.user.uid);
        await pullCloudSync(credential.user.uid);
        setAuthModalOpen(false);
      }
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        console.log('User closed the login popup.');
        return;
      }
      throw error;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    if (credential.user) {
      setUser(credential.user);
      await pushGuestToCloud(credential.user.uid);
      await pullCloudSync(credential.user.uid);
      setAuthModalOpen(false);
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
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const u = userCredential.user;

    // Update Auth profile representation
    await updateProfile(u, {
      displayName: name,
      photoURL: photoURL || ''
    });

    // Create user profile document in Firestore
    const userRef = doc(db, 'users', u.uid);
    const isOwnerEmail = email && OWNER_EMAILS.includes(email.toLowerCase());
    const studentProfile: StudentProfile = {
      name,
      class: classVal,
      school: schoolVal || '',
      photoURL: photoURL || '',
      level: 'average',
      time: 60,
      secondLanguage: 'hindi',
      streak: { count: 0, lastActiveDate: '' },
      role: isOwnerEmail ? 'owner' : 'student',
      plan: 'free',
      isOnboarded: true
    };

    await setDoc(userRef, {
      ...studentProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    setUser(u);
    setProfile(studentProfile);
    setAuthModalOpen(false);

    // Migrate student workspace progress from legacy guest space
    await pushGuestToCloud(u.uid);
    await pullCloudSync(u.uid);
  };

  const updateProfileCustom = async (updates: Partial<StudentProfile>) => {
    if (!auth.currentUser) throw new Error('Not authenticated');
    const userRef = doc(db, 'users', auth.currentUser.uid);
    
    // Sync to auth profile if name or photoURL changes
    if (updates.name || updates.photoURL) {
      await updateProfile(auth.currentUser, {
        displayName: updates.name || auth.currentUser.displayName,
        photoURL: updates.photoURL || auth.currentUser.photoURL
      });
    }

    await setDoc(userRef, {
      ...updates,
      updatedAt: serverTimestamp()
    }, { merge: true });
  };

  const logout = async () => {
    await signOut(auth);
    window.location.reload();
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
