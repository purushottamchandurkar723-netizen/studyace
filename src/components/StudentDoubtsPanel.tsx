import React, { useState, useEffect } from 'react';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, doc, updateDoc, deleteDoc } from '../lib/firebase';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { HelpCircle, Send, CheckCircle2, Trash2, Edit2, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function StudentDoubtsPanel({ classId }: { classId: string }) {
  const { user, profile } = useAuth();
  const [doubts, setDoubts] = useState<any[]>([]);
  const [newDoubt, setNewDoubt] = useState('');
  const [editingDoubtId, setEditingDoubtId] = useState<string | null>(null);
  const [editingDoubtText, setEditingDoubtText] = useState('');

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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoubt.trim() || !user || !profile) return;
    
    try {
      await addDoc(collection(db, 'liveClasses', classId, 'doubts'), {
        userId: user.uid,
        userName: profile.name || 'Student',
        text: newDoubt.trim(),
        timestamp: serverTimestamp(),
        status: 'pending' // pending, solved
      });
      setNewDoubt('');
    } catch(err) {
      console.error(err);
    }
  };

  const handleStartEdit = (d: any) => {
    setEditingDoubtId(d.id);
    setEditingDoubtText(d.text);
  };

  const handleSaveEdit = async (doubtId: string) => {
    if (!editingDoubtText.trim()) return;
    try {
      await updateDoc(doc(db, 'liveClasses', classId, 'doubts', doubtId), {
        text: editingDoubtText.trim()
      });
      setEditingDoubtId(null);
      setEditingDoubtText('');
    } catch(err) {
      console.error("Failed to edit doubt:", err);
    }
  };

  const handleDeleteDoubt = async (doubtId: string) => {
    try {
      await deleteDoc(doc(db, 'liveClasses', classId, 'doubts', doubtId));
    } catch(err) {
      console.error("Failed to delete doubt:", err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      <div className="flex-1 overflow-y-auto p-4 flex flex-col-reverse gap-3">
        {doubts.map(d => {
          const isOwn = d.userId === user?.uid;
          const isEditing = editingDoubtId === d.id;

          return (
            <div 
              key={d.id} 
              className={`p-3 rounded-2xl group transition-all ${isOwn ? 'bg-indigo-50 border border-indigo-100 self-end max-w-[85%]' : 'bg-surface2 self-start max-w-[85%]'}`}
            >
              <div className="flex justify-between items-start mb-1 gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-ink3">
                  {isOwn ? 'You' : d.userName}
                </span>
                <div className="flex items-center gap-1.5">
                  {d.status === 'solved' && <span className="text-emerald-500"><CheckCircle2 className="w-4 h-4" /></span>}
                  {isOwn && !isEditing && (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                      <button 
                        onClick={() => handleStartEdit(d)}
                        className="p-1 hover:bg-indigo-100 text-ink3 hover:text-indigo-600 rounded cursor-pointer transition-colors"
                        title="Edit Doubt"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button 
                        onClick={() => handleDeleteDoubt(d.id)}
                        className="p-1 hover:bg-red-100 text-ink3 hover:text-red-500 rounded cursor-pointer transition-colors"
                        title="Delete Doubt"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-2 mt-1">
                  <input
                    type="text"
                    value={editingDoubtText}
                    onChange={(e) => setEditingDoubtText(e.target.value)}
                    className="w-full p-2 bg-white border border-indigo-300 rounded-lg text-xs text-ink outline-none"
                    autoFocus
                  />
                  <div className="flex gap-1 justify-end">
                    <button
                      onClick={() => setEditingDoubtId(null)}
                      className="p-1 text-ink3 hover:text-ink hover:bg-surface2 rounded cursor-pointer"
                      title="Cancel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleSaveEdit(d.id)}
                      className="p-1 text-white bg-indigo-600 hover:bg-indigo-700 rounded cursor-pointer"
                      title="Save"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm font-medium text-ink break-words">{d.text}</p>
              )}

              {d.status === 'solved' && <div className="mt-2 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md inline-block">Teacher solved this</div>}
            </div>
          );
        })}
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
            className="p-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
