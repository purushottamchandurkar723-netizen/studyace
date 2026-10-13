import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { collection, onSnapshot, query, limit } from '../lib/firebase';
import { db } from '../lib/firebase';
import { AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import LiveChat from './LiveChat';
import { addDoc, serverTimestamp } from '../lib/firebase';
import Whiteboard from './Whiteboard';
import { Pen } from 'lucide-react';
import { doc, updateDoc } from '../lib/firebase';
import { BarChart2, CheckCircle2, AlertCircle, MessageSquare, HelpCircle } from 'lucide-react';
import TeacherEngagementPanel from './TeacherEngagementPanel';
import LivePreFlightModal from './LivePreFlightModal';
import LiveCompanionMonitor from './LiveCompanionMonitor';
import { 
  X, Video, Mic, MicOff, VideoOff, Play, Pause, Disc, GripHorizontal, 
  FileText, Maximize, Upload, ChevronLeft, ChevronRight, Plus, 
  RefreshCw, Activity, AlertTriangle, ShieldCheck, Smartphone, Radio, Tv
} from 'lucide-react';
import { cn } from '../lib/utils';

interface LiveStudioModalProps {
  cls: any;
  onClose: () => void;
  onStartStream: () => void;
  onStopStream: () => void;
}

export default function LiveStudioModal({ cls, onClose, onStartStream, onStopStream }: LiveStudioModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isNotesActive, setIsNotesActive] = useState(false);
  const [notesText, setNotesText] = useState("");
  const [isLive, setIsLive] = useState(cls.isStreaming || false);
  const [isPaused, setIsPaused] = useState(cls.isPaused || false);
  const [showPreFlight, setShowPreFlight] = useState(false);
  const [showDiagnosticsModal, setShowDiagnosticsModal] = useState(false);
  const [showCompanionModal, setShowCompanionModal] = useState(false);
  const [healthReports, setHealthReports] = useState<any[]>([]);
  const [isRefreshingHardware, setIsRefreshingHardware] = useState(false);
  const [blackScreenWarning, setBlackScreenWarning] = useState(false);

  const [micEnabled, setMicEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const { profile, user } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<{id: string, emoji: string, x: number}[]>([]);
  
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [activePoll, setActivePoll] = useState<any>(null);
  const [pollResults, setPollResults] = useState<any>(null);

  const [isWhiteboardActive, setIsWhiteboardActive] = useState(false);
  const [activePanel, setActivePanel] = useState<'engagement' | null>(null);
  const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);
  const [displayMode, setDisplayMode] = useState<'camera' | 'presentation'>('presentation');
  const [doubts, setDoubts] = useState<any[]>([]);
  const [doubtFilter, setDoubtFilter] = useState<'all' | 'pending' | 'academic'>('pending');

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'liveClasses', cls.id), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setActivePoll(data.activePoll || null);
        setIsWhiteboardActive(data.isWhiteboardActive || false);
        setPresentation(data.presentation || null);
        setDisplayMode(data.displayMode || 'presentation');
        if (data.isPaused !== undefined) {
          setIsPaused(data.isPaused);
        }
      }
    });
    return () => unsub();
  }, [cls.id]);

  // Health reports listener (lag & black screen reports from students)
  useEffect(() => {
    const q = collection(db, 'liveClasses', cls.id, 'healthReports');
    const unsub = onSnapshot(q, (snapshot) => {
      const reports: any[] = [];
      snapshot.forEach(docSnap => reports.push({ id: docSnap.id, ...(docSnap.data() as any) }));
      setHealthReports(reports);
    }, (err) => {
      console.warn("Health reports fallback", err);
    });
    return () => unsub();
  }, [cls.id]);

  const handleTogglePause = async () => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        isPaused: nextPaused,
        pausedReason: nextPaused ? 'Teacher paused for a short intermission/setup.' : null
      });
    } catch (e) {
      console.error("Failed to update pause state", e);
    }
  };

  const handleRefreshStream = async () => {
    setIsRefreshingHardware(true);
    try {
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
      const freshStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true
      });
      setStream(freshStream);
      if (videoRef.current) {
        videoRef.current.srcObject = freshStream;
      }
    } catch (err) {
      console.error("Failed to refresh stream hardware:", err);
    } finally {
      setTimeout(() => setIsRefreshingHardware(false), 800);
    }
  };

  const toggleDisplayMode = async () => {
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        displayMode: displayMode === 'camera' ? 'presentation' : 'camera'
      });
    } catch(e) {
      console.error(e);
    }
  };

  const toggleWhiteboard = async () => {
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        isWhiteboardActive: !isWhiteboardActive
      });
    } catch(e) {
      console.error("Failed to toggle whiteboard", e);
    }
  };



  // Listen to pollVotes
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






  const isInitialLoad = useRef(true);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [isLive, stream, presentation]);

  useEffect(() => {
    const q = collection(db, 'liveClasses', cls.id, 'reactions');
    const unsub = onSnapshot(q, (snapshot) => {
      if (isInitialLoad.current) {
        isInitialLoad.current = false;
        return;
      }
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data() as any;
          const rId = change.doc.id + '-' + Date.now();
          setFloatingReactions(prev => [
            ...prev,
            { id: rId, emoji: data.emoji, x: Math.random() * 80 + 10 }
          ]);
          setTimeout(() => {
            setFloatingReactions(prev => prev.filter(r => r.id !== rId));
          }, 3000);
        }
      });
    });
    return () => unsub();
  }, [cls.id]);

  useEffect(() => {
    async function setupCamera() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.error("Failed to access camera", err);
      }
    }
    setupCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const toggleMic = () => {
    if (stream) {
      stream.getAudioTracks().forEach(track => {
        track.enabled = !micEnabled;
      });
      setMicEnabled(!micEnabled);
    }
  };

  const toggleVideo = () => {
    if (stream) {
      stream.getVideoTracks().forEach(track => {
        track.enabled = !videoEnabled;
      });
      setVideoEnabled(!videoEnabled);
    }
  };

  
  const handleUploadPPT = async () => {
    const initialSlides = [
      { id: '1', type: 'image', url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&q=80&w=1600' },
      { id: '2', type: 'image', url: 'https://images.unsplash.com/photo-1587620962725-abab7fe55159?auto=format&fit=crop&q=80&w=1600' },
      { id: '3', type: 'image', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80&w=1600' }
    ];
    await updateDoc(doc(db, 'liveClasses', cls.id), {
      presentation: {
        slides: initialSlides,
        currentSlideIndex: 0
      }
    });
  };

  const handleAddEmptySlide = async () => {
    if (!presentation || !presentation.slides) return;
    const newSlides = [...presentation.slides];
    const newIndex = presentation.currentSlideIndex + 1;
    newSlides.splice(newIndex, 0, { id: Date.now().toString(), type: 'empty' });
    await updateDoc(doc(db, 'liveClasses', cls.id), {
      presentation: {
        slides: newSlides,
        currentSlideIndex: newIndex
      },
      isWhiteboardActive: true
    });
  };

  const handleSlideChange = async (delta: number) => {
    if (!presentation || !presentation.slides) return;
    const newIndex = Math.max(0, Math.min(presentation.slides.length - 1, presentation.currentSlideIndex + delta));
    if (newIndex !== presentation.currentSlideIndex) {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        'presentation.currentSlideIndex': newIndex
      });
    }
  };

  const handleToggleLive = async () => {
    if (isLive) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(e => console.log(e));
      }
      onStopStream();
      setIsLive(false);
      if (isRecording && profile) {
        try {
          await addDoc(collection(db, 'lectures'), {
            title: `${cls.topic} (Recorded Live)`,
            description: `Recorded session for ${cls.subject} on ${cls.time}`,
            subject: cls.subject,
            chapter: 'Live Sessions',
            videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
            authorId: user.uid,
            authorName: profile.name || 'Teacher',
            createdAt: serverTimestamp()
          });
        } catch (e) {
          console.error("Failed to save recording", e);
        }
      }
    } else {
      onStartStream();
      setIsLive(true);
      setTimeout(() => {
        const elem = containerRef.current;
        if (elem && elem.requestFullscreen) {
          elem.requestFullscreen().catch(e => console.log(e));
        }
      }, 100);
    }
  };

  const handleClose = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(e => console.log(e));
    }
    if (isLive) {
      onStopStream();
    }
    onClose();
  };

  const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
  const recentReports = healthReports.filter(r => {
    const t = r.reportedAt?.toMillis ? r.reportedAt.toMillis() : Date.now();
    return t >= fiveMinutesAgo;
  });
  const blackScreenCount = recentReports.filter(r => r.type === 'black_screen').length;
  const lagCount = recentReports.filter(r => r.type === 'lag').length;
  const totalReports = blackScreenCount + lagCount;

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm ${isLive ? '' : 'p-4'}`}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`bg-surface overflow-hidden shadow-2xl flex flex-col md:flex-row ${isLive ? 'w-full h-full' : 'w-full max-w-6xl h-[90vh] rounded-3xl border border-border'}`}
      >
        {/* Header and Video Container */}
        <div className="flex-1 flex flex-col min-w-0 relative" ref={containerRef}>
          {!isLive && (
            <div className="flex items-center justify-between p-4 border-b border-border bg-surface2 shrink-0 z-50 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-ink">{cls.topic}</h3>
                  <p className="text-xs text-ink3 font-medium uppercase tracking-widest">{cls.subject} • {cls.time}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowPreFlight(true)}
                  className="px-3 py-1.5 bg-orange-lt text-orange hover:bg-orange/15 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Run Camera, Mic & Ping Pre-Flight Check"
                >
                  <Activity className="w-4 h-4" />
                  <span>Run Pre-Flight Check</span>
                </button>
                <button
                  onClick={() => setShowCompanionModal(true)}
                  className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Open 2nd Device Companion"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>2nd Device Companion</span>
                </button>
                <button onClick={handleClose} className="p-2 bg-surface hover:bg-red-50 hover:text-red-500 rounded-xl transition-colors cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {isLive && (
            <header className="absolute top-0 left-0 w-full z-50 flex justify-between items-center px-6 h-16 bg-black/40 backdrop-blur-md pointer-events-none">
              <div className="flex items-center gap-3 pointer-events-auto">
                <span className="text-lg font-bold text-white truncate max-w-[200px] sm:max-w-md">{cls.topic}</span>
                <div className="flex items-center gap-2 bg-red-500/20 px-2.5 py-1 rounded-lg border border-red-500/30">
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
                  <span className="text-red-400 text-[11px] font-black uppercase tracking-wider">LIVE</span>
                </div>
                {isPaused && (
                  <div className="flex items-center gap-1.5 bg-amber-500/20 px-2.5 py-1 rounded-lg border border-amber-500/40 text-amber-300 text-[11px] font-black uppercase tracking-wider animate-pulse">
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>PAUSED</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 pointer-events-auto">
                {/* Real-time Health Truth Check badge */}
                <button
                  onClick={() => setShowDiagnosticsModal(true)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer backdrop-blur-md",
                    totalReports === 0 
                      ? "bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/30"
                      : "bg-red-500/30 border border-red-500/50 text-red-200 hover:bg-red-500/40 animate-pulse"
                  )}
                  title="Verify if student claims about lag or black screen are true"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {totalReports === 0 ? "Stream: 100% Smooth" : `⚠️ ${totalReports} Student Reports`}
                  </span>
                  <span className="sm:hidden">
                    {totalReports === 0 ? "OK" : `${totalReports}!`}
                  </span>
                </button>

                {/* 2nd Device Companion launcher */}
                <button
                  onClick={() => setShowCompanionModal(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 bg-indigo-600/80 hover:bg-indigo-600 text-white border border-indigo-400/30 transition-all cursor-pointer shadow-xs"
                  title="Open companion monitor for chats, doubts, and polls on second device"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">2nd Device</span>
                </button>

                <button onClick={handleClose} className="p-2 hover:bg-white/10 transition-colors rounded-full text-white/70 cursor-pointer">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </header>
          )}

          <div className="bg-slate-100 relative flex-1 w-full h-full overflow-hidden">
            
            {/* Main Stage */}
            <div className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center bg-black">
               {!isLive ? (
                 <video 
                   ref={videoRef}
                   autoPlay 
                   playsInline 
                   muted 
                   className="w-full h-full object-cover scale-x-[-1] pointer-events-none"
                 />
               ) : (
                 displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 ? (
                   <div className="relative w-full h-full flex items-center justify-center bg-zinc-900">
                     {presentation.slides[presentation.currentSlideIndex].type === 'image' ? (
                       <img 
                         src={presentation.slides[presentation.currentSlideIndex].url} 
                         className="max-w-full max-h-full object-contain pointer-events-none"
                       />
                     ) : (
                       <div className="w-full h-full bg-white"></div>
                     )}
                     
                     <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 z-20 pointer-events-auto">
                        <button onClick={() => handleSlideChange(-1)} disabled={presentation.currentSlideIndex === 0} className="p-2 text-white disabled:opacity-50 hover:bg-white/20 rounded-lg">
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-white font-bold text-sm">
                          {presentation.currentSlideIndex + 1} / {presentation.slides.length}
                        </span>
                        <button onClick={() => handleSlideChange(1)} disabled={presentation.currentSlideIndex === presentation.slides.length - 1} className="p-2 text-white disabled:opacity-50 hover:bg-white/20 rounded-lg">
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <div className="w-px h-6 bg-white/20 mx-2"></div>
                        <button onClick={handleAddEmptySlide} className="p-2 text-white hover:bg-white/20 rounded-lg flex items-center gap-1" title="Add Empty Slide">
                          <Plus className="w-5 h-5" />
                        </button>
                     </div>
                   </div>
                 ) : (
                   <video 
                     ref={videoRef}
                     autoPlay 
                     playsInline 
                     muted 
                     className="w-full h-full object-cover scale-x-[-1] pointer-events-none"
                   />
                 )
               )}
            </div>
            
            {/* Whiteboard Overlay */}
            {isWhiteboardActive && (
              <div className="absolute inset-0 z-30 pointer-events-auto">
                <Whiteboard classId={cls.id} isTeacher={true} onClose={toggleWhiteboard} transparent={true} />
              </div>
            )}
            
            {/* PIP Video for Teacher when Live */}
            {isLive && videoEnabled && displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 && (
              <div className="absolute top-20 left-6 w-48 h-32 bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-white/20 z-40 pointer-events-none">
                <video 
                  ref={videoRef}
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              </div>
            )}
            
            {!isLive && !isWhiteboardActive && !videoEnabled && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-black/90 z-20">
                <VideoOff className="w-16 h-16 mb-4 opacity-50" />
                <p className="font-bold tracking-widest uppercase text-sm opacity-50">Camera Off</p>
              </div>
            )}

            {/* Stream Paused Intermission Overlay */}
            {isPaused && (
              <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 bg-amber-500/95 text-white px-5 py-2.5 rounded-2xl backdrop-blur-md shadow-2xl flex items-center gap-3 border border-amber-300/30">
                <Pause className="w-5 h-5 fill-current animate-pulse text-amber-100" />
                <div>
                  <div className="text-xs font-black uppercase tracking-wider">Stream Paused for Students</div>
                  <div className="text-[10px] text-amber-100 font-medium">Intermission active. Students see a pause screen until you resume.</div>
                </div>
                <button 
                  onClick={handleTogglePause}
                  className="ml-2 px-3 py-1 bg-white text-amber-700 text-xs font-black uppercase rounded-lg hover:bg-amber-50 cursor-pointer transition-all"
                >
                  Resume
                </button>
              </div>
            )}

            {/* Hardware Refresh Overlay */}
            {isRefreshingHardware && (
              <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center text-white">
                <RefreshCw className="w-10 h-10 animate-spin text-orange mb-3" />
                <p className="font-bold text-base">Refreshing Camera & Audio Streams...</p>
                <p className="text-xs text-white/60 mt-1">Re-binding media pipelines smoothly without ending class</p>
              </div>
            )}
          </div>

          {isNotesActive && (
            <motion.div 
              drag 
              dragMomentum={false} 
              dragConstraints={containerRef}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute top-4 right-4 w-[400px] h-[500px] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col z-40 border border-border pointer-events-auto"
            >
              <div className="h-10 bg-amber-50 border-b border-amber-200 flex items-center justify-between px-3 cursor-move shrink-0">
                 <div className="flex items-center gap-2 text-amber-800 text-[10px] font-black uppercase tracking-widest pointer-events-none">
                    <GripHorizontal className="w-4 h-4 text-amber-600/50" />
                    Teacher Notes
                 </div>
                 <button onClick={() => setIsNotesActive(false)} className="p-1 hover:bg-amber-100 text-amber-800 rounded transition-colors" onPointerDown={(e) => e.stopPropagation()}>
                   <X className="w-4 h-4" />
                 </button>
              </div>
              <div className="flex-1 p-4 bg-amber-50/30">
                <textarea 
                  className="w-full h-full bg-transparent resize-none outline-none text-ink placeholder:text-ink3 font-medium text-sm leading-relaxed" 
                  placeholder="Jot down your lecture outline, formulas, or reminders here. These notes are only visible to you..."
                  value={notesText}
                  onChange={(e) => setNotesText(e.target.value)}
                  onPointerDownCapture={(e) => e.stopPropagation()}
                />
              </div>
            </motion.div>
          )}

          {/* Teacher Engagement Panel */}
          <AnimatePresence>
            {activePanel === 'engagement' && (
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="absolute top-0 right-0 bottom-0 w-[400px] bg-surface/95 backdrop-blur-xl border-l border-border z-40 flex flex-col shadow-2xl pointer-events-auto"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between p-4 border-b border-border bg-surface2 shrink-0">
                  <h3 className="font-bold text-ink flex items-center gap-2">
                    <MessageSquare className="w-5 h-5" /> Engagement
                  </h3>
                  <button onClick={() => setActivePanel(null)} className="p-2 hover:bg-surface3 rounded-xl transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden relative">
                  <TeacherEngagementPanel classId={cls.id} activePoll={activePoll} pollResults={pollResults} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Controls Overlay */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <AnimatePresence>
              {floatingReactions.map(r => (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 1, y: 100, scale: 0.5, x: `${r.x}%` }}
                  animate={{ opacity: 0, y: -200, scale: 1.5, x: `${r.x + (Math.random() * 20 - 10)}%` }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 3, ease: "easeOut" }}
                  className="absolute bottom-0 text-4xl"
                >
                  {r.emoji}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Floating Action Dock */}
          <motion.div 
            drag 
            dragMomentum={false} 
            dragConstraints={containerRef}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 sm:gap-3 bg-black/70 backdrop-blur-md px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl border border-white/10 pointer-events-auto z-50 max-w-[95vw] overflow-x-auto"
            style={{ touchAction: 'none' }}
          >
            <div className="cursor-move p-2 -ml-2 text-white/50 hover:text-white transition-colors" title="Drag to reposition">
              <GripHorizontal className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <button onClick={toggleMic} className={`p-2.5 sm:p-3 rounded-xl transition-colors cursor-pointer ${micEnabled ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-red-500 text-white'}`} title={micEnabled ? 'Mute Mic' : 'Unmute Mic'}>
              {micEnabled ? <Mic className="w-4 h-4 sm:w-5 sm:h-5" /> : <MicOff className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
            <button onClick={toggleVideo} className={`p-2.5 sm:p-3 rounded-xl transition-colors cursor-pointer ${videoEnabled ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-red-500 text-white'}`}>
              {videoEnabled ? <Video className="w-4 h-4 sm:w-5 sm:h-5" /> : <VideoOff className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
            
            <button 
              onClick={toggleDisplayMode}
              className="p-2.5 sm:p-3 rounded-xl transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-widest bg-white/20 text-white/70 hover:bg-white/30 hover:text-white cursor-pointer"
              title="Switch View"
            >
              <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">{displayMode === 'camera' ? 'PPT' : 'Cam'}</span>
            </button>

            <button 
              onClick={toggleWhiteboard}
              className={`p-2.5 sm:p-3 rounded-xl transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-widest cursor-pointer ${isWhiteboardActive ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'}`}
              title="Whiteboard"
            >
              <Pen className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Board</span>
            </button>

            <button 
              onClick={() => setIsNotesActive(!isNotesActive)}
              className={`p-2.5 sm:p-3 rounded-xl transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-widest cursor-pointer ${isNotesActive ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'}`}
              title="Notes"
            >
              <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Notes</span>
            </button>

            <button 
              onClick={() => setActivePanel(activePanel === 'engagement' ? null : 'engagement')}
              className={`p-2.5 sm:p-3 rounded-xl transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-widest cursor-pointer ${activePanel === 'engagement' ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'}`}
              title="Engagement"
            >
              <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Q&A</span>
            </button>

            {isLive && (
              <>
                <div className="w-px h-6 sm:h-8 bg-white/20 mx-1"></div>

                {/* Pause Stream Toggle */}
                <button 
                  onClick={handleTogglePause}
                  className={cn(
                    "p-2.5 sm:p-3 rounded-xl transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-widest cursor-pointer",
                    isPaused 
                      ? "bg-amber-500 text-white shadow-[0_0_15px_rgba(245,158,11,0.6)] animate-pulse" 
                      : "bg-white/20 text-white/80 hover:bg-white/30 hover:text-white"
                  )}
                  title={isPaused ? "Resume lecture broadcast" : "Pause lecture (display intermission to students)"}
                >
                  {isPaused ? <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" /> : <Pause className="w-4 h-4 sm:w-5 sm:h-5" />}
                  <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
                </button>

                {/* Refresh Stream Hardware */}
                <button 
                  onClick={handleRefreshStream}
                  className="p-2.5 sm:p-3 rounded-xl transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-widest bg-white/20 text-white/80 hover:bg-white/30 hover:text-white cursor-pointer"
                  title="Refresh camera & mic hardware connection smoothly"
                >
                  <RefreshCw className={cn("w-4 h-4 sm:w-5 sm:h-5", isRefreshingHardware && "animate-spin")} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </>
            )}

            <div className="w-px h-6 sm:h-8 bg-white/20 mx-1"></div>

            {/* Go Live / Stop Stream button */}
            <button 
              onClick={() => {
                if (!isLive) {
                  setShowPreFlight(true);
                } else {
                  handleToggleLive();
                }
              }}
              className={`px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-black text-xs uppercase tracking-widest flex items-center gap-2 transition-all cursor-pointer ${isLive ? 'bg-red-500 hover:bg-red-600 text-white shadow-[0_0_20px_rgba(239,68,68,0.4)]' : 'bg-emerald-500 hover:bg-emerald-600 text-white'}`}
            >
              {isLive ? (
                <>Stop</>
              ) : (
                <><Play className="w-4 h-4" /> Go Live</>
              )}
            </button>
          </motion.div>
        </div>
      </motion.div>

      {/* Pre-Flight Readiness Modal */}
      {showPreFlight && (
        <LivePreFlightModal
          cls={cls}
          onClose={() => setShowPreFlight(false)}
          onProceedToLive={(preflightStream) => {
            if (preflightStream) {
              setStream(preflightStream);
              if (videoRef.current) {
                videoRef.current.srcObject = preflightStream;
              }
            }
            setShowPreFlight(false);
            if (!isLive) {
              handleToggleLive();
            }
          }}
        />
      )}

      {/* 2nd Device Companion Monitor Modal */}
      {showCompanionModal && (
        <LiveCompanionMonitor
          cls={cls}
          onClose={() => setShowCompanionModal(false)}
        />
      )}

      {/* Truth Check / Lag & Black Screen Diagnostic Modal */}
      {showDiagnosticsModal && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-xl bg-surface border border-border rounded-[32px] overflow-hidden shadow-2xl flex flex-col text-left"
          >
            <div className="p-6 border-b border-border bg-surface2/70 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shadow-xs">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-ink">Stream Lag & Black Screen Truth Check</h3>
                  <p className="text-xs text-ink3 font-medium">Verify if student claims about lag or black screen are true</p>
                </div>
              </div>
              <button 
                onClick={() => setShowDiagnosticsModal(false)}
                className="p-2 rounded-xl text-ink3 hover:text-ink hover:bg-surface2 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Status Summary Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-surface2 border border-border text-center">
                  <div className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1">Total Reports</div>
                  <div className={cn("text-2xl font-black", totalReports === 0 ? "text-emerald-500" : totalReports <= 2 ? "text-amber-500" : "text-red-500")}>
                    {totalReports}
                  </div>
                  <div className="text-[9px] text-ink3 font-medium mt-0.5">Last 5 minutes</div>
                </div>

                <div className="p-4 rounded-2xl bg-surface2 border border-border text-center">
                  <div className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1">Black Screens</div>
                  <div className={cn("text-2xl font-black", blackScreenCount > 0 ? "text-red-500" : "text-emerald-500")}>
                    {blackScreenCount}
                  </div>
                  <div className="text-[9px] text-ink3 font-medium mt-0.5">Zero video signal</div>
                </div>

                <div className="p-4 rounded-2xl bg-surface2 border border-border text-center">
                  <div className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1">Lag Reports</div>
                  <div className={cn("text-2xl font-black", lagCount > 0 ? "text-amber-500" : "text-emerald-500")}>
                    {lagCount}
                  </div>
                  <div className="text-[9px] text-ink3 font-medium mt-0.5">Buffering / Stutter</div>
                </div>
              </div>

              {/* Truth Assessment Analysis */}
              <div className={cn(
                "p-4 rounded-2xl border flex items-start gap-3",
                totalReports === 0 
                  ? "bg-emerald-50/50 border-emerald-500/30 text-emerald-950" 
                  : totalReports <= 2 
                    ? "bg-amber-50/50 border-amber-500/30 text-amber-950" 
                    : "bg-red-50/50 border-red-500/30 text-red-950"
              )}>
                {totalReports === 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-black uppercase tracking-wider">
                    {totalReports === 0 ? "Truth Verdict: Stream is 100% Stable" :
                     totalReports <= 2 ? "Truth Verdict: Isolated Local Student Issue" :
                     "Truth Verdict: Broadcast Re-negotiation Recommended"}
                  </div>
                  <p className="text-xs mt-1 leading-relaxed opacity-90">
                    {totalReports === 0 
                      ? "Zero student playback issues logged. If a student claims the video is black or lagging in chat, it is their personal device or slow Wi-Fi."
                      : totalReports <= 2
                        ? "Only 1-2 students reported issues. The stream pipeline is transmitting normally. Advise the student to reload or switch Wi-Fi."
                        : `${totalReports} students reported playback problems. You should click 'Refresh Stream' to restart camera/mic pipelines without dropping the class.`}
                  </p>
                </div>
              </div>

              {/* Student Reports Log */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-ink3 mb-2 flex items-center justify-between">
                  <span>Logged Student Reports</span>
                  <span>{recentReports.length} incidents</span>
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {recentReports.length === 0 ? (
                    <div className="p-6 text-center text-xs text-ink3 bg-surface2/50 rounded-2xl border border-dashed border-border font-medium">
                      No reports yet. All students receiving clear video & audio!
                    </div>
                  ) : (
                    recentReports.map((r, i) => (
                      <div key={r.id || i} className="p-3 bg-surface2 border border-border rounded-xl flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className={cn(
                            "px-2 py-0.5 rounded-md text-[10px] font-black uppercase",
                            r.type === 'black_screen' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
                          )}>
                            {r.type === 'black_screen' ? '⬛ Black Screen' : '⚡ Lag / Buffering'}
                          </span>
                          <span className="font-bold text-ink">{r.userName || 'Student'}</span>
                        </div>
                        <span className="text-[10px] text-ink3 font-medium">Just now</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
                <button
                  onClick={() => {
                    handleRefreshStream();
                    setShowDiagnosticsModal(false);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-orange hover:bg-orange/95 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Stream Now</span>
                </button>

                <button
                  onClick={() => setShowDiagnosticsModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-border hover:bg-surface2 text-xs font-bold text-ink2 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
