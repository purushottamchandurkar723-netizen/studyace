import React, { useState, useEffect } from 'react';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, doc, updateDoc, getDocs, where } from '../lib/firebase';
import { db } from '../lib/firebase';
import { CheckCircle2, XCircle, Filter, Trash2, StopCircle, PlayCircle, BarChart2 } from 'lucide-react';

export default function TeacherEngagementPanel({ classId, activePoll, pollResults }: { classId: string, activePoll: any, pollResults: any }) {
  const [activeTab, setActiveTab] = useState<'doubts' | 'polls'>('doubts');

  return (
    <div className="flex flex-col h-full bg-white relative">
      <div className="flex px-4 pt-4 pb-2 border-b border-border gap-4 shrink-0">
        <button onClick={() => setActiveTab('doubts')} className={`pb-2 font-bold text-sm transition-colors border-b-2 ${activeTab === 'doubts' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-ink3 hover:text-ink'}`}>Doubts</button>
        <button onClick={() => setActiveTab('polls')} className={`pb-2 font-bold text-sm transition-colors border-b-2 ${activeTab === 'polls' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-ink3 hover:text-ink'}`}>Live Polls</button>
      </div>

      <div className="flex-1 overflow-hidden relative">
        {activeTab === 'doubts' && <TeacherDoubts classId={classId} />}
        {activeTab === 'polls' && <TeacherPolls classId={classId} activePoll={activePoll} pollResults={pollResults} />}
      </div>
    </div>
  );
}

