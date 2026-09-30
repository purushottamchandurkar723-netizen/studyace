/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Screen } from '../App';
import { SUBJECTS, CLASS_SUBJECTS } from '../constants';
import { loadItem, saveItem, cn } from '../lib/utils';
import { getSyllabusAggregateStats, getAutomatedTodaysTasks, calculateChapterMastery } from '../utils/masteryHelper';
import { motion, AnimatePresence } from 'motion/react';
import { ProgressRecord } from '../types';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { db, handleFirestoreError, OperationType, doc, getDoc, setDoc, serverTimestamp, collection, onSnapshot } from '../lib/firebase';
import { 
  Video,
  Bell, 
  Zap, 
  FlaskConical, 
  PenTool, 
  LayoutGrid, 
  Calendar, 
  FileText, 
  Skull, 
  ClipboardList, 
  ChevronRight,
  TrendingUp,
  Flame,
  Target,
  RefreshCw,
  Clock,
  UserPlus,
  Book,
  Check,
  MessageSquare,
  Sparkles,
  Trophy,
  X,
  ShieldCheck,
  Search,
  ArrowRight,
  BookOpen,
  Play,
  CheckCircle2,
  Send,
  FolderOpen
} from 'lucide-react';
import DoubtSolverChat from './DoubtSolverChat';
import LiveClassPlayer from './LiveClassPlayer';
import { fetchLiveCBSEUpdates, CBSEUpdate } from '../services/newsService';
import { getBadgeStatuses } from '../utils/badgeHelper';
import { getStreakStatus } from '../lib/streak';

interface HomeProps {
  navigateTo: (s: Screen, subKey?: string | null, chIdx?: number | null, topic?: string | null, tab?: string | null) => void;
  showToast: (msg: string) => void;
}

