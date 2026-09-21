import React, { useState, useEffect } from 'react';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot } from '../lib/firebase';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { HelpCircle, Send, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function StudentDoubtsPanel({ classId }: { classId: string }) {
  const { user, profile } = useAuth();
  const [doubts, setDoubts] = useState<any[]>([]);
  const [newDoubt, setNewDoubt] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'liveClasses', classId, 'doubts'), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const loaded: any[] = [];
      snapshot.forEach(doc => {
        loaded.push({ id: doc.id, ...(doc.data() as any) });
      });
      setDoubts(loaded);
    });
    return () => unsub();
  }, [classId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoubt.trim() || !user || !profile) return;
    
    try {
      await addDoc(collection(db, 'liveClasses', classId, 'doubts'), {
        userId: user.uid,
        userName: profile.name || 'Student',
        text: newDoubt.trim(),
        timestamp: serverTimestamp(),
        status: 'pending' // pending, solved, academic, non-academic
      });
      setNewDoubt('');
    } catch(err) {
      console.error(err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      <div className="flex-1 overflow-y-auto p-4 flex flex-col-reverse gap-3">
        {doubts.map(d => (
          <div key={d.id} className={`p-3 rounded-2xl ${d.userId === user?.uid ? 'bg-indigo-50 border border-indigo-100 self-end max-w-[85%]' : 'bg-surface2 self-start max-w-[85%]'}`}>
            <div className="flex justify-between items-start mb-1 gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-ink3">{d.userId === user?.uid ? 'You' : d.userName}</span>
              {d.status === 'solved' && <span className="text-emerald-500"><CheckCircle2 className="w-4 h-4" /></span>}
            </div>
            <p className="text-sm font-medium text-ink break-words">{d.text}</p>
            {d.status === 'solved' && <div className="mt-2 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md inline-block">Teacher solved this</div>}
          </div>
        ))}
        {doubts.length === 0 && (
          <div className="text-center text-ink3 my-auto opacity-50">
            <HelpCircle className="w-10 h-10 mx-auto mb-2" />
            <p className="font-bold text-sm">Ask a doubt to get help</p>
          </div>
        )}
      </div>
      
      <form onSubmit={handleSend} className="p-3 border-t border-border bg-surface shrink-0">
        <div className="flex gap-2">
          <input 
            type="text" 
            value={newDoubt}
            onChange={(e) => setNewDoubt(e.target.value)}
            placeholder="Type your doubt..."
            className="flex-1 bg-surface2 border border-border rounded-xl px-4 text-sm font-medium outline-none focus:border-indigo-500 transition-colors"
          />
          <button 
            type="submit" 
            disabled={!newDoubt.trim()}
            className="p-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
