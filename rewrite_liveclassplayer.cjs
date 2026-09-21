const fs = require('fs');

const content = `import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Video, MessageSquare, Send, Maximize, Minimize, HelpCircle, FileText, BarChart2 } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from '../lib/firebase';
import { doc, onSnapshot, setDoc, getDoc } from '../lib/firebase';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import LiveChat from './LiveChat';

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
  
  const [activePanel, setActivePanel] = useState<'chat' | 'doubts' | 'notes' | null>(null);
  const [isChatEnabled, setIsChatEnabled] = useState(true);
  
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
          if (!activePoll || activePoll.pollId !== data.activePoll.pollId) {
            setActivePoll(data.activePoll);
            setMyVote(null);
            setHasVoted(false);
          }
        } else {
          setActivePoll(null);
          setMyVote(null);
          setHasVoted(false);
        }
        setIsChatEnabled(data.isChatEnabled !== false);
      }
    });
    return () => unsub();
  }, [cls.id, activePoll]);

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
        timestamp: serverTimestamp()
      });
    } catch(e) {
      console.error("Failed to vote", e);
      setMyVote(null);
      setHasVoted(false);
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
        <video 
          ref={videoRef}
          autoPlay 
          playsInline 
          muted 
          className="w-full h-full object-cover scale-x-[-1]"
        />
      </div>

      {/* Top Poll Overlay */}
      <AnimatePresence>
        {activePoll && (
          <motion.div 
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            className="absolute top-4 left-1/2 -translate-x-1/2 w-[500px] max-w-[95%] bg-white/95 backdrop-blur-xl rounded-3xl p-5 shadow-2xl z-50 pointer-events-auto border border-border"
          >
            <div className="flex items-center gap-2 mb-4">
              <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse"></span>
              <h4 className="font-bold text-ink">Active Poll</h4>
            </div>
            <div className="space-y-3">
              {activePoll.options.map((opt: string, i: number) => {
                const count = pollResults?.counts[i] || 0;
                const percent = pollResults?.total ? Math.round((count / pollResults.total) * 100) : 0;
                const isSelected = myVote === i;
                return (
                  <button
                    key={i}
                    disabled={hasVoted}
                    onClick={(e) => { e.stopPropagation(); handleVote(i); }}
                    className={\`w-full relative overflow-hidden rounded-2xl border transition-all text-left p-3 \${isSelected ? 'border-indigo-500 bg-indigo-50/50' : hasVoted ? 'border-border bg-surface2 opacity-70' : 'border-border bg-white hover:border-indigo-300'}\`}
                  >
                    {hasVoted && (
                      <div className="absolute inset-y-0 left-0 bg-indigo-100 transition-all duration-1000" style={{ width: \`\${percent}%\` }} />
                    )}
                    <div className="relative z-10 flex justify-between items-center text-ink font-bold">
                      <span>{opt}</span>
                      {hasVoted && <span className="text-indigo-700">{percent}%</span>}
                    </div>
                  </button>
                );
              })}
            </div>
            {hasVoted && (
              <div className="mt-4 text-xs text-ink3 text-center font-bold">
                Total Votes: {pollResults?.total || 0}
              </div>
            )}
          </motion.div>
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
              <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
                <HelpCircle className="w-12 h-12 mx-auto mb-4 text-ink3 opacity-50" />
                <h3 className="font-black text-ink text-lg mb-2">Doubts</h3>
                <p className="text-ink3 text-sm">Ask questions and clear your doubts here.</p>
                <button className="mt-6 px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl w-full hover:bg-indigo-700 transition-colors">Ask a Doubt</button>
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
                className={\`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors \${activePanel === 'chat' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}\`}
              >
                <MessageSquare className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Chat</span>
              </button>
              <button 
                onClick={() => setActivePanel(activePanel === 'doubts' ? null : 'doubts')} 
                className={\`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors \${activePanel === 'doubts' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}\`}
              >
                <HelpCircle className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Doubts</span>
              </button>
              <button 
                onClick={() => setActivePanel(activePanel === 'notes' ? null : 'notes')} 
                className={\`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors \${activePanel === 'notes' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}\`}
              >
                <FileText className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Notes</span>
              </button>
              
              <div className="w-px h-6 bg-white/20 mx-1 sm:mx-2"></div>

              <button 
                onClick={toggleFullscreen} 
                className="p-2 sm:px-4 sm:py-2 rounded-xl transition-colors text-white/80 hover:bg-white/20"
                title="Toggle Fullscreen"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>

              <button 
                onClick={onClose} 
                className="p-2 sm:px-4 sm:py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white transition-colors"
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
    </div>
  );
}
`;

fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