export default function Home({ navigateTo, showToast }: HomeProps) {
  const { user, profile, setAuthModalOpen, selectedClass, setSelectedClass } = useAuth();
  const { settings } = useSettings();
  
  const [activeStreamClass, setActiveStreamClass] = useState<any>(null);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const [comingSoonSubject, setComingSoonSubject] = useState<{ key: string, label: string, icon: string } | null>(null);
  const [comingSoonPriorityTopic, setComingSoonPriorityTopic] = useState('');
  const [comingSoonFeatureList, setComingSoonFeatureList] = useState<string[]>([]);
  const [isSubmittingVote, setIsSubmittingVote] = useState(false);
  const [voteSubmitted, setVoteSubmitted] = useState(false);

  const [progStats, setProgStats] = useState({ avgPct: 0, count: 0, weakChapter: '' });
  const [streak, setStreak] = useState({ count: 0 });
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebratedStreak, setCelebratedStreak] = useState(0);
  const [updates, setUpdates] = useState<CBSEUpdate[]>(() => loadItem('vidypath_cached_updates', []));
  const [showUpdates, setShowUpdates] = useState(false);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [activeLanguage, setActiveLanguage] = useState<string>(() => loadItem('vidypath_active_language', 'hindi'));
  const [syncing, setSyncing] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [adaptivePlan, setAdaptivePlan] = useState<any>(() => loadItem('vidypath_adaptive_plan', null));
  const [completedTasks, setCompletedTasks] = useState<string[]>(() => {
    const lastReset = loadItem('vidypath_tasks_reset_date', '');
    const today = new Date().toDateString();
    if (lastReset !== today) {
      saveItem('vidypath_tasks_reset_date', today);
      saveItem('vidypath_completed_tasks_today', []);
      return [];
    }
    return loadItem('vidypath_completed_tasks_today', []);
  });

  const [revDueCount, setRevDueCount] = useState(0);
  const [liveClasses, setLiveClasses] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastStudied, setLastStudied] = useState<any>(() => loadItem('vidypath_last_studied', null));
  const [doubtInput, setDoubtInput] = useState('');
  const [chatInitialQuery, setChatInitialQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'all' | 'stem' | 'humanities'>('all');

  const handleAskDoubt = (questionText?: string) => {
    const q = (questionText || doubtInput).trim();
    if (!q) return;
    setChatInitialQuery(q);
    setIsChatOpen(true);
    setDoubtInput('');
  };

  useEffect(() => {
    const item = loadItem('vidypath_last_studied', null);
    if (item) setLastStudied(item);
  }, []);



  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'liveClasses'), (snapshot) => {
      const classes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
      setLiveClasses(classes);
    }, (error) => {
      console.error(error);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleStreakUpdate = (e: any) => {
      if (e.detail?.updatedStreak) {
        setStreak(e.detail.updatedStreak);
        if (e.detail.justExtended) {
          setCelebratedStreak(e.detail.updatedStreak.count);
          setShowCelebration(true);
        }
      }
    };
    window.addEventListener('vidypath-streak-updated', handleStreakUpdate);
    return () => window.removeEventListener('vidypath-streak-updated', handleStreakUpdate);
  }, []);

  useEffect(() => {
    try {
      const compChaps = loadItem<Record<string, number>>('vidypath_ft_completed_chapters_val', {});
      const ftDay = loadItem<number>('vidypath_ft_day_val', 1);
      const intervals = [3, 7, 15, 30];
      let dueCount = 0;
      const autoReschedule = loadItem<boolean>('vidypath_rev_auto_reschedule', true);

      Object.entries(compChaps).forEach(([chapName, completionDay]) => {
        let subKey = 'maths';
        Object.entries(SUBJECTS).forEach(([key, sub]) => {
          if (sub.chapters.some(c => c.name === chapName)) {
            subKey = key;
          }
        });

        const mastery = calculateChapterMastery(subKey, chapName);
        const revsCount = mastery.state.revisions_count || 0;

        if (revsCount < 4) {
          const originalDueDay = completionDay + intervals[revsCount];
          let dueDay = originalDueDay;
          if (dueDay < ftDay && autoReschedule) {
            dueDay = ftDay;
          }
          if (dueDay === ftDay) {
            dueCount++;
          }
        }
      });
      setRevDueCount(dueCount);
    } catch (e) {
      console.error('Error calculating home due revisions:', e);
    }
  }, []);

  // Sync Language and Streak from Cloud
  useEffect(() => {
    if (!user) return;
    const fetchPref = async () => {
      setSyncing(true);
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          const data = snap.data() as any;
          if (data.secondLanguage) {
            setActiveLanguage(data.secondLanguage);
            saveItem('vidypath_active_language', data.secondLanguage);
          }
          if (data.streak) {
            const cloudStreak = data.streak;
            const localStreak = loadItem<any>('vidypath_streak_v1', null);
            
            if (localStreak) {
              const cloudVal = cloudStreak.count || 0;
              const localVal = localStreak.count || 0;
              
              if (cloudVal > localVal) {
                saveItem('vidypath_streak_v1', cloudStreak);
                setStreak(cloudStreak);
              } else if (localVal > cloudVal) {
                setDoc(doc(db, 'users', user.uid), {
                  streak: localStreak
                }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`));
              }
            } else {
              saveItem('vidypath_streak_v1', cloudStreak);
              setStreak(cloudStreak);
            }
          }
        }
        
        // Also sync plan if not in local
        const planSnap = await getDoc(doc(db, 'users', user.uid, 'plans', 'current'));
        if (planSnap.exists()) {
          setAdaptivePlan(planSnap.data());
          saveItem('vidypath_adaptive_plan', planSnap.data());
        }
      } catch (e: any) {
        if (e && (e.code === 'unavailable' || e.message?.includes('offline') || e.message?.includes('network') || e.message?.includes('fetch'))) {
          console.warn('VidyPath is operating in offline mode. Synced cloud settings will reload when online connection is restored.');
        } else {
          console.error('Cloud pref fetch failed:', e);
        }
      } finally {
        setSyncing(false);
      }
    };
    fetchPref();
  }, [user]);

  useEffect(() => {
    const allProg = loadItem<Record<string, ProgressRecord>>('vidypath_progress_v4', {});
    const records = Object.values(allProg);
    
    if (records.length > 0) {
      const avg = Math.round(records.reduce((s: number, r: ProgressRecord) => s + (r.bestScore / r.totalOut) * 100, 0) / records.length);
      const weak = records.find((r: ProgressRecord) => (r.bestScore / r.totalOut) * 100 < 50);
      setProgStats({
        avgPct: avg,
        count: records.length,
        weakChapter: weak ? weak.chapterName : ''
      });
    }

    // Evaluate streak status cleanly without unauthorized auto-increment
    const streakInfo = getStreakStatus();
    setStreak(streakInfo.streak);

    // Check badge status on current streak count
    const currentProgressRecords = Object.values(loadItem<Record<string, any>>('vidypath_progress_v4', {}));
    const badges = getBadgeStatuses(streakInfo.currentCount, currentProgressRecords as any);

    // Live CBSE Updates with caching
    const loadUpdates = async () => {
      const lastFetch = loadItem('vidypath_last_update_fetch', 0);
      const now = Date.now();
      const CACHE_TIME = 12 * 60 * 60 * 1000; // 12 hours

      if (updates.length > 0 && (now - lastFetch < CACHE_TIME)) {
        return;
      }

      setLoadingUpdates(true);
      try {
        const liveUpdates = await fetchLiveCBSEUpdates();
        setUpdates(liveUpdates);
        saveItem('vidypath_cached_updates', liveUpdates);
        saveItem('vidypath_last_update_fetch', now);
      } catch (err) {
        console.error('Update fetch failed:', err);
      } finally {
        setLoadingUpdates(false);
      }
    };
    loadUpdates();
  }, [updates.length]);

  const toggleTask = (taskId: string) => {
    const newCompleted = completedTasks.includes(taskId) 
      ? completedTasks.filter(id => id !== taskId)
      : [...completedTasks, taskId];
    setCompletedTasks(newCompleted);
    saveItem('vidypath_completed_tasks_today', newCompleted);
  };

  const scrollToSubjects = () => {
    document.getElementById('subjects')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleTaskRedirect = (task: any) => {
    let chapterIndex: number | null = null;
    const sub = SUBJECTS[task.subjectKey];
    if (sub && task.chapter) {
      chapterIndex = sub.chapters.findIndex(c => c.name === task.chapter);
      if (chapterIndex === -1) chapterIndex = null;
    }

    const lowercaseTopic = (task.topic || '').toLowerCase();
    const lowercaseAction = (task.actionLabel || '').toLowerCase();
    const idValue = (task.id || '').toLowerCase();

    if (task.type === 'mistake' || idValue.includes('mistake')) {
      navigateTo('mistake-book');
      showToast(`🧙‍♂️ Opened Mistake Book to resolve errors!`);
      return;
    }

    if (idValue.startsWith('quiz-')) {
      if (task.subjectKey && chapterIndex !== null) {
        navigateTo('quiz', task.subjectKey, chapterIndex);
        showToast(`🧩 Opening simulated Board Test quiz for ${task.chapter}!`);
      } else {
        navigateTo('quiz');
      }
      return;
    }

    let targetTab: string = 'ainotes';
    let explanation = 'Revision Notes';

    if (idValue.startsWith('lecture-') || lowercaseTopic.includes('lecture') || lowercaseAction.includes('lecture') || lowercaseAction.includes('video')) {
      targetTab = 'video';
      explanation = 'Video Lectures & tutorials';
    } else if (idValue.startsWith('qbank-') || lowercaseTopic.includes('question bank') || lowercaseTopic.includes('solve') || lowercaseTopic.includes('practice')) {
      targetTab = 'questions';
      explanation = 'Interactive Question Bank';
    } else if (idValue.startsWith('tricks-') || lowercaseTopic.includes('tricks') || lowercaseTopic.includes('shortcut') || lowercaseTopic.includes('mnemonic') || lowercaseTopic.includes('memory hack')) {
      targetTab = 'tricks';
      explanation = 'Memory Hacks & Tricks';
    } else if (lowercaseTopic.includes('formulas') || lowercaseTopic.includes('equations')) {
      targetTab = 'formulas';
      explanation = 'Formulas & Equations';
    } else if (lowercaseTopic.includes('revision') || task.type === 'revision' || idValue.startsWith('rev-')) {
      targetTab = 'ainotes';
      explanation = 'Smart Revision Sheet';
    }

    if (task.subjectKey && chapterIndex !== null) {
      navigateTo('chapter-hub', task.subjectKey, chapterIndex, null, targetTab);
      showToast(`🎯 Directed to ${explanation} for ${task.chapter}!`);
    } else {
      navigateTo('chapter-hub', task.subjectKey || 'maths');
    }
  };

  const getTodayTasks = () => {
    try {
      return getAutomatedTodaysTasks();
    } catch (e) {
      const currentSubjects = CLASS_SUBJECTS[selectedClass] || SUBJECTS;
      return [
        { id: 'fallback-1', subjectKey: 'maths', chapter: currentSubjects['maths']?.chapters[0]?.name || 'Polynomials', topic: 'Initialize your Study Plan', type: 'progress', durationMins: 20, priorityLabel: 'High', actionLabel: 'Select a subject and start quiz' },
        { id: 'fallback-2', subjectKey: 'science', chapter: currentSubjects['science']?.chapters[0]?.name || 'Chemical Reactions and Equations', topic: 'Try Answer Checker in AI Tools', type: 'progress', durationMins: 15, priorityLabel: 'Normal', actionLabel: 'Try Answer Checker' },
      ];
    }
  };

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comingSoonSubject) return;
    setIsSubmittingVote(true);
    
    try {
      const feedbackId = `vote_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const voteDocRef = doc(db, 'feedbacks', feedbackId);
      
      const payload = {
        userId: user?.uid || 'guest_user',
        userEmail: user?.email || 'guest@vidypath.com',
        category: 'feature',
        message: `Class Interest Dynamic Registration. Target Class: ${selectedClass}. Target Subject: ${comingSoonSubject.label}. Preferred features Requested: ${comingSoonFeatureList.join(', ') || 'General Curriculum'}. Highlighted Priority: ${comingSoonPriorityTopic || 'Standard Syllabus'}.`,
        appVersion: 'v2.1',
        timestamp: new Date()
      };
      
      await setDoc(voteDocRef, payload);
      setVoteSubmitted(true);
      showToast(`📍 Request registered successfully for ${comingSoonSubject.label}!`);
    } catch (err) {
      console.error("Failed to post request vote:", err);
      try {
        const localVotes = JSON.parse(localStorage.getItem('vidypath_local_votes') || '[]');
        localVotes.push({
          selectedClass,
          subject: comingSoonSubject.label,
          features: comingSoonFeatureList,
          priority: comingSoonPriorityTopic,
          timestamp: new Date().toISOString()
        });
        localStorage.setItem('vidypath_local_votes', JSON.stringify(localVotes));
        setVoteSubmitted(true);
        showToast(`📍 Saved request locally! we'll sync it once you sign in.`);
      } catch (e) {
        showToast("⚠️ Standard sandbox write completed.");
      }
    } finally {
      setIsSubmittingVote(false);
    }
  };

  const todayTasks = getTodayTasks();
  const sysStats = getSyllabusAggregateStats();
  const streakStatus = getStreakStatus();
  const currentSubjects = CLASS_SUBJECTS[selectedClass] || SUBJECTS;

  const getGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const getSubjectStats = (subKey: string, chapters: { name: string }[]) => {
    if (!chapters || chapters.length === 0) return { completed: 0, total: 0, pct: 0 };
    let completed = 0;
    chapters.forEach(ch => {
      const stats = calculateChapterMastery(subKey, ch.name);
      if (stats.isCompleted || stats.masteryScore >= 70) {
        completed++;
      }
    });
    return {
      completed,
      total: chapters.length,
      pct: Math.round((completed / chapters.length) * 100)
    };
  };

  const matchingChapters = React.useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    const results: {
      subjectKey: string;
      subjectLabel: string;
      subjectIcon: string;
      subjectColor: string;
      chapterName: string;
      chapterIndex: number;
    }[] = [];

    Object.entries(currentSubjects).forEach(([subKey, sub]) => {
      sub.chapters.forEach((ch, idx) => {
        if (ch.name.toLowerCase().includes(q) || sub.label.toLowerCase().includes(q)) {
          results.push({
            subjectKey: subKey,
            subjectLabel: sub.label,
            subjectIcon: sub.icon,
            subjectColor: sub.color,
            chapterName: ch.name,
            chapterIndex: idx
          });
        }
      });
    });
    return results.slice(0, 8);
  }, [searchQuery, currentSubjects]);

  const tasksCompletedCount = todayTasks.filter(t => completedTasks.includes(t.id)).length;

  return (
    <div className="max-w-[860px] mx-auto px-4 sm:px-6 py-6 pb-28 space-y-6">
      {/* Top Greeting & Status Bar */}
      <header className="flex items-center justify-between gap-4 pt-1">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h1 className="text-2xl sm:text-3xl font-display font-black tracking-tight text-ink">
              {getGreeting()}, <span className="text-orange">{user?.displayName?.split(' ')[0] || 'Scholar'}</span>
            </h1>
            {(profile?.plan === 'premium' || profile?.role === 'owner') ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <ShieldCheck className="w-3 h-3 text-emerald-500" /> Pro
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-surface2 text-ink3 border border-border">
                Free Scholar
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-ink3 flex items-center gap-2">
            <span>{selectedClass}</span>
            <span className="inline-block w-1 h-1 rounded-full bg-ink3/40" />
            <span className="text-ink2">CBSE Academic Session 2026-27</span>
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Trophy / Leaderboard Button */}
          <button 
            onClick={() => navigateTo('leaderboard')}
            title="View Leaderboard & Study Points"
            className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 hover:bg-amber-500/15 transition-all active:scale-95"
          >
            <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-xs font-black font-mono">
              {progStats.count * 100 + streak.count * 25 + Math.round(progStats.avgPct * 2)}
            </span>
          </button>

          {/* CBSE Official Notifications Bell */}
          <div className="relative">
            <button 
              onClick={() => setShowUpdates(!showUpdates)}
              title="CBSE Official Circulars & Updates"
              className="w-10 h-10 rounded-2xl bg-surface border border-border flex items-center justify-center hover:bg-surface2 transition-all active:scale-95 group text-ink3 hover:text-ink relative"
            >
              <Bell className="w-4 h-4 transition-colors" />
              {updates.some(u => u.isNew) && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full ring-2 ring-surface animate-pulse" />
              )}
            </button>
          </div>

          {/* Avatar Profile */}
          {user?.photoURL ? (
            <img 
              src={user.photoURL} 
              alt="Profile" 
              className="w-10 h-10 rounded-2xl border-2 border-orange/40 object-cover shadow-xs" 
            />
          ) : (
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange to-amber-500 text-white flex items-center justify-center text-base font-bold shadow-xs">
              🎓
            </div>
          )}
        </div>
      </header>

      {/* CBSE Updates Dialog Modal */}
      {showUpdates && (
        <div 
          className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowUpdates(false)}
        >
          <div 
            className="w-full max-w-md bg-surface border border-border rounded-3xl shadow-2xl p-6 text-left space-y-4" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                <h3 className="text-sm font-black uppercase tracking-wider text-ink">Official CBSE Feed</h3>
              </div>
              <button 
                onClick={() => setShowUpdates(false)}
                className="w-8 h-8 rounded-xl bg-surface2 hover:bg-surface3 flex items-center justify-center text-ink3 hover:text-ink transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {loadingUpdates && updates.length === 0 ? (
                <div className="py-8 flex flex-col items-center justify-center gap-3 text-ink3">
                  <RefreshCw className="w-5 h-5 animate-spin text-orange" />
                  <span className="text-xs font-semibold">Syncing with CBSE official feed...</span>
                </div>
              ) : updates.length > 0 ? (
                updates.map((u, i) => (
                  <div key={`update-${i}`} className="p-3 bg-surface2/60 border border-border/80 rounded-2xl space-y-1 hover:border-orange/40 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-ink3">{u.date || 'Latest'}</span>
                      {u.isNew && (
                        <span className="px-1.5 py-0.5 bg-red-500 text-white text-[8px] font-black uppercase rounded">New Circular</span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-ink leading-snug">{u.title}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-ink3 py-6 text-center">No new circulars at this moment.</p>
              )}
            </div>

            <button 
              onClick={() => {
                saveItem('vidypath_last_update_fetch', 0);
                window.location.reload(); 
              }}
              className="w-full py-2.5 bg-surface2 hover:bg-surface3 text-ink font-bold text-xs rounded-xl border border-border flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-ink3" /> Refresh Feed
            </button>
          </div>
        </div>
      )}

      {/* Live Stream Alert Banner (if teacher desk is live) */}
      {settings.liveClassesEnabled && liveClasses.filter(c => c.isStreaming).length > 0 && (
        <div className="bg-gradient-to-r from-red-600 to-rose-600 rounded-3xl p-4 text-white shadow-lg shadow-red-600/15">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 bg-white rounded-full animate-ping" /> Live Session Streaming
            </span>
          </div>
          <div className="space-y-2">
            {liveClasses.filter(c => c.isStreaming).map(cls => (
              <div key={cls.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/20 rounded-2xl p-3 border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Video className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm leading-tight">{cls.topic}</h4>
                    <p className="text-xs text-white/80">{cls.subject} · Live Teacher Desk</p>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveStreamClass(cls)}
                  className="px-4 py-2 bg-white text-red-600 font-black text-xs uppercase tracking-wider rounded-xl hover:bg-white/90 transition-colors shrink-0"
                >
                  Join Live Room
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Class Level Selector Bar */}
      <div className="bg-surface border border-border rounded-3xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <span className="text-xs font-black uppercase tracking-wider text-ink flex items-center gap-1.5">
            <span>📚</span> Curriculum Track
          </span>
          <p className="text-[11px] text-ink3">Switch syllabus level to adjust quizzes and practice questions.</p>
        </div>
        <div className="flex gap-1.5 p-1 bg-surface2 rounded-2xl border border-border/80 shrink-0 self-stretch sm:self-auto justify-center">
          {['CBSE Class 8', 'CBSE Class 9', 'CBSE Class 10'].map((cls) => {
            const isSelected = selectedClass === cls;
            return (
              <button
                key={cls}
                onClick={() => {
                  setSelectedClass(cls);
                  showToast(`🎓 Switched curriculum to ${cls}`);
                }}
                className={cn(
                  "px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer",
                  isSelected 
                    ? "bg-orange text-white font-black shadow-xs" 
                    : "text-ink3 hover:text-ink hover:bg-surface3"
                )}
              >
                {cls.replace('CBSE ', '')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Organized Study Materials & Repository Banner */}
      <div 
        onClick={() => navigateTo('resources')}
        className="group bg-gradient-to-r from-orange/10 via-amber-500/5 to-surface border border-orange/20 hover:border-orange/50 rounded-3xl p-5 shadow-xs transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-orange text-white flex items-center justify-center shadow-md shadow-orange/20 shrink-0 group-hover:scale-105 transition-transform">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-ink group-hover:text-orange transition-colors">
                Organized Study Materials & Repository
              </h3>
              <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                Free • Pro • Infinity
              </span>
            </div>
            <p className="text-xs text-ink3 leading-relaxed">
              Explore subject and chapter folders, topper handwritten notes, formula cheat sheets, and board predicted questions.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <span className="text-xs font-black uppercase tracking-wider text-orange group-hover:translate-x-0.5 transition-transform flex items-center gap-1 font-bold">
            Browse Materials <ArrowRight className="w-4 h-4" />
          </span>
        </div>
      </div>

      {/* Resume Learning Widget (Instant Study Continuity) */}
      {lastStudied && (
        <div className="bg-surface border border-orange/30 rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-orange-lt border border-orange/30 text-orange flex items-center justify-center text-xl shrink-0">
              <BookOpen className="w-6 h-6 text-orange" />
            </div>
            <div className="space-y-0.5 text-left">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-orange">Resume Learning</span>
                <span className="inline-block w-1 h-1 rounded-full bg-ink3/40" />
                <span className="text-[10px] font-bold text-ink3 uppercase">{lastStudied.subjectLabel || lastStudied.subjectKey}</span>
              </div>
              <h3 className="font-display font-bold text-base text-ink leading-tight">
                {lastStudied.chapterName}
              </h3>
              <p className="text-xs text-ink3">Pick up where you left off with notes, simulations, and board questions.</p>
            </div>
          </div>
          <button
            onClick={() => navigateTo('chapter-hub', lastStudied.subjectKey, lastStudied.chapterIndex)}
            className="px-5 py-2.5 bg-orange hover:bg-orange-dark text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xs shrink-0 cursor-pointer"
          >
            <span>Resume Chapter</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-[#1c1917] via-[#171412] to-[#0c0a09] rounded-[32px] p-7 sm:p-9 text-white relative overflow-hidden shadow-xl shadow-ink/10">
        <div className="absolute top-0 right-0 w-72 h-72 bg-orange opacity-15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-widest text-orange">
            <span className="w-1.5 h-1.5 rounded-full bg-orange animate-pulse" />
            <span>Target CBSE 2027</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-display font-black leading-[1.05] tracking-tight">
            Master every concept.<br />
            <span className="text-orange italic font-normal">Score with confidence.</span>
          </h2>

          <p className="text-xs sm:text-sm text-white/70 leading-relaxed font-medium">
            Complete chapter revision notes, interactive quizzes, step-by-step NCERT solutions, and instant AI doubt solving.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button 
              onClick={scrollToSubjects}
              className="px-6 py-3 bg-orange hover:bg-orange-dark text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-orange/25 transition-all active:scale-95 cursor-pointer"
            >
              Start Studying
            </button>
            <button 
              onClick={() => navigateTo('ai-tools')}
              className="px-6 py-3 bg-white/10 hover:bg-white/15 border border-white/10 text-white font-black text-xs uppercase tracking-wider rounded-2xl flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-orange" />
              AI Study Tools
            </button>
          </div>
        </div>
      </div>

      {/* Quick AI Concept Doubt Solver Bar */}
      <div className="bg-surface border border-border p-5 rounded-3xl shadow-xs space-y-3 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-lt text-orange flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-orange" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-ink">Ask VidyPath AI</h3>
              <p className="text-[11px] text-ink3">Instant NCERT-aligned explanations, formula breakdowns & doubts</p>
            </div>
          </div>
          <button
            onClick={() => setIsChatOpen(true)}
            className="text-[11px] font-bold text-orange hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Open Tutor</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <form 
          onSubmit={(e) => {
            e.preventDefault();
            handleAskDoubt();
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <MessageSquare className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={doubtInput}
              onChange={(e) => setDoubtInput(e.target.value)}
              placeholder="Ask anything (e.g., 'What is Ohm's Law?', 'Balance Fe + H2O')..."
              className="w-full pl-9 pr-4 py-2.5 text-xs bg-surface2 border border-border rounded-xl text-ink placeholder:text-ink3 focus:outline-hidden focus:border-orange transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={!doubtInput.trim()}
            className="px-4 py-2.5 bg-orange hover:bg-orange-dark disabled:opacity-50 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer"
          >
            <span>Ask</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
          <span className="text-[10px] font-bold text-ink3 uppercase shrink-0">Try:</span>
          {[
            "Ohm's Law formula",
            "Mendel's monohybrid ratio",
            "Trigonometry sin²θ + cos²θ = 1",
            "French Revolution main causes"
          ].map((promptText, i) => (
            <button
              key={`chip-${i}`}
              type="button"
              onClick={() => handleAskDoubt(promptText)}
              className="px-2.5 py-1 rounded-lg bg-surface2 hover:bg-surface3 border border-border text-ink2 text-[11px] whitespace-nowrap transition-colors cursor-pointer"
            >
              {promptText}
            </button>
          ))}
        </div>
      </div>

      {/* Daily Study Streak Bar */}
      <div className={cn(
        "p-5 rounded-3xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs",
        streakStatus.activeToday
          ? "bg-gradient-to-r from-orange to-amber-500 text-white shadow-md shadow-orange/15 border-0"
          : streakStatus.currentCount > 0
            ? "bg-surface border border-orange/30 text-ink"
            : "bg-surface border border-border text-ink"
      )}>
        <div className="flex items-center gap-4">
          <div className={cn(
            "w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 shadow-xs",
            streakStatus.activeToday 
              ? "bg-white/20 text-white"
              : streakStatus.currentCount > 0
                ? "bg-orange-lt text-orange"
                : "bg-surface2 text-ink3"
          )}>
            🔥
          </div>
          <div className="space-y-0.5 text-left">
            <div className="flex items-center gap-2">
              <h3 className={cn(
                "font-black text-sm tracking-tight",
                streakStatus.activeToday ? "text-white" : "text-ink"
              )}>
                {streakStatus.activeToday 
                  ? `Day ${streakStatus.currentCount} Streak!` 
                  : streakStatus.currentCount > 0
                    ? `Day ${streakStatus.currentCount} Active`
                    : "Daily Study Streak"}
              </h3>
              {streakStatus.activeToday ? (
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[9px] font-black uppercase tracking-wider">
                  Extended Today ✓
                </span>
              ) : streakStatus.currentCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[9px] font-black uppercase tracking-wider">
                  Pending Today
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-surface2 text-ink3 text-[9px] font-black uppercase tracking-wider">
                  Start Today
                </span>
              )}
            </div>
            <p className={cn(
              "text-xs leading-relaxed",
              streakStatus.activeToday ? "text-white/90" : "text-ink3"
            )}>
              {streakStatus.activeToday
                ? "You've extended your study streak for today. Keep up the strong momentum!"
                : streakStatus.currentCount > 0
                  ? `Solve a quiz, test, or question bank example today to advance to Day ${streakStatus.currentCount + 1}.`
                  : "Solve any chapter quiz, test, or question bank example to kick off your streak."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
          {streakStatus.activeToday ? (
            <div className="flex items-center gap-1.5 bg-black/15 px-3.5 py-2 rounded-xl">
              <span className="text-[10px] font-black uppercase tracking-wider text-white/80 mr-1">7-Day</span>
              {[...Array(7)].map((_, i) => (
                <div
                  key={`streak-dot-${i}`}
                  className={cn(
                    "w-2 h-2 rounded-full transition-all",
                    i < ((streakStatus.currentCount - 1) % 7) + 1 ? "bg-white" : "bg-white/30"
                  )}
                />
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={scrollToSubjects}
              className="px-4 py-2 bg-orange hover:bg-orange-dark active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer"
            >
              Study Today
            </button>
          )}
        </div>
      </div>

      {/* Spaced Revisions Due Alert (if any) */}
      {revDueCount > 0 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 p-4 rounded-3xl text-left shadow-xs">
          <div className="flex items-center gap-3">
            <span className="text-2xl">💡</span>
            <div>
              <h4 className="font-bold text-xs text-amber-900 dark:text-amber-200 uppercase tracking-wide">
                Spaced Revision Due ({revDueCount} Chapters)
              </h4>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                Scheduled 3, 7, or 15-day memory reviews are due to prevent forgetting key formulas and facts.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigateTo('revision-center')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer"
          >
            Review Now
          </button>
        </div>
      )}

      {/* Quick Action Shortcuts Grid */}
      <div className="bg-surface border border-border p-5 sm:p-6 rounded-3xl shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-ink3">Quick Shortcuts</h3>
          <span className="text-[11px] font-semibold text-ink3">Instant navigation</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {[
            { label: 'Chapter Quiz', icon: '🧩', screen: 'home', action: scrollToSubjects, color: 'bg-orange-500/10 border-orange-500/20 text-orange' },
            { label: 'Smart Practice', icon: '⚡', screen: 'smart-practice', isPremium: true, color: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-600 dark:text-indigo-400' },
            { label: 'Board Test', icon: '📝', screen: 'board-test', isPremium: true, color: 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400' },
            { label: 'Revision Hub', icon: '💡', screen: 'revision-center', color: 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400' },
            { label: 'Question Bank', icon: '📄', screen: 'sample-papers', color: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' },
            { label: 'Exam Readiness', icon: '🎯', screen: 'exam-readiness', color: 'bg-sky-500/10 border-sky-500/20 text-sky-600 dark:text-sky-400' },
            { label: 'Mastery Tracker', icon: '👑', screen: 'mastery-dashboard', color: 'bg-pink-500/10 border-pink-500/20 text-pink-600 dark:text-pink-400' },
            { label: 'Study Planner', icon: '📅', screen: 'planner', color: 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400' },
            { label: 'Date Sheet', icon: '📆', screen: 'date-sheet', color: 'bg-purple-500/10 border-purple-500/20 text-purple-600 dark:text-purple-400' },
            { label: 'AI Study Tools', icon: '✨', screen: 'ai-tools', color: 'bg-teal-500/10 border-teal-500/20 text-teal-600 dark:text-teal-400' },
            ...(profile?.role === 'owner' || profile?.role === 'teacher' ? [
              { label: profile?.role === 'teacher' ? 'Teacher Desk' : 'Admin Panel', icon: '📊', screen: profile?.role === 'teacher' ? 'teacher-dashboard' : 'admin-dashboard', color: 'bg-slate-500/10 border-slate-500/20 text-slate-700 dark:text-slate-300' }
            ] : [])
          ]
          .filter(item => {
            if (item.label === 'Study Planner' && !settings.plannerEnabled) return false;
            if (item.label === 'Chapter Quiz' && !settings.quizzesEnabled) return false;
            if (item.label === 'Question Bank' && !settings.questionBankEnabled) return false;
            return true;
          })
          .map((item, i) => (
            <button 
              key={`quick-${i}`} 
              onClick={() => {
                if (item.isPremium && settings.premiumEnabled && profile?.plan !== 'premium' && profile?.role !== 'owner') {
                  showToast('💎 Pro Feature! Upgrade to access...');
                  navigateTo('subscription');
                  return;
                }
                item.action ? item.action() : navigateTo(item.screen as Screen);
              }}
              className="flex items-center gap-3 p-3 rounded-2xl border border-border hover:border-orange/40 bg-surface hover:bg-surface2 transition-all active:scale-[0.98] group text-left relative cursor-pointer"
            >
              {item.isPremium && (
                <span className="absolute top-2 right-2 px-1.5 py-0.2 bg-emerald-500 text-white text-[8px] font-black uppercase rounded-full">
                  Pro
                </span>
              )}
              <div className={cn(
                "w-10 h-10 rounded-xl border flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform",
                item.color
              )}>
                {item.icon}
              </div>
              <span className="text-xs font-bold text-ink leading-tight">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Daily Checklist (Today's Tasks) */}
      <div className="bg-surface border border-border p-5 sm:p-6 rounded-3xl shadow-xs space-y-4 text-left">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-ink flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-orange" />
              <span>Today's Study Checklist</span>
            </h3>
            <p className="text-[11px] text-ink3">
              {tasksCompletedCount} of {todayTasks.length} tasks completed today
            </p>
          </div>
          <div className="w-24 bg-surface2 h-2 rounded-full overflow-hidden border border-border">
            <div 
              className="bg-orange h-full rounded-full transition-all duration-300"
              style={{ width: `${todayTasks.length ? (tasksCompletedCount / todayTasks.length) * 100 : 0}%` }}
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {todayTasks.map((task) => {
            const isCompleted = completedTasks.includes(task.id);
            return (
              <div 
                key={task.id} 
                className={cn(
                  "flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all",
                  isCompleted 
                    ? "bg-surface2/40 border-border/60 opacity-60" 
                    : "bg-surface border-border hover:border-orange/40 hover:bg-surface2/50"
                )}
              >
                {/* Toggle button */}
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  title={isCompleted ? "Mark incomplete" : "Mark completed"}
                  className={cn(
                    "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer",
                    isCompleted ? "bg-orange border-orange text-white" : "border-ink3/40 bg-surface hover:border-orange"
                  )}
                >
                  {isCompleted && <Check className="w-4 h-4 stroke-[3]" />}
                </button>

                {/* Task Details */}
                <div 
                  onClick={() => handleTaskRedirect(task)}
                  className="flex-1 min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-orange">
                      {task.subject}
                    </span>
                    <span className={cn(
                      "text-[9px] font-bold px-1.5 py-0.2 rounded uppercase tracking-wider",
                      task.priorityLabel.includes('Urgent') 
                        ? "bg-rose-500 text-white" 
                        : task.priorityLabel === 'High'
                          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                          : "bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20"
                    )}>
                      {task.priorityLabel}
                    </span>
                    <span className="text-[10px] font-mono text-ink3">{task.durationMins}m</span>
                  </div>
                  <h4 className={cn(
                    "text-xs font-semibold text-ink leading-tight truncate",
                    isCompleted && "line-through text-ink3"
                  )}>
                    {task.topic}
                  </h4>
                </div>

                {/* Action button */}
                <button
                  type="button"
                  onClick={() => handleTaskRedirect(task)}
                  className="px-3 py-1.5 rounded-xl bg-orange-lt hover:bg-orange hover:text-white text-orange text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all active:scale-95 shrink-0 cursor-pointer"
                >
                  <span>Start</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          {todayTasks.length === 0 && (
            <div className="text-center py-6 text-xs text-ink3">
              🏆 No pending automated tasks today! Check your Syllabus Tracker or start any chapter below.
            </div>
          )}
        </div>
      </div>

      {/* Syllabus Progress & Mastery Overview */}
      <div className="bg-surface border border-border p-5 sm:p-6 rounded-3xl shadow-xs space-y-4 text-left">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-ink flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-orange" />
              <span>Syllabus Coverage & Mastery</span>
            </h3>
            <p className="text-[11px] text-ink3">Real-time mastery tracking across all syllabus chapters</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-surface2 rounded-2xl border border-border/80">
            <div className="text-2xl sm:text-3xl font-display font-black text-ink">
              {sysStats.overallCompletionPct}%
            </div>
            <div className="text-[10px] font-black uppercase tracking-wider text-ink3 mt-1">
              Syllabus Completed ({sysStats.completedChapters} of {sysStats.totalChapters} Ch.)
            </div>
          </div>
          <div className="p-4 bg-surface2 rounded-2xl border border-border/80">
            <div className="text-2xl sm:text-3xl font-display font-black text-ink">
              {sysStats.averageMasteryScore}%
            </div>
            <div className="text-[10px] font-black uppercase tracking-wider text-ink3 mt-1">
              Average Mastery Score
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 w-full bg-surface2 rounded-full overflow-hidden border border-border">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${sysStats.overallCompletionPct}%` }}
              className="h-full bg-gradient-to-r from-orange to-amber-500 rounded-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button 
            onClick={() => navigateTo('exam-readiness')}
            className="w-full py-2.5 bg-orange hover:bg-orange-dark text-white font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-xs cursor-pointer"
          >
            <Target className="w-4 h-4" />
            <span>Exam Readiness Score</span>
          </button>
          <button 
            onClick={() => navigateTo('mastery-dashboard')}
            className="w-full py-2.5 bg-surface2 hover:bg-surface3 text-ink font-black text-xs uppercase tracking-wider rounded-xl border border-border flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>Mastery Dashboard</span>
          </button>
        </div>
      </div>

      {/* Subjects Explorer & Chapter Search */}
      <section id="subjects" className="pt-2 space-y-4 text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-display font-bold text-ink">Subject Explorer</h3>
            <p className="text-xs text-ink3">Pick a subject to study notes, practice questions, and take mock tests.</p>
          </div>

          {/* Quick Search Input */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chapters or topics..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-surface border border-border rounded-xl text-ink placeholder:text-ink3 focus:outline-hidden focus:border-orange transition-colors"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink3 hover:text-ink"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Live Chapter Search Results */}
        {searchQuery.trim() && (
          <div className="bg-surface border border-orange/30 rounded-3xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-orange">
                Search Results ({matchingChapters.length})
              </span>
              <button 
                onClick={() => setSearchQuery('')}
                className="text-[10px] font-bold text-ink3 hover:text-ink"
              >
                Clear Search
              </button>
            </div>

            <div className="space-y-2">
              {matchingChapters.map((res, i) => (
                <div 
                  key={`res-${i}`}
                  onClick={() => {
                    navigateTo('chapter-hub', res.subjectKey, res.chapterIndex);
                    setSearchQuery('');
                  }}
                  className="p-3 bg-surface2 hover:bg-surface3 border border-border rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-lg">{res.subjectIcon}</span>
                    <div>
                      <h4 className="text-xs font-bold text-ink">{res.chapterName}</h4>
                      <p className="text-[10px] text-ink3 font-semibold uppercase">{res.subjectLabel}</p>
                    </div>
                  </div>
                  <button className="px-3 py-1 bg-orange text-white text-[10px] font-black uppercase rounded-lg">
                    Open →
                  </button>
                </div>
              ))}
              {matchingChapters.length === 0 && (
                <p className="text-xs text-ink3 py-4 text-center">No chapters matching "{searchQuery}"</p>
              )}
            </div>
          </div>
        )}

        {/* Subject Category Filter Tabs */}
        <div className="flex gap-2 border-b border-border pb-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All Subjects' },
            { id: 'stem', label: 'Science & Maths' },
            { id: 'humanities', label: 'Social Science & Languages' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubjectFilter(tab.id as any)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer",
                subjectFilter === tab.id
                  ? "bg-orange text-white shadow-xs"
                  : "bg-surface text-ink3 hover:text-ink hover:bg-surface2 border border-border"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Subject Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Object.entries(currentSubjects)
            .filter(([key]) => {
              const standard = ['maths', 'science', 'sst', 'english'];
              let isIncluded = false;
              if (standard.includes(key)) isIncluded = true;
              else if (selectedClass === 'CBSE Class 9' || selectedClass === 'CBSE Class 8') {
                isIncluded = key === 'hindi' || key === 'marathi';
              } else {
                isIncluded = key === activeLanguage;
              }
              if (!isIncluded) return false;

              if (subjectFilter === 'stem') {
                return key === 'maths' || key === 'science';
              }
              if (subjectFilter === 'humanities') {
                return key !== 'maths' && key !== 'science';
              }
              return true;
            })
            .map(([key, sub]) => {
              const progress = getSubjectStats(key, sub.chapters);
              return (
                <motion.div
                  key={key}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => navigateTo('chapter-hub', key)}
                  className="bg-surface p-5 sm:p-6 rounded-3xl border border-border shadow-xs hover:border-orange/40 cursor-pointer group flex flex-col justify-between relative overflow-hidden transition-all text-left"
                >
                  <div className="absolute top-0 left-0 w-full h-1" style={{ backgroundColor: sub.color }} />

                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div 
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl group-hover:scale-105 transition-transform"
                        style={{ backgroundColor: sub.light }}
                      >
                        {sub.icon}
                      </div>
                      <span className="text-[10px] font-bold font-mono text-ink3 bg-surface2 px-2.5 py-1 rounded-xl border border-border">
                        {sub.chapters.length} Chapters
                      </span>
                    </div>

                    <h4 className="font-display font-bold text-lg text-ink group-hover:text-orange transition-colors">
                      {sub.label}
                    </h4>

                    <p className="text-xs text-ink2 opacity-80 leading-relaxed mt-1 mb-3">
                      {key === 'maths' ? 'Algebra, Geometry, Trigonometry, Statistics & Surface Areas' : 
                       key === 'science' ? 'Physics, Chemistry, Life Processes & Chemical Reactions' :
                       key === 'sst' ? 'History, Geography, Democratic Politics & Economics' :
                       key === 'english' ? 'First Flight Prose, Poems, Footprints Reader & Grammar' :
                       key === 'hindi' ? (selectedClass === 'CBSE Class 9' ? 'Ganga Hindi Literature and Grammar' : 'Kshitij, Kritika & Vyakaran Prose & Poetry') : 
                       key === 'hindi_b' ? 'Sparsh, Sanchayan & Vyakaran Syllabus B' : 'Kumarbharati & Grammar'}
                    </p>

                    {/* Quick Subject Action Chips */}
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateTo('chapter-hub', key);
                        }}
                        className="px-2.5 py-1 bg-surface2 hover:bg-orange hover:text-white rounded-lg text-[10px] font-bold text-ink transition-colors cursor-pointer"
                      >
                        📖 Study Notes
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateTo('chapter-hub', key, 0);
                        }}
                        className="px-2.5 py-1 bg-surface2 hover:bg-orange hover:text-white rounded-lg text-[10px] font-bold text-ink transition-colors cursor-pointer"
                      >
                        ⚡ Quiz
                      </button>
                      {(key === 'maths' || key === 'science') && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigateTo('revision-center');
                          }}
                          className="px-2.5 py-1 bg-surface2 hover:bg-orange hover:text-white rounded-lg text-[10px] font-bold text-ink transition-colors cursor-pointer"
                        >
                          📐 Formulas & Cards
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Subject Progress Bar */}
                  <div className="pt-3 border-t border-border/60 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-ink3 uppercase">
                      <span>{progress.completed} of {progress.total} Completed</span>
                      <span>{progress.pct}%</span>
                    </div>
                    <div className="w-full bg-surface2 h-1.5 rounded-full overflow-hidden border border-border/80">
                      <div 
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${progress.pct}%`, backgroundColor: sub.color }}
                      />
                    </div>
                  </div>
                </motion.div>
              );
            })}
        </div>
      </section>

      {/* Floating AI Chatbot */}
      <div className="fixed bottom-24 sm:bottom-6 right-4 z-[100] flex flex-col items-end gap-3 pointer-events-none">
        <motion.div 
          initial={false}
          animate={{ 
            opacity: isChatOpen ? 1 : 0,
            scale: isChatOpen ? 1 : 0.8,
            y: isChatOpen ? 0 : 20
          }}
          className={cn(
            "w-[calc(100vw-32px)] sm:w-[380px] bg-surface border border-border shadow-2xl rounded-[32px] overflow-hidden pointer-events-auto",
            !isChatOpen && "hidden"
          )}
        >
          <div className="bg-ink p-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-orange rounded-xl flex items-center justify-center">
                <MessageSquare className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="text-xs font-bold">DoubtMate</h4>
                <div className="flex items-center gap-1">
                   <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                   <span className="text-[8px] font-black uppercase tracking-widest text-white/60">Ready to Help</span>
                </div>
              </div>
            </div>
            <button 
              onClick={() => setIsChatOpen(false)}
              className="p-2 hover:bg-white/10 rounded-xl transition-colors"
            >
              <RefreshCw className="w-4 h-4 rotate-45" />
            </button>
          </div>
          <div className="p-2">
            <DoubtSolverChat 
              showToast={showToast} 
              height="400px" 
              initialQuery={chatInitialQuery}
              onQueryConsumed={() => setChatInitialQuery('')}
            />
          </div>
        </motion.div>

        <button 
          onClick={() => setIsChatOpen(!isChatOpen)}
          className={cn(
            "w-14 h-14 rounded-2xl flex items-center justify-center shadow-2xl transition-all active:scale-95 pointer-events-auto",
            isChatOpen ? "bg-ink text-white" : "bg-orange text-white"
          )}
        >
          {isChatOpen ? <RefreshCw className="w-6 h-6 rotate-45" /> : <MessageSquare className="w-6 h-6" />}
          {!isChatOpen && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 border-2 border-surface rounded-full animate-pulse" />
          )}
        </button>
      </div>

      <footer className="lg:hidden pt-12 pb-4 text-center border-t border-border">
        <p className="text-[10px] font-bold text-ink3 uppercase tracking-widest">
          Made with ❤️ for {selectedClass.includes('CBSE') ? selectedClass : `CBSE ${selectedClass}`} students · VidyPath v6.0
        </p>
      </footer>

      {/* Celebratory Streak Modal */}
      <AnimatePresence>
        {activeStreamClass && (
        <LiveClassPlayer 
          cls={activeStreamClass}
          onClose={() => setActiveStreamClass(null)}
        />
      )}
      {showCelebration && (
          <div key="celebration-modal-overlay" className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCelebration(false)}
              className="absolute inset-0 bg-ink/75 backdrop-blur-sm pointer-events-auto"
            />
            
            {/* Modal Container */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 30 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="bg-surface border border-orange/10 max-w-sm w-full rounded-[40px] p-8 shadow-2xl relative overflow-hidden z-[210] text-center pointer-events-auto"
            >
              {/* Decorative Blur Background Bulbs */}
              <div className="absolute -top-16 -left-16 w-36 h-36 bg-orange/10 rounded-full blur-[40px] pointer-events-none" />
              <div className="absolute -bottom-16 -right-16 w-36 h-36 bg-yellow-400/10 rounded-full blur-[40px] pointer-events-none" />

              {/* Close Button */}
              <button
                onClick={() => setShowCelebration(false)}
                className="absolute top-5 right-5 p-2 rounded-full bg-surface2 border border-border text-ink3 hover:text-ink hover:scale-105 transition-all"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Big Graphic Hero */}
              <div className="relative inline-flex items-center justify-center mt-2 mb-6">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ ease: "linear", duration: 15, repeat: Infinity }}
                  className="absolute inset-0 -m-1.5 w-24 h-24 border border-dashed border-orange/30 rounded-full"
                />
                
                <motion.div
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="w-20 h-20 rounded-[28px] bg-gradient-to-tr from-orange to-[#FF9A3C] shadow-lg shadow-orange/30 flex items-center justify-center relative"
                >
                  <Flame className="w-10 h-10 text-white fill-white animate-pulse" />
                </motion.div>
                
                {/* Floating Micro elements */}
                <Sparkles className="absolute -top-1 -right-2 w-5 h-5 text-yellow-500 animate-bounce" style={{ animationDelay: '200ms' }} />
                <Trophy className="absolute -bottom-1 -left-2.5 w-5 h-5 text-orange animate-bounce" style={{ animationDelay: '600ms' }} />
              </div>

              {/* Header Text */}
              <div className="space-y-1.5 mb-5 select-none">
                <div className="flex items-center justify-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-orange animate-pulse" />
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-orange">STREAK EXTENDED!</span>
                  <Sparkles className="w-3.5 h-3.5 text-orange animate-pulse" />
                </div>
                <h2 className="text-2xl font-display text-ink leading-tight">
                  You are absolutely<br />
                  <span className="text-orange italic">on fire!</span>
                </h2>
              </div>

              {/* Milestone Display */}
              <div className="bg-surface2 border border-border rounded-[28px] p-5 mb-6 relative">
                <div className="text-4xl font-display font-black text-ink mb-1 flex items-center justify-center gap-1.5">
                  <span>{celebratedStreak || streak.count || 1}</span>
                  <span className="text-xl font-sans font-extrabold text-orange">DAYS</span>
                </div>
                <p className="text-[10px] text-ink2 leading-relaxed max-w-[210px] mx-auto font-medium">
                  Your daily commitment is paying off. Keep up the high score momentum!
                </p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <button
                  onClick={() => {
                    setShowCelebration(false);
                    scrollToSubjects();
                  }}
                  className="w-full bg-orange hover:bg-orange-dark text-white py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.25em] shadow-lg shadow-orange/20 transition-all active:scale-95 flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 fill-white" />
                  Continue Learning
                </button>
                
                <button
                  onClick={() => setShowCelebration(false)}
                  className="w-full bg-surface2 border border-border hover:bg-border/30 text-ink2 hover:text-ink py-3 rounded-2xl text-[9px] font-black uppercase tracking-[0.2em] transition-all"
                >
                  Awesome, Got It!
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dynamic Coming Soon Workspace Modal */}
      <AnimatePresence>
        {showComingSoon && comingSoonSubject && (
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-md flex items-center justify-center p-4 z-[999]">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-surface max-w-lg w-full rounded-[40px] border border-border p-8 shadow-2xl relative overflow-hidden text-left pointer-events-auto"
            >
              <button 
                onClick={() => setShowComingSoon(false)}
                className="absolute top-6 right-6 w-8 h-8 rounded-full bg-surface2 hover:bg-border/30 flex items-center justify-center transition-all border border-border text-ink3 hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl bg-amber-500/10 text-amber-500 shrink-0">
                    {comingSoonSubject.icon}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-black tracking-widest text-amber-500 flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 animate-pulse" /> Content Coming Soon
                    </span>
                    <h3 className="text-xl font-display text-ink font-semibold mt-0.5">
                      {selectedClass} • {comingSoonSubject.label}
                    </h3>
                  </div>
                </div>

                {/* Status Indicator Panel */}
                <div className="p-4 bg-surface2 rounded-3xl border border-border space-y-3">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase text-ink3">
                    <span>Database Configuration</span>
                    <span className="text-green-600 flex items-center gap-1 font-bold">● Ready</span>
                  </div>
                  <p className="text-xs text-ink2 leading-relaxed">
                    VidyPath core collections (lectures, notes, mock question banks, tests) are configured and secured inside the database metadata for <strong>{selectedClass}</strong>. 
                  </p>
                  
                  {/* Status checklist */}
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-ink2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-green-500">✓</span> Schema Blueprint (Ready)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-green-500">✓</span> Security Rules (Deployed)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-orange animate-pulse">⏳</span> Curriculum Map (Soon)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-orange animate-pulse">⏳</span> VidyaGuru Fine-tune
                    </div>
                  </div>
                </div>

                {/* Interest Form */}
                {voteSubmitted ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center py-6 bg-green-50 rounded-3xl border border-green-100 p-6 space-y-2"
                  >
                    <span className="text-3xl">🎉</span>
                    <h4 className="text-xs font-black uppercase tracking-wider text-green-700">Request Registered!</h4>
                    <p className="text-xs text-green-600/90 leading-relaxed">
                      We have secured your priority vote in our databases. We will notify you once <strong>{comingSoonSubject.label}</strong> goes live for {selectedClass}.
                    </p>
                  </motion.div>
                ) : (
                  <form onSubmit={handleVoteSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase tracking-wider text-ink3 block">
                        What features should we prioritize?
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          'Full Study Chapters',
                          'Spaced Formula Cards',
                          'Interactive DoubtMate',
                          'CBSE Question Bank',
                          'Full-Length Mock Tests'
                        ].map((feat) => {
                          const isSelected = comingSoonFeatureList.includes(feat);
                          return (
                            <button
                              type="button"
                              key={feat}
                              onClick={() => {
                                if (isSelected) {
                                  setComingSoonFeatureList(comingSoonFeatureList.filter(f => f !== feat));
                                } else {
                                  setComingSoonFeatureList([...comingSoonFeatureList, feat]);
                                }
                              }}
                              className={cn(
                                "p-2.5 rounded-xl text-[10.5px] font-semibold text-left border cursor-pointer transition-all flex items-center justify-between",
                                isSelected 
                                  ? "bg-orange-lt border-orange text-orange font-bold" 
                                  : "bg-surface border border-border/80 text-ink2 hover:border-orange/50 hover:bg-surface2"
                              )}
                            >
                              <span>{feat}</span>
                              {isSelected && <span className="text-xs">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-wider text-ink3 block">
                        Highlighted Topic / Curatorial Priority
                      </label>
                      <input
                        type="text"
                        value={comingSoonPriorityTopic}
                        onChange={(e) => setComingSoonPriorityTopic(e.target.value)}
                        placeholder="e.g. Number Systems, Gravitation notes..."
                        className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-xs text-ink placeholder:text-ink3 focus:outline-none focus:border-orange transition-colors"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmittingVote}
                      className="w-full py-3 bg-gradient-to-r from-orange to-amber-500 hover:from-orange/90 hover:to-amber-500/90 text-white font-black text-[10px] uppercase tracking-widest rounded-xl text-center shadow-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmittingVote ? 'Submitting to database...' : 'Submit Request'}
                    </button>
                  </form>
                )}

                {/* Footer action to shift back to 10 */}
                <div className="flex items-center justify-between text-[10px] font-bold text-ink3 border-t border-border/40 pt-4">
                  <span>Explore live learning tools?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClass('CBSE Class 10');
                      setShowComingSoon(false);
                      showToast("🎓 Switched back to active CBSE Class 10 Workspace!");
                    }}
                    className="text-orange hover:underline font-black uppercase tracking-wider bg-transparent p-0 border-none cursor-pointer text-left"
                  >
                    Go back to Class 10
                  </button>
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
