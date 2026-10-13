import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { MessageSquare, BarChart2, HelpCircle, X, Check, Power, AlertTriangle, Users, Trash2, CheckCircle2 } from 'lucide-react';
import { db } from '../lib/firebase';
import { doc, onSnapshot, collection, updateDoc, query, orderBy, deleteDoc, addDoc, serverTimestamp } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import LiveChat from './LiveChat';

interface LiveClassMonitorProps {
  cls: any;
  onClose: () => void;
}

export default function LiveClassMonitor({ cls, onClose }: LiveClassMonitorProps) {
  const { profile, user } = useAuth();
  const [activeTab, setActiveTab] = useState<'chat' | 'polls' | 'doubts'>('chat');
  const [classData, setClassData] = useState<any>(cls);
  const [pollResults, setPollResults] = useState<any>(null);
  const [doubts, setDoubts] = useState<any[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'liveClasses', cls.id), (docSnap) => {
      if (docSnap.exists()) {
        setClassData({ id: docSnap.id, ...docSnap.data() });
      }
    });
    return () => unsub();
  }, [cls.id]);

  useEffect(() => {
    const q = query(collection(db, 'liveClasses', cls.id, 'doubts'), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach(docSnap => list.push({ id: docSnap.id, ...(docSnap.data() as any) }));
      setDoubts(list);
    });
    return () => unsub();
  }, [cls.id]);

  const handleMarkSolved = async (doubtId: string, currentStatus: string) => {
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id, 'doubts', doubtId), {
        status: currentStatus === 'solved' ? 'pending' : 'solved'
      });
    } catch(e) {
      console.error("Failed to update doubt status", e);
    }
  };

  const handleDeleteDoubt = async (doubtId: string) => {
    try {
      await deleteDoc(doc(db, 'liveClasses', cls.id, 'doubts', doubtId));
    } catch(e) {
      console.error("Failed to delete doubt", e);
    }
  };

  const activePoll = classData?.activePoll;
  const isChatEnabled = classData?.isChatEnabled !== false; // Default true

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

  const handleStartPoll = async (type: 'abcd' | 'tf' | 'abc') => {
    let options = [];
    if (type === 'abcd') options = ['A', 'B', 'C', 'D'];
    if (type === 'tf') options = ['True', 'False'];
    if (type === 'abc') options = ['A', 'B', 'C'];
    
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        activePoll: {
          pollId: Date.now().toString(),
          type: type,
          question: type === 'tf' ? 'True or False?' : 'Choose the correct option',
          options: options,
          startedAt: Date.now()
        }
      });
    } catch (e) {
      console.error("Failed to start poll", e);
    }
  };

  const handleEndPoll = async () => {
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        activePoll: null
      });
    } catch (e) {
      console.error("Failed to end poll", e);
    }
  };

  const toggleChat = async () => {
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        isChatEnabled: !isChatEnabled
      });
    } catch (e) {
      console.error("Failed to toggle chat", e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-surface flex flex-col md:flex-row">
      {/* Sidebar Navigation */}
      <div className="w-full md:w-20 lg:w-64 bg-surface2 border-b md:border-b-0 md:border-r border-border flex flex-row md:flex-col items-center md:items-stretch p-2 md:p-4 gap-2">
        <div className="hidden lg:block text-ink font-black text-xl mb-6 truncate">{cls.topic}</div>
        
        <button 
          onClick={() => setActiveTab('chat')}
          className={`flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl font-bold transition-all ${activeTab === 'chat' ? 'bg-indigo-600 text-white' : 'text-ink3 hover:bg-white/50'}`}
        >
          <MessageSquare className="w-5 h-5" />
          <span className="hidden lg:block">Live Chat</span>
        </button>
        <button 
          onClick={() => setActiveTab('polls')}
          className={`flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl font-bold transition-all ${activeTab === 'polls' ? 'bg-indigo-600 text-white' : 'text-ink3 hover:bg-white/50'}`}
        >
          <BarChart2 className="w-5 h-5" />
          <span className="hidden lg:block">Polls</span>
          {activePoll && <span className="absolute top-2 right-2 md:static md:ml-auto w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>}
        </button>
        <button 
          onClick={() => setActiveTab('doubts')}
          className={`flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl font-bold transition-all ${activeTab === 'doubts' ? 'bg-indigo-600 text-white' : 'text-ink3 hover:bg-white/50'}`}
        >
          <HelpCircle className="w-5 h-5" />
          <span className="hidden lg:block">Doubts</span>
        </button>

        <div className="flex-1"></div>
        <button 
          onClick={onClose}
          className="flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl font-bold text-red-500 hover:bg-red-50 transition-all mt-auto"
        >
          <X className="w-5 h-5" />
          <span className="hidden lg:block">Close Monitor</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden bg-surface relative">
        {activeTab === 'chat' && (
          <div className="h-full flex flex-col">
            <div className="p-4 border-b border-border flex justify-between items-center bg-surface2">
              <h2 className="font-black text-lg text-ink flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-indigo-500" />
                Live Chat
              </h2>
              <button 
                onClick={toggleChat}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors ${isChatEnabled ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-red-100 text-red-700 hover:bg-red-200'}`}
              >
                <Power className="w-4 h-4" />
                {isChatEnabled ? 'Chat is ON' : 'Chat is OFF'}
              </button>
            </div>
            <div className="flex-1 relative">
              <LiveChat classId={cls.id} isTeacher={true} />
              {!isChatEnabled && (
                <div className="absolute inset-x-0 bottom-0 p-4 bg-red-50 border-t border-red-100 text-red-600 text-center font-bold text-sm z-10 flex items-center justify-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Chat is currently disabled for students
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'polls' && (
          <div className="h-full flex flex-col p-6 max-w-3xl mx-auto w-full">
            <h2 className="font-black text-2xl text-ink mb-6 flex items-center gap-3">
              <BarChart2 className="w-6 h-6 text-indigo-500" />
              Polls Manager
            </h2>
            
            {activePoll ? (
              <div className="bg-white border border-border p-6 rounded-3xl shadow-sm">
                <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-3">
                    <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
                    <h3 className="font-bold text-lg text-ink">Active Poll ({activePoll.type === 'abcd' ? '4 Options' : activePoll.type === 'tf' ? 'True/False' : '3 Options'})</h3>
                  </div>
                  <button onClick={handleEndPoll} className="px-6 py-2 bg-red-100 text-red-600 font-bold rounded-xl hover:bg-red-200 transition-colors">
                    End Poll
                  </button>
                </div>

                <div className="space-y-4">
                  {activePoll.options.map((opt: string, i: number) => {
                    const count = pollResults?.counts[i] || 0;
                    const percent = pollResults?.total ? Math.round((count / pollResults.total) * 100) : 0;
                    return (
                      <div key={i} className="relative bg-surface2 rounded-2xl overflow-hidden border border-border p-4">
                        <div className="absolute inset-y-0 left-0 bg-indigo-100 transition-all duration-1000" style={{ width: `${percent}%` }} />
                        <div className="relative flex justify-between text-ink font-bold z-10">
                          <span className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-white border border-border flex items-center justify-center text-indigo-600">{opt}</span>
                          </span>
                          <span className="text-indigo-700 flex items-center gap-2">
                            {percent}% <span className="text-ink3 font-medium">({count} votes)</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-6 pt-6 border-t border-border flex justify-between items-center text-sm font-bold text-ink3 uppercase tracking-widest">
                  <span>Total Votes: {pollResults?.total || 0}</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button onClick={() => handleStartPoll('abcd')} className="bg-white hover:border-indigo-500 transition-all border border-border p-6 rounded-3xl text-left flex flex-col gap-4 group">
                  <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <span className="font-black text-xl">4</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-ink text-lg">A, B, C, D</h3>
                    <p className="text-ink3 text-sm mt-1">Standard 4-option multiple choice poll.</p>
                  </div>
                </button>
                
                <button onClick={() => handleStartPoll('abc')} className="bg-white hover:border-indigo-500 transition-all border border-border p-6 rounded-3xl text-left flex flex-col gap-4 group">
                  <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <span className="font-black text-xl">3</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-ink text-lg">A, B, C</h3>
                    <p className="text-ink3 text-sm mt-1">3-option multiple choice poll.</p>
                  </div>
                </button>

                <button onClick={() => handleStartPoll('tf')} className="bg-white hover:border-indigo-500 transition-all border border-border p-6 rounded-3xl text-left flex flex-col gap-4 group sm:col-span-2">
                  <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <span className="font-black text-xl">T/F</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-ink text-lg">True / False</h3>
                    <p className="text-ink3 text-sm mt-1">Quick true or false question.</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'doubts' && (
          <div className="h-full flex flex-col p-6 max-w-4xl mx-auto w-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-black text-2xl text-ink flex items-center gap-3">
                <HelpCircle className="w-6 h-6 text-indigo-500" />
                Student Doubts ({doubts.length})
              </h2>
            </div>
            
            {doubts.length === 0 ? (
              <div className="flex-1 bg-white border border-border rounded-3xl flex items-center justify-center">
                <div className="text-center">
                  <HelpCircle className="w-16 h-16 text-border mx-auto mb-4" />
                  <h3 className="font-bold text-ink text-lg">No active doubts</h3>
                  <p className="text-ink3">Student doubts raised in this session will appear here in real time.</p>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                {doubts.map(d => (
                  <div key={d.id} className={`p-4 rounded-2xl border transition-all flex items-start justify-between gap-4 ${d.status === 'solved' ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-border shadow-xs'}`}>
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-ink">{d.userName || 'Student'}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${d.status === 'solved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {d.status === 'solved' ? 'Solved ✓' : 'Pending'}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-ink break-words">{d.text}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleMarkSolved(d.id, d.status)}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 ${d.status === 'solved' ? 'bg-emerald-600 text-white' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{d.status === 'solved' ? 'Solved' : 'Mark Solved'}</span>
                      </button>
                      <button
                        onClick={() => handleDeleteDoubt(d.id)}
                        className="p-1.5 text-ink3 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                        title="Delete Doubt"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
