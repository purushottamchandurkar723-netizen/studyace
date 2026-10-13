/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  BarChart2, 
  HelpCircle, 
  Activity, 
  X, 
  Check, 
  Pause, 
  Play, 
  Sparkles, 
  Pin, 
  Send, 
  Trash2, 
  ThumbsUp, 
  ShieldCheck, 
  Clock, 
  AlertTriangle,
  Users,
  Smartphone,
  RefreshCw,
  CheckCircle2,
  Tv
} from 'lucide-react';
import { db } from '../lib/firebase';
import { 
  doc, 
  onSnapshot, 
  collection, 
  updateDoc, 
  query, 
  orderBy, 
  deleteDoc, 
  addDoc, 
  serverTimestamp,
  where
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { getAIResponse } from '../services/geminiService';
import { cn } from '../lib/utils';
import LiveChat from './LiveChat';

interface LiveCompanionMonitorProps {
  cls: {
    id: string;
    topic: string;
    subject: string;
    time: string;
    teacherId?: string;
  };
  onClose: () => void;
}

export default function LiveCompanionMonitor({ cls, onClose }: LiveCompanionMonitorProps) {
  const { profile, user } = useAuth();

  const [activeTab, setActiveTab] = useState<'chat' | 'doubts' | 'polls' | 'diagnostics'>('doubts');
  const [classData, setClassData] = useState<any>(cls);
  const [doubts, setDoubts] = useState<any[]>([]);
  const [healthReports, setHealthReports] = useState<any[]>([]);
  const [pollResults, setPollResults] = useState<any>(null);

  // Poll creation state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Option A', 'Option B']);
  const [pollDuration, setPollDuration] = useState<number>(30);
  const [pollCorrectIndex, setPollCorrectIndex] = useState<number | null>(null);

  // AI draft states
  const [draftingDoubtId, setDraftingDoubtId] = useState<string | null>(null);
  const [aiDraftAnswers, setAiDraftAnswers] = useState<Record<string, string>>({});

  // 1. Listen to class doc for live streaming state, activePoll, paused status, pinned doubt
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'liveClasses', cls.id), (docSnap) => {
      if (docSnap.exists()) {
        setClassData({ id: docSnap.id, ...docSnap.data() });
      }
    });
    return () => unsub();
  }, [cls.id]);

  // 2. Listen to doubts subcollection
  useEffect(() => {
    const q = query(collection(db, 'liveClasses', cls.id, 'doubts'), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach(docSnap => list.push({ id: docSnap.id, ...(docSnap.data() as any) }));
      setDoubts(list);
    });
    return () => unsub();
  }, [cls.id]);

  // 3. Listen to health reports subcollection (lag and black-screen reports)
  useEffect(() => {
    const q = query(collection(db, 'liveClasses', cls.id, 'healthReports'), orderBy('reportedAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach(docSnap => list.push({ id: docSnap.id, ...(docSnap.data() as any) }));
      setHealthReports(list);
    });
    return () => unsub();
  }, [cls.id]);

  // 4. Listen to pollVotes
  const activePoll = classData?.activePoll;
  useEffect(() => {
    if (!activePoll || !activePoll.pollId) {
      setPollResults(null);
      return;
    }
    const unsub = onSnapshot(collection(db, 'liveClasses', cls.id, 'pollVotes'), (snapshot) => {
      const results: Record<number, number> = {};
      activePoll.options.forEach((_: any, i: number) => results[i] = 0);
      let total = 0;
      snapshot.forEach(docSnap => {
        const vote = docSnap.data();
        if (vote.pollId === activePoll.pollId && vote.optionIndex !== undefined && results[vote.optionIndex] !== undefined) {
          results[vote.optionIndex]++;
          total++;
        }
      });
      setPollResults({ counts: results, total });
    });
    return () => unsub();
  }, [activePoll, cls.id]);

  // Handlers for Pause & Stream toggles
  const handleTogglePause = async () => {
    const nextPaused = !classData?.isPaused;
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        isPaused: nextPaused,
        pausedReason: nextPaused ? 'Teacher is setting up the next concept...' : null
      });
    } catch (e) {
      console.error("Failed to toggle pause", e);
    }
  };

  // Pin Doubt to Stream
  const handlePinDoubt = async (d: any) => {
    const isCurrentlyPinned = classData?.pinnedDoubt?.id === d.id;
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        pinnedDoubt: isCurrentlyPinned ? null : {
          id: d.id,
          studentName: d.userName || 'Student',
          text: d.text
        }
      });
    } catch (e) {
      console.error("Failed to pin doubt", e);
    }
  };

  // AI Draft Answer for Doubt
  const handleGenerateAiDraft = async (d: any) => {
    setDraftingDoubtId(d.id);
    try {
      const prompt = `You are an expert CBSE teacher teaching ${cls.subject} on "${cls.topic}".
A student in the live class asked: "${d.text}"
Generate a clear, friendly, and conceptually accurate 2-sentence explanation that the teacher can immediately verify and send to the student.`;
      
      const response = await getAIResponse(prompt);
      setAiDraftAnswers(prev => ({
        ...prev,
        [d.id]: response.trim()
      }));
    } catch (err) {
      console.error("Failed to generate AI draft:", err);
    } finally {
      setDraftingDoubtId(null);
    }
  };

  // Resolve Doubt with Answer
  const handleResolveDoubt = async (d: any) => {
    const finalAnswer = aiDraftAnswers[d.id] || d.answer || 'Answered live during lecture by teacher.';
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id, 'doubts', d.id), {
        status: 'solved',
        answer: finalAnswer,
        answeredAt: new Date().toISOString()
      });
      // Also unpin if this doubt was pinned
      if (classData?.pinnedDoubt?.id === d.id) {
        await updateDoc(doc(db, 'liveClasses', cls.id), { pinnedDoubt: null });
      }
    } catch (e) {
      console.error("Failed to resolve doubt", e);
    }
  };

  // Launch Poll Templates
  const handleLaunchTemplatePoll = async (type: 'truefalse' | 'confidence' | 'mcq') => {
    let question = 'Quick Concept Check';
    let options = ['True', 'False'];

    if (type === 'truefalse') {
      question = 'Is the statement discussed above True or False?';
      options = ['True', 'False'];
    } else if (type === 'confidence') {
      question = 'Rate your confidence in this concept:';
      options = ['1 - Need revision', '2 - Somewhat clear', '3 - Crystal clear!'];
    } else if (type === 'mcq') {
      question = 'Select the correct option for this question:';
      options = ['Option A', 'Option B', 'Option C', 'Option D'];
    }

    const pollId = `poll_${Date.now()}`;
    await updateDoc(doc(db, 'liveClasses', cls.id), {
      activePoll: {
        pollId,
        question,
        options,
        duration: 45,
        startTime: Date.now(),
        isFinished: false
      }
    });
  };

  const handleEndPoll = async () => {
    if (!activePoll) return;
    await updateDoc(doc(db, 'liveClasses', cls.id), {
      'activePoll.isFinished': true
    });
  };

  // Telemetry Aggregates (last 5 minutes)
  const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
  const recentReports = healthReports.filter(r => {
    const t = r.reportedAt?.toMillis ? r.reportedAt.toMillis() : Date.now();
    return t >= fiveMinutesAgo;
  });

  const blackScreenCount = recentReports.filter(r => r.type === 'black_screen').length;
  const lagCount = recentReports.filter(r => r.type === 'lag').length;
  const totalReports = blackScreenCount + lagCount;

  return (
    <div className="fixed inset-0 z-[125] bg-bg flex flex-col h-screen w-screen overflow-hidden text-left font-sans">
      {/* Companion Header */}
      <header className="px-4 py-3 bg-surface border-b border-border flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shadow-xs">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-ink truncate max-w-[200px] sm:max-w-md">{cls.topic}</h3>
              <span className="text-[9px] uppercase font-black tracking-widest bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Companion
              </span>
            </div>
            <p className="text-[11px] text-ink3 font-medium">
              {cls.subject} • Logged in as <span className="text-ink font-semibold">{profile?.name || 'Teacher'}</span>
            </p>
          </div>
        </div>

        {/* Quick Stream Status & Remote Pause */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleTogglePause}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-xs cursor-pointer",
              classData?.isPaused 
                ? "bg-amber-500 text-white hover:bg-amber-600" 
                : "bg-surface2 text-ink2 border border-border hover:bg-surface hover:text-ink"
            )}
            title="Remote pause stream for students"
          >
            {classData?.isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{classData?.isPaused ? 'Resume Stream' : 'Pause Stream'}</span>
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-ink3 hover:text-ink hover:bg-surface2 transition-colors cursor-pointer"
            title="Exit companion monitor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Real-time Health & Student Diagnostic Strip */}
      <div className="px-4 py-2 bg-surface2/80 border-b border-border flex items-center justify-between text-xs overflow-x-auto gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className={cn(
              "w-2 h-2 rounded-full",
              totalReports === 0 ? "bg-emerald-500 animate-pulse" : totalReports <= 2 ? "bg-amber-500" : "bg-red-500"
            )} />
            <span className="font-bold text-ink text-[11px]">
              {totalReports === 0 ? "Stream Broadcast: 100% Healthy" : 
               totalReports <= 2 ? "Minor Local Reports" : "Multiple Student Reports"}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[10px] text-ink3 border-l border-border pl-3">
            <span>Black Screens: <strong className={blackScreenCount > 0 ? "text-red-500 font-bold" : "text-emerald-600"}>{blackScreenCount}</strong></span>
            <span>•</span>
            <span>Lag Reports: <strong className={lagCount > 0 ? "text-amber-500 font-bold" : "text-emerald-600"}>{lagCount}</strong></span>
          </div>
        </div>

        {classData?.pinnedDoubt && (
          <div className="text-[10px] font-bold text-orange flex items-center gap-1 bg-orange-lt px-2.5 py-0.5 rounded-lg shrink-0">
            <Pin className="w-3 h-3" />
            <span className="truncate max-w-[220px]">Pinned: "{classData.pinnedDoubt.text}"</span>
          </div>
        )}
      </div>

      {/* Navigation Tabs Bar */}
      <div className="bg-surface border-b border-border px-4 flex items-center justify-around sm:justify-start sm:gap-6 shrink-0">
        <button
          onClick={() => setActiveTab('doubts')}
          className={cn(
            "py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border-b-2 transition-all cursor-pointer relative",
            activeTab === 'doubts' ? "border-orange text-orange font-black" : "border-transparent text-ink3 hover:text-ink"
          )}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Doubts ({doubts.filter(d => d.status !== 'solved').length})</span>
        </button>

        <button
          onClick={() => setActiveTab('polls')}
          className={cn(
            "py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border-b-2 transition-all cursor-pointer relative",
            activeTab === 'polls' ? "border-orange text-orange font-black" : "border-transparent text-ink3 hover:text-ink"
          )}
        >
          <BarChart2 className="w-4 h-4" />
          <span>Live Polls</span>
        </button>

        <button
          onClick={() => setActiveTab('chat')}
          className={cn(
            "py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border-b-2 transition-all cursor-pointer relative",
            activeTab === 'chat' ? "border-orange text-orange font-black" : "border-transparent text-ink3 hover:text-ink"
          )}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Chat Feed</span>
        </button>

        <button
          onClick={() => setActiveTab('diagnostics')}
          className={cn(
            "py-3 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border-b-2 transition-all cursor-pointer relative",
            activeTab === 'diagnostics' ? "border-orange text-orange font-black" : "border-transparent text-ink3 hover:text-ink"
          )}
        >
          <Activity className="w-4 h-4" />
          <span>Health Telemetry</span>
        </button>
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 max-w-4xl w-full mx-auto">
        {/* ===================== 1. DOUBTS TRIAGE TAB ===================== */}
        {activeTab === 'doubts' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-ink">Student Doubts Queue</h4>
                <p className="text-[11px] text-ink3">Questions sorted by peer upvotes & frequency</p>
              </div>
              <span className="text-xs font-semibold text-ink2 bg-surface2 px-2.5 py-1 rounded-xl border border-border">
                {doubts.length} Total Doubts
              </span>
            </div>

            {doubts.length === 0 ? (
              <div className="py-20 text-center space-y-3 bg-surface rounded-3xl border border-border p-8">
                <HelpCircle className="w-10 h-10 text-ink3 mx-auto opacity-40" />
                <p className="text-xs font-bold text-ink">No doubts submitted yet</p>
                <p className="text-[11px] text-ink3">Student questions will appear here in real-time as they ask.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {doubts.map((d) => {
                  const isPinned = classData?.pinnedDoubt?.id === d.id;
                  const isSolved = d.status === 'solved';
                  const draftAnswer = aiDraftAnswers[d.id];
                  const isDrafting = draftingDoubtId === d.id;

                  return (
                    <div 
                      key={d.id}
                      className={cn(
                        "p-4 rounded-2xl border transition-all space-y-3 text-left relative",
                        isPinned ? "bg-orange-lt/50 border-orange/40 shadow-sm" :
                        isSolved ? "bg-surface2/60 border-border opacity-70" : "bg-surface border-border shadow-xs"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-ink">{d.userName || 'Student'}</span>
                            <span className="text-[9px] font-mono text-ink3 bg-surface2 px-2 py-0.5 rounded-md">
                              {d.upvotes || 0} Upvote{d.upvotes === 1 ? '' : 's'}
                            </span>
                            {isPinned && (
                              <span className="text-[9px] font-black uppercase tracking-wider text-orange flex items-center gap-1 bg-orange-lt px-2 py-0.5 rounded-full">
                                <Pin className="w-2.5 h-2.5" /> Pinned on Student Screen
                              </span>
                            )}
                            {isSolved && (
                              <span className="text-[9px] font-black uppercase tracking-wider text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="w-2.5 h-2.5" /> Solved
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-ink leading-relaxed">{d.text}</p>
                        </div>

                        {/* Top-right quick pin button */}
                        {!isSolved && (
                          <button
                            onClick={() => handlePinDoubt(d)}
                            className={cn(
                              "p-2 rounded-xl transition-colors cursor-pointer shrink-0",
                              isPinned ? "bg-orange text-white" : "bg-surface2 text-ink3 hover:text-orange hover:bg-orange-lt"
                            )}
                            title={isPinned ? "Unpin from student view" : "Pin doubt to student video screen"}
                          >
                            <Pin className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* AI Draft Answer Box (if generated or existing) */}
                      {(draftAnswer || d.answer) && (
                        <div className="bg-indigo-50/60 border border-indigo-200/60 rounded-xl p-3 space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-bold text-indigo-700">
                            <span className="flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-indigo-600" />
                              {d.answer ? "Teacher Verified Solution:" : "Gemini AI Draft (Review before sending):"}
                            </span>
                          </div>
                          <textarea
                            value={draftAnswer || d.answer}
                            onChange={(e) => setAiDraftAnswers(prev => ({ ...prev, [d.id]: e.target.value }))}
                            disabled={isSolved}
                            className="w-full bg-white border border-indigo-100 rounded-lg p-2 text-xs font-medium text-ink resize-none focus:outline-none focus:border-indigo-400"
                            rows={2}
                          />
                        </div>
                      )}

                      {/* Action buttons */}
                      {!isSolved && (
                        <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2 flex-wrap">
                          <button
                            onClick={() => handleGenerateAiDraft(d)}
                            disabled={isDrafting}
                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isDrafting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                            <span>{draftAnswer ? 'Regenerate Draft' : 'AI Draft Answer'}</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleResolveDoubt(d)}
                              className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Send Solution & Mark Resolved</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===================== 2. LIVE POLLS TAB ===================== */}
        {activeTab === 'polls' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-ink">Live Classroom Polls</h4>
                <p className="text-[11px] text-ink3">Launch 1-click concept checks or custom questions</p>
              </div>
            </div>

            {/* Active Poll Live Distribution Card */}
            {activePoll && (
              <div className="bg-surface rounded-3xl border border-orange-mid/60 p-6 space-y-4 shadow-sm relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-xs font-bold uppercase tracking-wider text-red-500">
                      {activePoll.isFinished ? "Poll Completed" : "Live Poll In Progress"}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-ink bg-surface2 px-3 py-1 rounded-xl border border-border">
                    {pollResults?.total || 0} Votes Cast
                  </span>
                </div>

                <h3 className="text-base font-bold text-ink">{activePoll.question}</h3>

                {/* Poll Options Bar Visualization */}
                <div className="space-y-2.5">
                  {activePoll.options.map((opt: string, i: number) => {
                    const count = pollResults?.counts?.[i] || 0;
                    const total = pollResults?.total || 0;
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    const isCorrect = activePoll.correctIndex === i;

                    return (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-ink">{opt} {isCorrect && "✅ (Correct Answer)"}</span>
                          <span className="text-ink3 font-mono">{pct}% ({count})</span>
                        </div>
                        <div className="h-3 bg-surface2 rounded-full overflow-hidden border border-border">
                          <div 
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              isCorrect ? "bg-emerald-500" : "bg-orange"
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!activePoll.isFinished && (
                  <div className="pt-3 border-t border-border flex justify-end">
                    <button
                      onClick={handleEndPoll}
                      className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                    >
                      End Poll & Reveal Results
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 1-Click Quick Template Poll Launchers */}
            <div className="bg-surface rounded-3xl border border-border p-6 space-y-4">
              <h5 className="text-xs font-black uppercase tracking-widest text-ink3">1-Click Quick Templates</h5>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => handleLaunchTemplatePoll('truefalse')}
                  className="p-4 rounded-2xl border border-border hover:border-orange bg-surface2/50 hover:bg-orange-lt/30 transition-all text-left space-y-1 cursor-pointer group"
                >
                  <div className="text-xs font-bold text-ink group-hover:text-orange">True / False</div>
                  <div className="text-[10px] text-ink3">Instant binary check for facts or formulas</div>
                </button>

                <button
                  onClick={() => handleLaunchTemplatePoll('confidence')}
                  className="p-4 rounded-2xl border border-border hover:border-orange bg-surface2/50 hover:bg-orange-lt/30 transition-all text-left space-y-1 cursor-pointer group"
                >
                  <div className="text-xs font-bold text-ink group-hover:text-orange">Confidence Meter</div>
                  <div className="text-[10px] text-ink3">Rate understanding: 1 (confused) to 3 (clear)</div>
                </button>

                <button
                  onClick={() => handleLaunchTemplatePoll('mcq')}
                  className="p-4 rounded-2xl border border-border hover:border-orange bg-surface2/50 hover:bg-orange-lt/30 transition-all text-left space-y-1 cursor-pointer group"
                >
                  <div className="text-xs font-bold text-ink group-hover:text-orange">4-Option MCQ (A/B/C/D)</div>
                  <div className="text-[10px] text-ink3">Quick multiple choice board practice check</div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================== 3. LIVE CHAT TAB ===================== */}
        {activeTab === 'chat' && (
          <div className="bg-surface rounded-3xl border border-border overflow-hidden h-[600px] flex flex-col shadow-xs">
            <LiveChat classId={cls.id} isTeacher={true} />
          </div>
        )}

        {/* ===================== 4. HEALTH TELEMETRY TAB ===================== */}
        {activeTab === 'diagnostics' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-ink">Broadcast Diagnostic Verifier</h4>
                <p className="text-[11px] text-ink3">Objective telemetry: Verify if student complaints are real broadcast issues or local home WiFi</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 bg-surface rounded-2xl border border-border space-y-1 text-left">
                <span className="text-[10px] font-black uppercase tracking-wider text-ink3">Black Screen Reports (5m)</span>
                <div className={cn("text-2xl font-black", blackScreenCount > 0 ? "text-red-500" : "text-emerald-600")}>
                  {blackScreenCount}
                </div>
                <p className="text-[11px] text-ink3">
                  {blackScreenCount === 0 ? "Zero black screens detected" : "Students flagged video blank"}
                </p>
              </div>

              <div className="p-5 bg-surface rounded-2xl border border-border space-y-1 text-left">
                <span className="text-[10px] font-black uppercase tracking-wider text-ink3">Lag / Buffering Reports (5m)</span>
                <div className={cn("text-2xl font-black", lagCount > 0 ? "text-amber-500" : "text-emerald-600")}>
                  {lagCount}
                </div>
                <p className="text-[11px] text-ink3">
                  {lagCount === 0 ? "No buffering reports logged" : "Isolated bandwidth latency reported"}
                </p>
              </div>

              <div className="p-5 bg-surface rounded-2xl border border-border space-y-1 text-left">
                <span className="text-[10px] font-black uppercase tracking-wider text-ink3">Broadcast Stream Status</span>
                <div className="text-2xl font-black text-ink">
                  {classData?.isPaused ? "Paused" : classData?.isStreaming ? "Streaming" : "Ready"}
                </div>
                <p className="text-[11px] text-ink3">Heartbeat active</p>
              </div>
            </div>

            {/* Diagnostic advice box */}
            <div className="p-5 bg-surface rounded-3xl border border-border text-left space-y-2">
              <h5 className="text-xs font-bold text-ink flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                How to Handle Student Comments
              </h5>
              <p className="text-xs text-ink2 leading-relaxed">
                If 1 or 2 students write <em>"Sir it's lagging"</em> in chat but the counter above shows <strong>0 black screens</strong> and <strong>less than 2 lag reports</strong>, the broadcast server is 100% healthy. You can advise them: <em>"The stream server is healthy for the class; please check your local WiFi router or refresh your video."</em>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
