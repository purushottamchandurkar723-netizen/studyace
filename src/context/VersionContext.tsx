import React, { createContext, useContext, useEffect, useState } from 'react';
import { db, doc, onSnapshot, setDoc } from '../lib/firebase';
import { useAuth } from './AuthContext';

export interface VersionSettings {
  latestVersion: string;
  minimumSupportedVersion: string;
  forceUpdateEnabled: boolean;
  updateMessage: string;
}

const defaultVersionSettings: VersionSettings = {
  latestVersion: 'v6.0.0',
  minimumSupportedVersion: 'v5.0.0',
  forceUpdateEnabled: false,
  updateMessage: 'A new version of Vidya Prabhat is available. Please update to get the latest features.',
};

export const CURRENT_APP_VERSION = 'v6.0.0';

interface VersionContextType {
  versionSettings: VersionSettings;
  updateVersionSettings: (updates: Partial<VersionSettings>) => Promise<void>;
  loading: boolean;
}

const VersionContext = createContext<VersionContextType | undefined>(undefined);

export function VersionProvider({ children }: { children: React.ReactNode }) {
  const [versionSettings, setVersionSettings] = useState<VersionSettings>(defaultVersionSettings);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth(); // Need auth to verify owner

  useEffect(() => {
    const docRef = doc(db, 'app_settings', 'version');
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setVersionSettings({ ...defaultVersionSettings, ...(docSnap.data() as VersionSettings) });
      } else {
        setVersionSettings(defaultVersionSettings);
      }
      setLoading(false);
    }, (error) => {
      console.error("Version fetch error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const updateVersionSettings = async (updates: Partial<VersionSettings>) => {
    const docRef = doc(db, 'app_settings', 'version');
    await setDoc(docRef, {...versionSettings, ...updates}, { merge: true });
  };

  return (
    <VersionContext.Provider value={{ versionSettings, updateVersionSettings, loading }}>
      {children}
    </VersionContext.Provider>
  );
}

export function useVersion() {
  const context = useContext(VersionContext);
  if (context === undefined) {
    throw new Error('useVersion must be used within a VersionProvider');
  }
  return context;
}
