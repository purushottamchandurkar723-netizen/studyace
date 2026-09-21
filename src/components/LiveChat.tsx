import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp } from '../lib/firebase';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { MessageSquare, Send, X } from 'lucide-react';

interface LiveChatProps {
  classId: string;
  onClose?: () => void;
  isTeacher?: boolean;
}

export default function LiveChat({ classId, onClose, isTeacher }: LiveChatProps) {
  const { profile, user } = useAuth();
  const [chatMsg, setChatMsg] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query(collection(db, 'liveClasses', classId, 'messages'), orderBy('timestamp', 'asc'));
    const unsub = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any })));
      setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      }, 100);
    });
    return () => unsub();
  }, [classId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMsg.trim() || !profile) return;
    
    try {
      await addDoc(collection(db, 'liveClasses', classId, 'messages'), {
        text: chatMsg.trim(),
        userId: user.uid,
        userName: profile.name || (isTeacher ? 'Teacher' : 'Student'),
        timestamp: serverTimestamp()
      });
      setChatMsg('');
    } catch(e) {
      console.error("Failed to send message", e);
    }
  };

  return (
    <div className="w-full md:w-80 bg-surface flex flex-col border-l border-border h-[40vh] md:h-auto">
      <div className="p-4 border-b border-border bg-surface2 flex items-center justify-between shrink-0">
        <h3 className="font-bold text-ink flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-indigo-500" /> Live Chat
        </h3>
        {onClose && (
          <button onClick={onClose} className="hidden md:flex p-2 bg-surface hover:bg-red-50 hover:text-red-500 rounded-xl transition-colors">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
      
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="text-center opacity-50 text-xs italic">Welcome to the live chat!</div>
        )}
        {messages.map((m) => (
          <div key={m.id} className="text-sm">
            <span className={`font-bold ${m.userId === user?.uid ? 'text-orange' : 'text-indigo-600'} mr-2`}>
              {m.userId === user?.uid ? 'You' : m.userName}:
            </span>
            <span className="text-ink">{m.text}</span>
          </div>
        ))}
      </div>
      <form onSubmit={handleSend} className="p-3 border-t border-border bg-surface shrink-0">
        <div className="flex gap-2">
          <input 
            type="text" 
            value={chatMsg}
            onChange={(e) => setChatMsg(e.target.value)}
            placeholder="Ask a question..."
            className="flex-1 bg-surface2 border border-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
          <button type="submit" disabled={!chatMsg.trim()} className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors shrink-0">
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
