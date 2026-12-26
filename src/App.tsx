/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { SUBJECTS } from './constants';
import { ProgressRecord, Mistake } from './types';
import { loadItem, saveItem, cn } from './lib/utils';
import { Check, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import appLogo from './assets/images/vidypath_app_icon_1781441846760.jpg';

// Components
import Nav from './components/Nav';
import Home from './components/Home';
import Chapters from './components/Chapters';
import Quiz from './components/Quiz';
import Results from './components/Results';
import ProgressTracker from './components/ProgressTracker';
import SmartPractice from './components/SmartPractice';
import StudyPlanner from './components/StudyPlanner';
import BoardTest from './components/BoardTest';
import AITools from './components/AITools';
import MistakeBook from './components/MistakeBook';
import ChapterHub from './components/ChapterHub';
import SamplePapers from './components/SamplePapers';
import DateSheet from './components/DateSheet';
import Toast from './components/Toast';
import BottomNav from './components/BottomNav';
import Profile from './components/Profile';
import Leaderboard from './components/Leaderboard';
import RevisionCenter from './components/RevisionCenter';
import MasteryDashboard from './components/MasteryDashboard';
import ExamReadinessDashboard from './components/ExamReadinessDashboard';
import AuthModal from './components/AuthModal';
import AdminDashboard from './components/AdminDashboard';
import TesterDashboard from './components/TesterDashboard';
import TeacherDashboard from './components/TeacherDashboard';
import TeacherCompanionHub from './components/TeacherCompanionHub';

import Subscription from './components/Subscription';
import ResourceLibrary from './components/ResourceLibrary';
import VersionCheck from './components/VersionCheck';
import DailyDPP from './components/DailyDPP';
import NotificationPanel from './components/NotificationPanel';
import { subscribeToNotifications } from './services/notificationService';
import { AppNotification } from './types';
import ClassOnboardingGate from './components/ClassOnboardingGate';
import ScreenshotBlocker from './components/ScreenshotBlocker';
import { AuthProvider, useAuth, OWNER_EMAILS } from './context/AuthContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { VersionProvider } from './context/VersionContext';
import { trackVisit, getAnalyticsConsent, setAnalyticsConsent, AnalyticsConsentStatus } from './services/analytics';

export type Screen = 
  | 'home' 
  | 'chapters' 
  | 'quiz' 
  | 'results' 
  | 'tracker' 
  | 'smart-practice' 
  | 'planner' 
  | 'board-test' 
  | 'ai-tools' 
  | 'mistake-book'
  | 'chapter-hub'
  | 'sample-papers'
  | 'date-sheet'
  | 'profile'
  | 'leaderboard'
  | 'revision-center'
  | 'mastery-dashboard'
  | 'exam-readiness'
  | 'admin-dashboard'
  | 'teacher-dashboard'
  | 'teacher-companion'
  | 'subscription'
  | 'resources'
  | 'dpp';

function AppInner() {
  const { user, profile, loading, isAuthModalOpen, setAuthModalOpen, selectedClass, setSelectedClass, updateProfileCustom, logout } = useAuth();
  const { settings, loading: settingsLoading } = useSettings();
  const [screen, setScreen] = useState<Screen>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('screen') === 'companion' || params.get('companion') === 'true') {
        return 'teacher-companion';
      }
    } catch (e) {}
    return 'home';
  });
  const [onboardClass, setOnboardClass] = useState<string>('');
  const [currentSubject, setCurrentSubject] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [quizResults, setQuizResults] = useState<any>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadItem('vidypath_theme', 'light'));
  const [consentStatus, setConsentStatus] = useState<AnalyticsConsentStatus>(() => getAnalyticsConsent());
  const [footerLegalModal, setFooterLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    const onConsentChange = (e: any) => {
      if (e?.detail === 'granted' || e?.detail === 'denied') {
        setConsentStatus(e.detail);
      }
    };
    window.addEventListener('vidypath-consent-changed', onConsentChange);
    return () => window.removeEventListener('vidypath-consent-changed', onConsentChange);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveItem('vidypath_theme', theme);
  }, [theme]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<string | null>(null);

  // Notifications State & Real-time Listener
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const [isNotificationPanelOpen, setIsNotificationPanelOpen] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = subscribeToNotifications(user?.uid, (notifs, unread) => {
      setNotifications(notifs);
      setUnreadNotificationsCount(unread);
    });
    return () => unsubscribe();
  }, [user?.uid]);

  const navigateTo = (
    s: Screen, 
    subKey: string | null = null, 
    chIdx: number | null = null, 
    topic: string | null = null,
    tab: string | null = null
  ) => {
    if (subKey) setCurrentSubject(subKey);
    if (chIdx !== null) setSelectedChapter(chIdx);
    setSelectedTopic(topic);
    setSelectedTab(tab);
    setScreen(s);
    window.scrollTo(0, 0);

    // Track active student platform interaction
    trackVisit(s);
  };

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  if (loading || settingsLoading) {
    return (
      <div className="min-h-screen bg-bg text-ink flex flex-col items-center justify-center p-8 font-sans">
        <div className="flex flex-col items-center space-y-5 text-center">
          <img 
            src={appLogo} 
            alt="Padhlo Logo" 
            className="w-20 h-20 rounded-[28px] shadow-2xl border-4 border-surface shadow-orange/10 transition-transform duration-500 animate-pulse"
          />
          <div className="space-y-1.5">
            <h1 className="text-2xl font-display text-ink leading-tight">Padhlo</h1>
            <p className="text-[10px] uppercase tracking-widest font-black text-ink3">Loading student session...</p>
          </div>
        </div>
      </div>
    );
  }

  if (profile?.role === 'tester') {
    return <TesterDashboard />;
  }

  // Bypassed mandatory login gate so users can use the app immediately without signing in
  /*
  if (!user) {
    return <AuthModal onClose={() => {}} isMandatory={true} />;
  }
  */

  // Mandatory Class Selection Onboarding Gate for new accounts
  if (user && (!profile || !profile.isOnboarded || !profile.class)) {
    return (
      <ClassOnboardingGate 
        onComplete={() => navigateTo('home')}
        showToast={showToast}
      />
    );
  }

  return (
    <div key={user?.uid || 'guest'} className="min-h-screen bg-bg text-ink flex flex-col font-sans">
      <VersionCheck />
      <Nav 
        theme={theme} 
        toggleTheme={toggleTheme} 
        navigateTo={navigateTo} 
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenNotifications={() => setIsNotificationPanelOpen(true)}
      />

      <main className="flex-1 overflow-x-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={screen}
            initial={{ opacity: 0, y: 10, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full"
          >
            {screen === 'home' && <Home navigateTo={navigateTo} showToast={showToast} />}
            {screen === 'chapters' && currentSubject && (
              <Chapters 
                subjectKey={currentSubject} 
                navigateTo={navigateTo} 
              />
            )}
            {screen === 'chapter-hub' && currentSubject && (
              <ChapterHub 
                subjectKey={currentSubject} 
                chapterIndex={selectedChapter}
                initialTab={selectedTab}
                initialTopic={selectedTopic}
                navigateTo={navigateTo}
                showToast={showToast}
              />
            )}
            {screen === 'quiz' && currentSubject && selectedChapter !== null && (
              <Quiz 
                subjectKey={currentSubject} 
                chapterIndex={selectedChapter} 
                topic={selectedTopic || undefined}
                setResults={setQuizResults}
                navigateTo={navigateTo}
                showToast={showToast}
              />
            )}
            {screen === 'results' && quizResults && (
                <Results 
                  results={quizResults} 
                  navigateTo={navigateTo} 
                />
            )}
            {screen === 'tracker' && (
              <ProgressTracker navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'smart-practice' && (
              <SmartPractice navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'planner' && (
              <StudyPlanner navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'board-test' && (
              <BoardTest navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'ai-tools' && (
              <AITools navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'mistake-book' && (
              <MistakeBook navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'sample-papers' && (
              <SamplePapers navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'date-sheet' && (
              <DateSheet navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'profile' && (
              <Profile navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'leaderboard' && (
              <Leaderboard navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'revision-center' && (
              <RevisionCenter navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'mastery-dashboard' && (
              <MasteryDashboard navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'exam-readiness' && (
              <ExamReadinessDashboard navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'admin-dashboard' && (profile?.role === 'owner' ? (
              <AdminDashboard navigateTo={navigateTo} showToast={showToast} />
            ) : (
              <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-8 bg-surface border border-border rounded-[32px] max-w-md mx-auto my-12 shadow-3xs">
                <span className="text-4xl text-orange">🔒</span>
                <h2 className="text-xl font-display font-black text-ink mt-4">Access Denied</h2>
                <p className="text-ink3 text-xs mt-1 leading-relaxed">Students are not permitted in the executive panel. Feel free to continue using student desk operations.</p>
                <button onClick={() => navigateTo('home')} className="mt-6 px-4 py-2 bg-orange hover:bg-orange/95 text-white rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer active:scale-95 transition-all shadow-md shadow-orange/15">
                  Back to Student Desk
                </button>
              </div>
            ))}
            {screen === 'subscription' && (
              <Subscription navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'resources' && (
              <ResourceLibrary navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'teacher-dashboard' && (
              <TeacherDashboard navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'teacher-companion' && (
              <TeacherCompanionHub navigateTo={navigateTo} showToast={showToast} />
            )}
            {screen === 'dpp' && (
              <DailyDPP navigateTo={navigateTo} showToast={showToast} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="max-w-[860px] mx-auto w-full px-4 py-4 pb-24 text-center text-[11px] text-ink3 flex flex-wrap items-center justify-center gap-3 border-t border-border/50">
        <span>Padhlo Learning Platform</span>
        <span>•</span>
        <button
          type="button"
          onClick={() => setFooterLegalModal('privacy')}
          className="hover:text-ink underline cursor-pointer"
        >
          Privacy Policy
        </button>
        <span>•</span>
        <button
          type="button"
          onClick={() => setFooterLegalModal('terms')}
          className="hover:text-ink underline cursor-pointer"
        >
          Terms of Use
        </button>
        <span>•</span>
        <button
          type="button"
          onClick={() => navigateTo('profile')}
          className="hover:text-ink underline cursor-pointer"
        >
          Privacy & Data Controls
        </button>
      </footer>

      {consentStatus === 'unset' && (
        <div className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-40 bg-surface border border-border rounded-2xl shadow-2xl p-4 text-left space-y-2.5 animate-fadeUp">
          <div className="text-xs font-bold text-ink">Analytics & Study Telemetry</div>
          <p className="text-[11px] text-ink3 leading-relaxed">
            Allow optional learning analytics so Padhlo can personalize revision stats? Core study features work either way.
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setAnalyticsConsent('denied');
                setConsentStatus('denied');
              }}
              className="px-3 py-1.5 rounded-xl border border-border text-[10px] font-bold text-ink2 hover:bg-surface2 cursor-pointer"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => {
                setAnalyticsConsent('granted');
                setConsentStatus('granted');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-orange text-white text-[10px] font-black uppercase tracking-wider cursor-pointer"
            >
              Accept
            </button>
          </div>
        </div>
      )}

      {footerLegalModal && (
        <div
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFooterLegalModal(null)}
        >
          <div
            className="bg-surface border border-border rounded-3xl max-w-md w-full p-6 space-y-4 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-black uppercase tracking-wider text-ink">
              {footerLegalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
            </h3>
            {footerLegalModal === 'privacy' ? (
              <div className="text-xs text-ink2 space-y-2 leading-relaxed max-h-64 overflow-y-auto">
                <p>Padhlo collects your account profile, class selection, quiz scores, study plans, and optional feedback screenshots to run your workspace.</p>
                <p>Sub-processors: Google Firebase (auth & database sync), Google Gemini and Groq (server-side AI tutoring/grading), and Razorpay (payment checkout).</p>
                <p>Account records persist until you delete your account via Profile → Delete Account & Erase All Data.</p>
              </div>
            ) : (
              <div className="text-xs text-ink2 space-y-2 leading-relaxed max-h-64 overflow-y-auto">
                <p>Use Padhlo fairly for personal CBSE exam preparation. Automated scraping, API abuse, and redistribution of paid study resources are prohibited.</p>
                <p>Paid subscriptions are fixed-period passes with clear duration and in-app cancellation from the Subscription page.</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setFooterLegalModal(null)}
              className="w-full py-2.5 bg-orange text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <Toast message={toastMsg} />
      <ScreenshotBlocker />
      <BottomNav currentScreen={screen} navigateTo={navigateTo} />

      <NotificationPanel 
        isOpen={isNotificationPanelOpen}
        onClose={() => setIsNotificationPanelOpen(false)}
        notifications={notifications}
        unreadCount={unreadNotificationsCount}
        navigateTo={navigateTo}
        showToast={showToast}
      />

      {isAuthModalOpen && (
        <AuthModal onClose={() => setAuthModalOpen(false)} />
      )}

      {user && profile && profile.isOnboarded === false && (
        <div className="fixed inset-0 z-110 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
          <div className="bg-surface max-w-md w-full rounded-[40px] border border-border p-8 shadow-2xl relative text-center space-y-6 animate-scaleIn">
            <div className="flex flex-col items-center gap-2">
              <span className="text-4xl animate-bounce">🎒</span>
              <h3 className="text-xl font-display font-black tracking-tight text-ink mt-2">Welcome to Padhlo!</h3>
              <p className="text-xs text-ink3 max-w-xs leading-relaxed">Let's set up your personalized learning dashboard first. Ready to master your syllabus?</p>
            </div>

            <div className="space-y-3 pt-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-ink3 text-left ml-2">Which grade are you studying in? <span className="text-rose-500 font-bold">*</span></p>
              
              <div className="grid grid-cols-1 gap-2.5 text-left">
                {['CBSE Class 10', 'CBSE Class 9', 'CBSE Class 8']
                  .filter(cls => {
                    if (cls === 'CBSE Class 10') return settings.class10Enabled;
                    if (cls === 'CBSE Class 9') return settings.class9Enabled;
                    if (cls === 'CBSE Class 8') return settings.class8Enabled;
                    return false;
                  })
                  .map((cls) => {
                  const isSelected = onboardClass === cls;
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setOnboardClass(cls)}
                      className={cn(
                        "w-full px-5 py-4 rounded-2xl border text-left flex items-center justify-between transition-all active:scale-95 duration-150 cursor-pointer",
                        isSelected 
                          ? "border-orange bg-orange/5 text-orange ring-2 ring-orange/15 scale-102 font-bold" 
                          : "border-border hover:border-slate-300 text-ink bg-surface2/30"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-lg">📚</span>
                        <div className="text-left">
                          <span className="text-xs font-bold block">{cls}</span>
                          <span className="text-[9px] text-ink3 tracking-tight">
                            {cls === 'CBSE Class 10' ? 'Complete board curriculum' : 'Subject notes & worksheets'}
                          </span>
                        </div>
                      </div>
                      <div className={cn(
                        "w-5 h-5 rounded-full border flex items-center justify-center",
                        isSelected ? "border-orange bg-orange text-white" : "border-ink3"
                      )}>
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={async () => {
                if (!onboardClass) return;
                try {
                  await setSelectedClass(onboardClass);
                  await updateProfileCustom({ 
                    isOnboarded: true,
                    class: onboardClass
                  });
                  showToast(`🎉 Dashboard unlocked for ${onboardClass}!`);
                } catch (err: any) {
                  showToast("Failed to complete setup: " + err.message);
                }
              }}
              disabled={!onboardClass}
              className={cn(
                "w-full py-4 text-xs font-black uppercase tracking-widest rounded-2xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2",
                onboardClass 
                  ? "bg-gradient-to-r from-orange to-amber-500 hover:from-orange/95 hover:to-amber-500/95 text-white cursor-pointer" 
                  : "bg-ink/10 text-ink/30 cursor-not-allowed border border-dashed border-border pointer-events-none"
              )}
            >
              <span>Get Started • Enter Classroom</span>
              <Sparkles className={cn("w-4 h-4 text-amber-300", onboardClass && "animate-pulse")} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <VersionProvider>
          <AppInner />
        </VersionProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
