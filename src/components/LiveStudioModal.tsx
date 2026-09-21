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
import { X, Video, Mic, MicOff, VideoOff, Play, Disc, GripHorizontal, FileText, Maximize, Upload, ChevronLeft, ChevronRight, Plus } from 'lucide-react';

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
      }
    });
    return () => unsub();
  }, [cls.id]);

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
              <div className="flex items-center gap-3">
                <button onClick={handleClose} className="p-2 bg-surface hover:bg-red-50 hover:text-red-500 rounded-xl transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {isLive && (
            <header className="absolute top-0 left-0 w-full z-50 flex justify-between items-center px-6 h-16 bg-black/30 backdrop-blur-md pointer-events-none">
              <div className="flex items-center gap-4 pointer-events-auto">
                <span className="text-xl font-bold text-white">{cls.topic}</span>
                <div className="flex items-center gap-2 bg-red-500/20 px-3 py-1 rounded-lg border border-red-500/20">
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
                  <span className="text-red-500 text-xs font-bold uppercase tracking-wider">LIVE</span>
                </div>
              </div>
              <div className="flex items-center gap-4 pointer-events-auto">
                <button onClick={handleClose} className="p-2 hover:bg-white/10 transition-colors rounded-full text-white/70">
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
          <motion.div 
            drag 
            dragMomentum={false} 
            dragConstraints={containerRef}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/60 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10 pointer-events-auto z-50"
            style={{ touchAction: 'none' }}
          >
            <div className="cursor-move p-2 -ml-3 text-white/50 hover:text-white transition-colors" title="Drag to reposition">
              <GripHorizontal className="w-5 h-5" />
            </div>
            <button onClick={toggleMic} className={`p-3 rounded-xl transition-colors ${micEnabled ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-red-500 text-white'}`}>
              {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>
            <button onClick={toggleVideo} className={`p-3 rounded-xl transition-colors ${videoEnabled ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-red-500 text-white'}`}>
              {videoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>
            
                        
                                    <button 
                          onClick={toggleDisplayMode}
                          className="p-3 rounded-xl transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest bg-white/20 text-white/70 hover:bg-white/30 hover:text-white"
                          title="Switch View"
                        >
                          <Maximize className="w-5 h-5" />
                          <span className="hidden sm:inline">{displayMode === 'camera' ? 'Show PPT' : 'Show Camera'}</span>
                        </button>
                        <button 
                          onClick={toggleWhiteboard}
                          className={`p-3 rounded-xl transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest ${isWhiteboardActive ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'}`}
                          title="Whiteboard"
                        >
                          <Pen className="w-5 h-5" />
                          <span className="hidden sm:inline">Board</span>
                        </button>
                        <button 
                          onClick={() => setIsNotesActive(!isNotesActive)}
                          className={`p-3 rounded-xl transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest ${isNotesActive ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'}`}
                          title="Notes"
                        >
                          <FileText className="w-5 h-5" />
                          <span className="hidden sm:inline">Notes</span>
                        </button>
                        <button 
                          onClick={() => setActivePanel(activePanel === 'engagement' ? null : 'engagement')}
                          className={`p-3 rounded-xl transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest ${activePanel === 'engagement' ? 'bg-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'}`}
                          title="Engagement"
                        >
                          <HelpCircle className="w-5 h-5" />
                          <span className="hidden sm:inline">Q&A / Polls</span>
                        </button>
                        <div className="w-px h-8 bg-white/20 mx-2"></div>
                        <button
                          onClick={() => {
                            const elem = containerRef.current;
                            if (!elem) return;
                            if (!document.fullscreenElement) {
                              elem.requestFullscreen().catch(e => console.log(e));
                            } else {
                              document.exitFullscreen().catch(e => console.log(e));
                            }
                          }}
                          className="p-3 rounded-xl transition-colors hover:bg-white/30 text-white"
                          title="Fullscreen"
                        >
                          <Maximize className="w-5 h-5" />
                        </button>
                        <div className="w-px h-8 bg-white/20 mx-2"></div>
                        
                        <button
                          onClick={() => !isLive && setIsRecording(!isRecording)}
                          className={`p-3 rounded-xl transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest ${isRecording ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)]' : 'bg-white/20 text-white/70 hover:bg-white/30 hover:text-white'} ${isLive ? 'opacity-50 cursor-not-allowed' : ''}`}
                          disabled={isLive}
                          title="Record Session"
                        >
                          <Disc className={`w-5 h-5 ${isRecording && isLive ? 'animate-spin' : ''}`} />
                          <span className="hidden sm:inline">{isRecording ? 'Recording' : 'Record'}</span>
                        </button>
            
            <button 
              onClick={handleToggleLive}
              className={`px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest flex items-center gap-2 transition-all ${isLive ? 'bg-red-500 hover:bg-red-600 text-white shadow-[0_0_20px_rgba(239,68,68,0.4)]' : 'bg-emerald-500 hover:bg-emerald-600 text-white'}`}
            >
              {isLive ? (
                <>Stop Streaming</>
              ) : (
                <><Play className="w-4 h-4" /> Go Live</>
              )}
            </button>
        </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