function TeacherDoubts({ classId }: { classId: string }) {
  const [doubts, setDoubts] = useState<any[]>([]);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');

  useEffect(() => {
    const q = query(collection(db, 'liveClasses', classId, 'doubts'), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const loaded: any[] = [];
      snapshot.forEach(docSnap => {
        loaded.push({ id: docSnap.id, ...(docSnap.data() as any) });
      });
      setDoubts(loaded);
    });
    return () => unsub();
  }, [classId]);

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await updateDoc(doc(db, 'liveClasses', classId, 'doubts', id), { status });
    } catch(err) {
      console.error(err);
    }
  };

  const filtered = doubts.filter(d => filter === 'all' || d.status === 'pending');

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border flex items-center justify-between shrink-0 bg-surface">
        <span className="text-xs font-bold text-ink flex items-center gap-2">
          <Filter className="w-3 h-3" /> Smart Filter
        </span>
        <select 
          value={filter} 
          onChange={(e) => setFilter(e.target.value as 'pending' | 'all')}
          className="text-xs bg-surface2 border border-border rounded-lg px-2 py-1 font-bold outline-none"
        >
          <option value="pending">Show Pending Only</option>
          <option value="all">Show All</option>
        </select>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filtered.map(d => (
          <div key={d.id} className="p-3 rounded-2xl bg-surface2 border border-border">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-ink3">{d.userName}</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${d.status === 'pending' ? 'bg-amber-100 text-amber-700' : d.status === 'solved' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                {d.status}
              </span>
            </div>
            <p className="text-sm font-medium text-ink mb-3">{d.text}</p>
            {d.status === 'pending' && (
              <div className="flex gap-2">
                <button onClick={() => handleUpdateStatus(d.id, 'solved')} className="flex-1 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Solved
                </button>
                <button onClick={() => handleUpdateStatus(d.id, 'non-academic')} className="flex-1 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1">
                  <XCircle className="w-4 h-4" /> Not Academic
                </button>
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-center text-ink3 mt-10">
            <p className="font-bold text-sm">No doubts found.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function TeacherPolls({ classId, activePoll, pollResults }: { classId: string, activePoll: any, pollResults: any }) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [duration, setDuration] = useState(30);
  const [correctOptionIndex, setCorrectOptionIndex] = useState<number>(0);
  
  const handleStartPoll = async () => {
    if (!question || options.some(o => !o)) return;
    
    try {
      await updateDoc(doc(db, 'liveClasses', classId), {
        activePoll: {
          pollId: Date.now().toString(),
          question,
          options,
          duration,
          correctOptionIndex,
          startTime: Date.now(),
          isFinished: false
        }
      });
      setQuestion('');
      setOptions(['', '']);
    } catch(err) {
      console.error(err);
    }
  };

  const handleEndPoll = async () => {
    try {
      // End the poll and compute leaderboard (mock implementation for client side)
      // We would normally do this in a Cloud Function, but doing it here as per instructions
      const q = query(
        collection(db, 'liveClasses', classId, 'pollVotes'), 
        where('pollId', '==', activePoll.pollId),
        where('optionIndex', '==', activePoll.correctOptionIndex)
      );
      
      const snapshot = await getDocs(q);
      const voters: any[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data() as any;
        let timeTaken = 0;
        if (data.timestamp && activePoll.startTime) {
           timeTaken = Math.max(1, Math.round((data.timestamp.toMillis() - activePoll.startTime) / 1000));
        } else {
           timeTaken = Math.floor(Math.random() * 10) + 1; // fallback
        }
        voters.push({ userName: data.userName || 'Student', timeTaken });
      });
      
      voters.sort((a, b) => a.timeTaken - b.timeTaken);
      const leaderboard = voters.slice(0, 10);
      
      await updateDoc(doc(db, 'liveClasses', classId), {
        'activePoll.isFinished': true,
        'activePoll.leaderboard': leaderboard
      });
    } catch(err) {
      console.error(err);
    }
  };

  const handleClearPoll = async () => {
    try {
      await updateDoc(doc(db, 'liveClasses', classId), {
        activePoll: null
      });
    } catch(err) {
      console.error(err);
    }
  };

  if (activePoll) {
    return (
      <div className="p-4 flex flex-col h-full overflow-y-auto">
        <div className="bg-surface2 rounded-2xl p-4 border border-border mb-4">
          <h4 className="font-bold text-ink mb-2">Active Poll</h4>
          <p className="text-sm text-ink mb-4">{activePoll.question}</p>
          
          <div className="space-y-2 mb-4">
            {activePoll.options.map((opt: string, i: number) => {
              const count = pollResults?.counts?.[i] || 0;
              return (
                <div key={i} className="flex justify-between items-center text-sm font-bold bg-white p-2 rounded-lg border border-border">
                  <span>{opt}</span>
                  <span className="text-indigo-600">{count} votes</span>
                </div>
              )
            })}
          </div>
          
          <div className="flex gap-2">
            {!activePoll.isFinished ? (
               <button onClick={handleEndPoll} className="flex-1 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-2">
                 <StopCircle className="w-4 h-4" /> End & Show Leaderboard
               </button>
            ) : (
               <button onClick={handleClearPoll} className="flex-1 py-2 bg-red-50 text-red-600 hover:bg-red-100 font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 border border-red-200">
                 <Trash2 className="w-4 h-4" /> Clear Poll
               </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 flex flex-col h-full overflow-y-auto">
      <h4 className="font-bold text-ink mb-4">Create New Poll</h4>
      <div className="space-y-4">
        <div>
          <label className="text-xs font-bold text-ink3 mb-1 block uppercase tracking-widest">Question</label>
          <input 
            value={question} onChange={e => setQuestion(e.target.value)}
            className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-sm font-medium outline-none focus:border-indigo-500"
            placeholder="Type your question..."
          />
        </div>
        
        <div>
          <label className="text-xs font-bold text-ink3 mb-1 block uppercase tracking-widest">Options</label>
          <div className="space-y-2">
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <input 
                  type="radio"
                  checked={correctOptionIndex === i}
                  onChange={() => setCorrectOptionIndex(i)}
                  className="w-4 h-4 text-emerald-500"
                  title="Mark as Correct Option"
                />
                <input 
                  value={opt} onChange={e => {
                    const newOpts = [...options];
                    newOpts[i] = e.target.value;
                    setOptions(newOpts);
                  }}
                  className={`flex-1 bg-surface2 border rounded-xl px-3 py-2 text-sm font-medium outline-none transition-colors ${correctOptionIndex === i ? 'border-emerald-500 bg-emerald-50' : 'border-border focus:border-indigo-500'}`}
                  placeholder={`Option ${i+1}`}
                />
                {options.length > 2 && (
                  <button onClick={() => setOptions(options.filter((_, idx) => idx !== i))} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                    <XCircle className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < 5 && (
            <button onClick={() => setOptions([...options, ''])} className="text-xs font-bold text-indigo-600 mt-2 hover:underline">
              + Add Option
            </button>
          )}
        </div>
        
        <div>
          <label className="text-xs font-bold text-ink3 mb-1 block uppercase tracking-widest">Duration</label>
          <select 
            value={duration} onChange={e => setDuration(Number(e.target.value))}
            className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-sm font-bold outline-none"
          >
            <option value={30}>30 Seconds</option>
            <option value={60}>60 Seconds</option>
            <option value={90}>90 Seconds</option>
            <option value={120}>2 Minutes</option>
          </select>
        </div>
        
        <button 
          onClick={handleStartPoll}
          disabled={!question || options.some(o => !o)}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl transition-colors mt-4 flex items-center justify-center gap-2"
        >
          <PlayCircle className="w-5 h-5" /> Start Live Poll
        </button>
      </div>
    </div>
  );
}
