import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Video, MessageSquare, Send, Maximize, Minimize, HelpCircle, FileText, BarChart2, AlertTriangle, Pause, CheckCircle2 } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from '../lib/firebase';
import { doc, onSnapshot, setDoc, getDoc } from '../lib/firebase';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import LiveChat from './LiveChat';
import PollComponent from './PollComponent';
import StudentDoubtsPanel from './StudentDoubtsPanel';
import Whiteboard from './Whiteboard';

interface LiveClassPlayerProps {
  cls: any;
  onClose: () => void;
}

export default function LiveClassPlayer({ cls, onClose }: LiveClassPlayerProps) {
  const { profile, user } = useAuth();
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [activePoll, setActivePoll] = useState<any>(null);
  const [pollResults, setPollResults] = useState<any>(null);
  const [myVote, setMyVote] = useState<number | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  
  const [activePanel, setActivePanel] = useState<'chat' | 'doubts' | 'notes' | 'resources' | null>(null);
  const [resources, setResources] = useState<any[]>([]);
  const [isChatEnabled, setIsChatEnabled] = useState(true);
  const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);
  const [displayMode, setDisplayMode] = useState<'camera' | 'presentation'>('presentation');
  const [isWhiteboardActive, setIsWhiteboardActive] = useState(false);
  
  // Stream Pause & Diagnostic Report state
  const [isPaused, setIsPaused] = useState(false);
  const [pausedReason, setPausedReason] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportSentToast, setReportSentToast] = useState<string | null>(null);
  
  // Auto-hide controls
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<any>(null);

  const handleUserActivity = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    
    // Only auto-hide if no panel is open
    if (!activePanel) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 5000);
    }
  };

  useEffect(() => {
    handleUserActivity();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [activePanel]);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'liveClasses', cls.id), (docSnap) => {
      if (docSnap.exists()) {
        const data = (docSnap.data() as any);
        if (data.activePoll) {
          setActivePoll((prev: any) => {
            if (!prev || prev.pollId !== data.activePoll.pollId) {
              setMyVote(null);
              setHasVoted(false);
              return data.activePoll;
            }
            return prev;
          });
        } else {
          setActivePoll(null);
          setMyVote(null);
          setHasVoted(false);
        }
        setIsChatEnabled(data.isChatEnabled !== false);
        setPresentation(data.presentation || null);
        setDisplayMode(data.displayMode || 'presentation');
        setIsWhiteboardActive(data.isWhiteboardActive || false);
        setResources(data.resources || []);
        setIsPaused(data.isPaused || false);
        setPausedReason(data.pausedReason || null);
      }
    });
    return () => unsub();
  }, [cls.id]); // removed activePoll to prevent re-subscriptions

  useEffect(() => {
    if (!activePoll || !profile || !user) return;
    getDoc(doc(db, 'liveClasses', cls.id, 'pollVotes', user.uid)).then(docSnap => {
      if (docSnap.exists() && (docSnap.data() as any).pollId === activePoll.pollId) {
        setMyVote((docSnap.data() as any).optionIndex);
        setHasVoted(true);
      }
    });
  }, [activePoll, profile, cls.id]);

  useEffect(() => {
    if (!activePoll) {
      setPollResults(null);
      return;
    }
    const unsub = onSnapshot(collection(db, 'liveClasses', cls.id, 'pollVotes'), (snapshot) => {
      const results: Record<number, number> = {};
      activePoll.options.forEach((_: any, i: number) => results[i] = 0);
      let total = 0;
      snapshot.forEach(docSnap => {
        const vote = (docSnap.data() as any);
        if (vote.pollId === activePoll.pollId && vote.optionIndex !== undefined && results[vote.optionIndex] !== undefined) {
          results[vote.optionIndex]++;
          total++;
        }
      });
      setPollResults({ counts: results, total });
    });
    return () => unsub();
  }, [activePoll, cls.id]);

  const handleVote = async (index: number) => {
    if (!profile || !activePoll || hasVoted) return;
    setMyVote(index);
    setHasVoted(true);
    try {
      await setDoc(doc(db, 'liveClasses', cls.id, 'pollVotes', user.uid), {
        pollId: activePoll.pollId,
        optionIndex: index,
        userId: user.uid,
        userName: profile.name || 'Student',
        timestamp: serverTimestamp()
      });
    } catch(e) {
      console.error("Failed to vote", e);
      setMyVote(null);
      setHasVoted(false);
    }
  };

  const handleReportIssue = async (type: 'lag' | 'black_screen' | 'audio') => {
    try {
      if (user?.uid) {
        await addDoc(collection(db, 'liveClasses', cls.id, 'healthReports'), {
          type,
          userId: user.uid,
          userName: profile?.name || 'Student',
          reportedAt: serverTimestamp()
        });
      }
      setShowReportModal(false);
      setReportSentToast(
        type === 'lag' ? '⚡ Lag report submitted. Teacher alerted.' :
        type === 'black_screen' ? '⬛ Black screen report submitted. Teacher alerted.' :
        '🔇 Audio report submitted. Teacher alerted.'
      );
      setTimeout(() => setReportSentToast(null), 4000);
    } catch (err) {
      console.error("Failed to submit stream report", err);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => {
        console.error("Error attempting to enable fullscreen:", err);
      });
    } else {
      document.exitFullscreen();
    }
  };

  useEffect(() => {
    async function setupSimulatedStream() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.error("Failed to get local stream", err);
      }
    }
    setupSimulatedStream();
    return () => {
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [presentation, stream]);

  return (
    <div 
      ref={containerRef} 
      className="fixed inset-0 z-[100] bg-black flex flex-col overflow-hidden font-sans select-none"
      onClick={handleUserActivity}
      onMouseMove={handleUserActivity}
      onTouchStart={handleUserActivity}
    >
      {/* Video Player */}
      <div className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center bg-black">
        {displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 ? (
           <div className="relative w-full h-full flex items-center justify-center bg-zinc-900">
             {presentation.slides[presentation.currentSlideIndex].type === 'image' ? (
               <img 
                 src={presentation.slides[presentation.currentSlideIndex].url} 
                 className="max-w-full max-h-full object-contain pointer-events-none"
               />
             ) : (
               <div className="w-full h-full bg-white"></div>
             )}
             
             {/* Small PIP Video in corner for students since main stage is PPT */}
             {displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 && (
              <div className="absolute top-4 left-4 w-48 h-32 bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-white/20 z-20 pointer-events-none">
                <video 
                  ref={videoRef}
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover scale-x-[-1]"
                />
             </div>
           )}
           </div>
        ) : (
          <video 
            ref={videoRef}
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover scale-x-[-1]"
          />
        )}
      </div>

      {/* Stream Paused Intermission Overlay for Students */}
      {isPaused && (
        <div className="absolute inset-0 z-35 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-fadeIn pointer-events-auto">
          <div className="w-16 h-16 rounded-3xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mb-4 animate-pulse">
            <Pause className="w-8 h-8 fill-current" />
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">Lecture Temporarily Paused</h3>
          <p className="text-sm text-white/70 max-w-md leading-relaxed">
            {pausedReason || 'Your teacher has paused the broadcast for a short intermission. Please stay tuned; the lecture will resume shortly!'}
          </p>
          <div className="mt-6 flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-white/80 text-xs font-bold uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
            <span>Waiting for Teacher to Resume</span>
          </div>
        </div>
      )}

      {/* Whiteboard Overlay */}
      {isWhiteboardActive && (
        <div className="absolute inset-0 z-30 pointer-events-none">
          <Whiteboard classId={cls.id} isTeacher={false} onClose={() => {}} transparent={true} />
        </div>
      )}

      {/* Center Poll Overlay */}
      <AnimatePresence>
        {activePoll && (
          <PollComponent
            activePoll={activePoll}
            pollResults={pollResults}
            myVote={myVote}
            hasVoted={hasVoted}
            onVote={handleVote}
          />
        )}
      </AnimatePresence>
      {/* Side Panel for Chat/Doubts/Notes */}
      <AnimatePresence>
        {activePanel && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="absolute top-0 right-0 bottom-0 w-80 sm:w-96 bg-surface/95 backdrop-blur-xl border-l border-white/10 z-40 flex flex-col shadow-2xl pointer-events-auto"
            onClick={(e) => e.stopPropagation()} // Prevent touches from bubbling to background
          >
            <div className="flex items-center justify-between p-4 border-b border-border bg-surface2">
              <h3 className="font-bold text-ink flex items-center gap-2">
                {activePanel === 'chat' && <><MessageSquare className="w-5 h-5" /> Live Chat</>}
                {activePanel === 'doubts' && <><HelpCircle className="w-5 h-5" /> Doubts</>}
                {activePanel === 'notes' && <><FileText className="w-5 h-5" /> Notes</>}
                {activePanel === 'resources' && <><FileText className="w-5 h-5" /> Resources</>}
              </h3>
              <button onClick={() => setActivePanel(null)} className="p-2 hover:bg-surface3 rounded-xl transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {activePanel === 'chat' && (
              <div className="flex-1 flex flex-col relative h-full">
                {!isChatEnabled ? (
                  <div className="flex-1 flex items-center justify-center text-center p-6 text-ink3">
                    <div>
                      <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p className="font-bold">Chat is disabled</p>
                      <p className="text-xs mt-2">The teacher has disabled live chat for this session.</p>
                    </div>
                  </div>
                ) : (
                  <LiveChat classId={cls.id} />
                )}
              </div>
            )}
            
            {activePanel === 'doubts' && (
              <div className="flex-1 flex flex-col relative h-full">
                <StudentDoubtsPanel classId={cls.id} />
              </div>
            )}

            {activePanel === 'notes' && (
              <div className="flex-1 p-6 flex flex-col h-full bg-amber-50/50">
                <textarea 
                  className="flex-1 w-full bg-transparent resize-none outline-none text-ink placeholder:text-ink3 font-medium text-sm leading-relaxed" 
                  placeholder="Jot down personal notes during the lecture. These are private to you..."
                ></textarea>
              </div>
            )}
            
            {activePanel === 'resources' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-4">
                {resources.length === 0 ? (
                  <div className="text-center text-ink3 mt-10">No resources uploaded by the teacher yet.</div>
                ) : (
                  resources.map((r, i) => (
                    <a key={i} href={r.url} target="_blank" rel="noreferrer" className="block p-4 border border-border rounded-xl hover:border-indigo-500 bg-surface2 transition-all group">
                      <div className="font-bold text-ink group-hover:text-indigo-600 transition-colors">{r.title}</div>
                      <div className="text-xs text-ink3 mt-1 break-all">{r.url}</div>
                    </a>
                  ))
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Controls */}
      <AnimatePresence>
        {showControls && (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 w-max max-w-[95%] bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl p-2 sm:p-3 flex items-center gap-2 sm:gap-4 z-40 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-white px-2 sm:px-4 border-r border-white/20">
              <h3 className="font-bold text-xs sm:text-sm truncate max-w-[120px] sm:max-w-[200px]">{cls.topic}</h3>
            </div>
            
            <div className="flex items-center gap-1 sm:gap-2">
              <button 
                onClick={() => setActivePanel(activePanel === 'chat' ? null : 'chat')} 
                className={`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors ${activePanel === 'chat' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}`}
              >
                <MessageSquare className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Chat</span>
              </button>
              <button 
                onClick={() => setActivePanel(activePanel === 'doubts' ? null : 'doubts')} 
                className={`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors ${activePanel === 'doubts' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}`}
              >
                <HelpCircle className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Doubts</span>
              </button>
              <button 
                onClick={() => setActivePanel(activePanel === 'notes' ? null : 'notes')} 
                className={`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors ${activePanel === 'notes' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}`}
              >
                <FileText className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Notes</span>
              </button>
              <button 
                onClick={() => setActivePanel(activePanel === 'resources' ? null : 'resources')} 
                className={`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors ${activePanel === 'resources' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}`}
              >
                <FileText className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Resources</span>
              </button>

              <button 
                onClick={() => setShowReportModal(true)} 
                className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl text-amber-300 hover:bg-white/20 transition-colors cursor-pointer"
                title="Report Lag or Black Screen to Teacher"
              >
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Report Issue</span>
              </button>
              
              <div className="w-px h-6 bg-white/20 mx-1 sm:mx-2"></div>

              <button 
                onClick={toggleFullscreen} 
                className="p-2 sm:px-4 sm:py-2 rounded-xl transition-colors text-white/80 hover:bg-white/20 cursor-pointer"
                title="Toggle Fullscreen"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>

              <button 
                onClick={onClose} 
                className="p-2 sm:px-4 sm:py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white transition-colors cursor-pointer"
                title="Leave Class"
              >
                <X className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Leave</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Simulated Viewer Count (Always visible if controls are) */}
      <AnimatePresence>
        {showControls && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute top-4 left-4 z-40 bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 pointer-events-none"
          >
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span> LIVE
          </motion.div>
        )}
      </AnimatePresence>

      {/* Student Feedback Toast */}
      {reportSentToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-surface/95 border border-border text-ink px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-bold backdrop-blur-md animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{reportSentToast}</span>
        </div>
      )}

      {/* Student Report Stream Issue Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-surface border border-border w-full max-w-sm rounded-[28px] p-6 shadow-2xl text-left space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-ink">Experiencing Stream Issues?</h4>
                  <p className="text-[11px] text-ink3 font-medium">Let your teacher know in real-time</p>
                </div>
              </div>
              <button onClick={() => setShowReportModal(false)} className="p-1.5 text-ink3 hover:text-ink rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={() => handleReportIssue('lag')}
                className="w-full p-3 rounded-2xl border border-border hover:border-amber-400 hover:bg-amber-50/40 text-left flex items-center gap-3 transition-all cursor-pointer group"
              >
                <span className="text-xl">⚡</span>
                <div>
                  <div className="text-xs font-bold text-ink group-hover:text-amber-800">Video Lag / Stuttering</div>
                  <div className="text-[10px] text-ink3">Stream is freezing, buffering, or frame rate dropped</div>
                </div>
              </button>

              <button
                onClick={() => handleReportIssue('black_screen')}
                className="w-full p-3 rounded-2xl border border-border hover:border-red-400 hover:bg-red-50/40 text-left flex items-center gap-3 transition-all cursor-pointer group"
              >
                <span className="text-xl">⬛</span>
                <div>
                  <div className="text-xs font-bold text-ink group-hover:text-red-800">Black Screen / Blank Video</div>
                  <div className="text-[10px] text-ink3">Video feed is entirely black, but audio may work</div>
                </div>
              </button>

              <button
                onClick={() => handleReportIssue('audio')}
                className="w-full p-3 rounded-2xl border border-border hover:border-indigo-400 hover:bg-indigo-50/40 text-left flex items-center gap-3 transition-all cursor-pointer group"
              >
                <span className="text-xl">🔇</span>
                <div>
                  <div className="text-xs font-bold text-ink group-hover:text-indigo-800">Audio Cutout / Silent</div>
                  <div className="text-[10px] text-ink3">Cannot hear teacher's microphone</div>
                </div>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
