import React, { createContext, useContext, useEffect, useState } from 'react';
import { db, doc, onSnapshot, setDoc, updateDoc } from '../lib/firebase';

export interface AppSettings {
  appEnabled: boolean;
  latestVersion: string;
  forceUpdate: boolean;
  premiumEnabled: boolean;
  premiumFeatures: string[];
  freeTrialEnabled: boolean;
  aiEnabled: boolean;
  aiDailyLimit: number;
  aiPremiumUnlimited: boolean;
  class8Enabled: boolean;
  class9Enabled: boolean;
  class10Enabled: boolean;
  liveClassesEnabled: boolean;
  lecturesEnabled: boolean;
  notesEnabled: boolean;
  quizzesEnabled: boolean;
  plannerEnabled: boolean;
  questionBankEnabled: boolean;
  subscriptionMonthlyPrice: number;
  subscriptionQuarterlyPrice: number;
  subscriptionAnnualPrice: number;
  signupEnabled: boolean;
}

const defaultSettings: AppSettings = {
  appEnabled: true,
  latestVersion: "v6.0",
  forceUpdate: false,
  premiumEnabled: true,
  premiumFeatures: ['smart-practice', 'board-test', 'custom-planner', 'ai-chat', 'analytics', 'offline', 'premium-notes', 'custom-quizzes'],
  freeTrialEnabled: false,
  aiEnabled: true,
  aiDailyLimit: 20,
  aiPremiumUnlimited: true,
  class8Enabled: true,
  class9Enabled: true,
  class10Enabled: true,
  liveClassesEnabled: true,
  lecturesEnabled: true,
  notesEnabled: true,
  quizzesEnabled: true,
  plannerEnabled: true,
  questionBankEnabled: true,
  subscriptionMonthlyPrice: 299,
  subscriptionQuarterlyPrice: 719,
  subscriptionAnnualPrice: 2149,
  signupEnabled: true
};

interface SettingsContextType {
  settings: AppSettings;
  updateSettings: (updates: Partial<AppSettings>) => Promise<void>;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem('vidypath_app_settings');
      if (raw) return { ...defaultSettings, ...JSON.parse(raw) };
    } catch (e) {}
    return defaultSettings;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('vidypath_app_settings');
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      setLoading(false);
    }, 2500);

    const docRef = doc(db, 'app_settings', 'global');
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      clearTimeout(fallbackTimer);
      if (docSnap.exists()) {
        const merged = { ...defaultSettings, ...(docSnap.data() as AppSettings) };
        setSettings(merged);
        try {
          localStorage.setItem('vidypath_app_settings', JSON.stringify(merged));
        } catch (e) {}
      } else {
        setSettings(defaultSettings);
      }
      setLoading(false);
    }, (error) => {
      clearTimeout(fallbackTimer);
      console.warn("Settings fetch notice:", error);
      setLoading(false);
    });

    return () => {
      clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  const updateSettings = async (updates: Partial<AppSettings>) => {
    const docRef = doc(db, 'app_settings', 'global');
    await setDoc(docRef, {...settings, ...updates}, { merge: true });
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
