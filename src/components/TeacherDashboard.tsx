import LiveStudioModal from './LiveStudioModal';
import LiveClassMonitor from './LiveClassMonitor';
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Video, MessageCircle, BarChart2, Calendar, Plus, Trash, Check, X, ShieldAlert } from 'lucide-react';
import { Screen } from '../App';
import { useAuth } from '../context/AuthContext';
import { saveItem, loadItem } from '../lib/utils';
import { collection, onSnapshot, setDoc, doc, deleteDoc, updateDoc } from '../lib/firebase';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

export interface TeacherDashboardProps {
  navigateTo: (screen: Screen) => void;
  showToast: (msg: string) => void;
}

export default function TeacherDashboard({ navigateTo, showToast }: TeacherDashboardProps) {
  const { profile, user } = useAuth();
  
  const [activeStudioClass, setActiveStudioClass] = useState<any>(null);
  const [activeMonitorClass, setActiveMonitorClass] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'schedule' | 'doubts' | 'metrics'>('schedule');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'liveClasses'), (snapshot) => {
      const classes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
      setLiveClasses(classes);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'liveClasses');
    });
    return () => unsub();
  }, []);

  
  // Lecture Schedules
  const [liveClasses, setLiveClasses] = useState<any[]>([]);
  const [newSubj, setNewSubj] = useState('Mathematics');
  const [newTopic, setNewTopic] = useState('');
  const [newTime, setNewTime] = useState('');

  // Doubts
  const [doubts, setDoubts] = useState<any[]>([]);
  const [replyText, setReplyText] = useState('');
  const [replyingTo, setReplyingTo] = useState<number | null>(null);

  useEffect(() => {
    // Load Doubts
    const savedDoubts = loadItem('vidyaguru_doubts', []);
    if (savedDoubts && savedDoubts.length > 0) {
      setDoubts(savedDoubts);
    } else {
      const initialDoubts = [
        { id: 1, student: 'Rahul M.', question: 'I did not understand the roots of negative D in quadratic equations.', status: 'pending', reply: '' },
        { id: 2, student: 'Ananya S.', question: 'Can you explain the IUPAC naming again?', status: 'resolved', reply: 'Please re-watch the lecture from 45:00, I explained it in detail there.' }
      ];
      setDoubts(initialDoubts);
      saveItem('vidyaguru_doubts', initialDoubts);
    }
  }, []);

  if (!profile || (profile.role !== 'teacher' && profile.role !== 'owner')) {
    return (
      <div className="flex flex-col justify-center items-center h-full bg-surface text-ink space-y-4">
         <ShieldAlert className="w-12 h-12 text-red-500" />
         <h2 className="text-2xl font-bold font-display">Access Denied</h2>
         <p className="text-ink2">Only authorized teachers can access this dashboard.</p>
         <button onClick={() => navigateTo('home')} className="px-6 py-2 bg-indigo-600 text-white rounded-xl">Return to Home</button>
      </div>
    );
  }

  const handleAddClass = async () => {
    if (!newTopic || !newTime || !profile || !user) return;
    try {
      const docRef = doc(collection(db, 'liveClasses'));
      await setDoc(docRef, {
        subject: newSubj,
        topic: newTopic,
        time: newTime,
        duration: '60m',
        teacherId: user.uid,
        isStreaming: false
      });
      setNewTopic('');
      setNewTime('');
      showToast('Lecture scheduled successfully!');
    } catch (e) {
      console.error(e);
      showToast('Failed to schedule lecture.');
    }
  };

  const handleRemoveClass = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'liveClasses', id));
      showToast('Lecture removed.');
    } catch(e) {
      console.error(e);
    }
  };

  const [resourceModalClassId, setResourceModalClassId] = useState<string | null>(null);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');

  const handleSaveResource = async () => {
    if (!resourceModalClassId) return;
    if (!resourceTitle.trim() || !resourceUrl.trim()) {
      showToast('⚠️ Please enter both a title and URL.');
      return;
    }
    const targetClass = liveClasses.find(c => c.id === resourceModalClassId);
    const currentResources = targetClass?.resources || [];
    try {
      const updated = [...currentResources, { id: Date.now().toString(), title: resourceTitle.trim(), url: resourceUrl.trim() }];
      await updateDoc(doc(db, 'liveClasses', resourceModalClassId), { resources: updated });
      showToast('Resource added successfully!');
      setResourceModalClassId(null);
      setResourceTitle('');
      setResourceUrl('');
    } catch(e) {
      console.error(e);
      showToast('Failed to add resource.');
    }
  };

  const handleRemoveResource = async (classId: string, resId: string) => {
    const targetClass = liveClasses.find(c => c.id === classId);
    const currentResources = targetClass?.resources || [];
    try {
      const updated = currentResources.filter((r: any) => r.id !== resId);
      await updateDoc(doc(db, 'liveClasses', classId), { resources: updated });
      showToast('🗑️ Resource removed.');
    } catch(e) {
      console.error(e);
      showToast('Failed to remove resource.');
    }
  };

  const handleToggleStreaming = async (id: string, forceState: boolean) => {
    try {
      await updateDoc(doc(db, 'liveClasses', id), { isStreaming: forceState });
      showToast(forceState ? 'Live stream started!' : 'Live stream ended.');
    } catch(e) {
      console.error(e);
      showToast('Failed to toggle stream state');
    }
  };

  const handleReplyDoubt = (id: number) => {
    if (!replyText) return;
    const updated = doubts.map(d => {
      if (d.id === id) {
        return { ...d, status: 'resolved', reply: replyText };
      }
      return d;
    });
    setDoubts(updated);
    saveItem('vidyaguru_doubts', updated);
    setReplyingTo(null);
    setReplyText('');
    showToast('Reply sent to student.');
  };

  const metricsData = [
    { day: 'Mon', attendance: 85, watchTime: 120 },
    { day: 'Tue', attendance: 92, watchTime: 140 },
    { day: 'Wed', attendance: 78, watchTime: 110 },
    { day: 'Thu', attendance: 88, watchTime: 135 },
    { day: 'Fri', attendance: 95, watchTime: 160 },
  ];

  return (
    <div className="h-full flex flex-col bg-surface text-ink overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-6 border-b border-border flex items-center justify-between shrink-0 bg-surface">
        <div className="flex items-center gap-3">
          <button onClick={() => navigateTo('home')} className="p-2 -ml-2 rounded-xl hover:bg-surface2 text-ink2 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-black text-ink">Teacher Dashboard</h1>
            <p className="text-xs text-ink3 font-medium uppercase tracking-wider">Manage your classes & students</p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl border border-indigo-100">
          <Video className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-wide">Live Studio</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex px-4 sm:px-6 border-b border-border bg-surface shrink-0 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('schedule')}
          className={`pb-3 pt-4 px-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 whitespace-nowrap \${
            activeTab === 'schedule' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-ink3 hover:text-ink'
          }`}
        >
          <Calendar className="w-4 h-4" /> Lecture Schedule
        </button>
        <button
          onClick={() => setActiveTab('doubts')}
          className={`pb-3 pt-4 px-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 whitespace-nowrap \${
            activeTab === 'doubts' ? 'border-orange text-orange' : 'border-transparent text-ink3 hover:text-ink'
          }`}
        >
          <MessageCircle className="w-4 h-4" /> Student Doubts
        </button>
        <button
          onClick={() => setActiveTab('metrics')}
          className={`pb-3 pt-4 px-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 whitespace-nowrap \${
            activeTab === 'metrics' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-ink3 hover:text-ink'
          }`}
        >
          <BarChart2 className="w-4 h-4" /> Engagement Metrics
        </button>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        
        {/* SCHEDULE TAB */}
        {activeTab === 'schedule' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="bg-surface2 border border-border p-5 rounded-3xl">
              <h2 className="text-lg font-bold text-ink mb-4">Plan New Lecture</h2>
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <select value={newSubj} onChange={e => setNewSubj(e.target.value)} className="w-full sm:w-auto p-3 text-sm border border-border rounded-xl bg-surface focus:outline-none focus:border-indigo-500">
                   <option value="Mathematics">Mathematics</option>
                   <option value="Science">Science</option>
                   <option value="Social Science">Social Science</option>
                </select>
                <input type="text" placeholder="Topic (e.g., Trigonometry)" value={newTopic} onChange={e => setNewTopic(e.target.value)} className="w-full flex-1 p-3 text-sm border border-border rounded-xl bg-surface focus:outline-none focus:border-indigo-500" />
                <input type="text" placeholder="Time (e.g., Mon 5 PM)" value={newTime} onChange={e => setNewTime(e.target.value)} className="w-full sm:w-48 p-3 text-sm border border-border rounded-xl bg-surface focus:outline-none focus:border-indigo-500" />
                <button onClick={handleAddClass} className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-all">
                  <Plus className="w-5 h-5" /> Schedule
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-black uppercase tracking-widest text-ink3 mb-3">Upcoming Lectures</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {liveClasses.map(cls => (
                  <div key={cls.id} className={`p-5 border ${cls.isStreaming ? 'border-red-500 bg-red-50/10' : 'border-border bg-surface'} rounded-2xl flex items-center justify-between hover:border-indigo-300 transition-all`}>
                     <div className="flex items-center gap-4">
                       <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${cls.isStreaming ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-indigo-50 text-indigo-600'}`}>
                         <Video className="w-6 h-6" />
                       </div>
                       <div>
                         <div className="flex items-center gap-2">
                           <h4 className="font-bold text-ink text-base">{cls.topic}</h4>
                           {cls.isStreaming && (
                             <span className="flex items-center gap-1 text-[9px] uppercase font-black tracking-widest bg-red-500 text-white px-2 py-0.5 rounded-full animate-pulse">
                               <span className="w-1.5 h-1.5 bg-white rounded-full"></span> Live
                             </span>
                           )}
                         </div>
                         <div className="flex gap-2 text-xs text-ink3 font-medium mt-1 items-center">
                           <span className="bg-surface2 px-2 py-0.5 rounded text-[10px] uppercase font-black">{cls.subject}</span>
                           <span>{cls.time}</span>
                         </div>
                       </div>
                     </div>
                     <div className="flex items-center gap-2">
                       <button
                         onClick={() => handleAddResource(cls.id, cls.resources)}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-green-50 text-green-600 hover:bg-green-100"
                         title="Add Resource"
                       >
                         Add Resource
                       </button>
                       <button
                         onClick={() => setActiveMonitorClass(cls)}
                         className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-indigo-50 text-indigo-600 hover:bg-indigo-100`}
                       >
                         Monitor
                       </button>
                       <button
                         onClick={async () => {
                           const initialSlides = [
                             { id: '1', type: 'image', url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&q=80&w=1600' },
                             { id: '2', type: 'image', url: 'https://images.unsplash.com/photo-1587620962725-abab7fe55159?auto=format&fit=crop&q=80&w=1600' },
                             { id: '3', type: 'image', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80&w=1600' }
                           ];
                           await updateDoc(doc(db, 'liveClasses', cls.id), {
                             presentation: { slides: initialSlides, currentSlideIndex: 0 },
                             displayMode: 'presentation'
                           });
                         }}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-purple-50 text-purple-600 hover:bg-purple-100"
                         title="Upload PPT"
                       >
                         Upload PPT
                       </button>
                       <button
                         onClick={async () => {
                           await updateDoc(doc(db, 'liveClasses', cls.id), {
                             presentation: { slides: [{ id: Date.now().toString(), type: 'empty' }], currentSlideIndex: 0 },
                             isWhiteboardActive: true,
                             displayMode: 'presentation'
                           });
                         }}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-blue-50 text-blue-600 hover:bg-blue-100"
                         title="Empty Slide"
                       >
                         Empty Slide
                       </button>
                       <button
                         onClick={() => setActiveStudioClass(cls)}
                         className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors ${cls.isStreaming ? 'bg-slate-200 text-slate-600 hover:bg-slate-300' : 'bg-red-50 text-red-600 hover:bg-red-100'}`}
                       >
                         {cls.isStreaming ? 'Enter Studio' : 'Go Live'}
                       </button>
                       <button
                         onClick={() => setResourceModalClassId(cls.id)}
                         className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors bg-green-50 text-green-600 hover:bg-green-100 cursor-pointer"
                         title="Attach Resource"
                       >
                         + Resource
                       </button>
                       <button onClick={() => handleRemoveClass(cls.id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer" title="Delete Lecture">
                         <Trash className="w-5 h-5" />
                       </button>
                     </div>
                   </div>
                   {cls.resources && cls.resources.length > 0 && (
                     <div className="pt-2 border-t border-border/50 flex flex-wrap gap-2 items-center">
                       <span className="text-[9px] font-black uppercase tracking-wider text-ink3">Resources:</span>
                       {cls.resources.map((r: any) => (
                         <div key={r.id || r.title} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface2 border border-border text-xs text-ink">
                           <span className="font-semibold text-[11px] truncate max-w-[150px]">{r.title}</span>
                           <button
                             onClick={() => handleRemoveResource(cls.id, r.id)}
                             title="Delete Resource"
                             className="text-ink3 hover:text-red-500 cursor-pointer p-0.5"
                           >
                             <X className="w-3 h-3" />
                           </button>
                         </div>
                       ))}
                     </div>
                   )}
                     </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* DOUBTS TAB */}
        {activeTab === 'doubts' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            {doubts.map(doubt => (
              <div key={doubt.id} className={`p-5 rounded-2xl border transition-all \${doubt.status === 'resolved' ? 'bg-surface border-border opacity-70' : 'bg-orange-lt border-orange/40 shadow-sm'}`}>
                <div className="flex justify-between items-start mb-2">
                  <span className="font-bold text-ink">{doubt.student}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider \${doubt.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange text-white'}`}>
                    {doubt.status}
                  </span>
                </div>
                <p className="text-sm text-ink2 mb-4">{doubt.question}</p>
                
                {doubt.status === 'resolved' ? (
                  <div className="bg-surface2 p-3 rounded-xl border border-border/50 text-xs text-ink2 flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong className="text-ink">Your Reply:</strong> {doubt.reply}</span>
                  </div>
                ) : (
                  <div>
                    {replyingTo === doubt.id ? (
                      <div className="space-y-3">
                        <textarea 
                          autoFocus
                          placeholder="Type your explanation here..." 
                          value={replyText} 
                          onChange={e => setReplyText(e.target.value)}
                          className="w-full p-3 text-sm bg-surface border border-orange focus:border-orange rounded-xl focus:outline-none min-h-[80px]"
                        />
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => { setReplyingTo(null); setReplyText(''); }} className="px-4 py-2 text-xs font-bold text-ink2 hover:bg-surface2 rounded-lg">Cancel</button>
                          <button onClick={() => handleReplyDoubt(doubt.id)} className="px-4 py-2 text-xs font-bold bg-orange text-white rounded-lg hover:bg-orange/90">Send Reply</button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => { setReplyingTo(doubt.id); setReplyText(''); }} className="text-xs font-bold text-orange hover:text-orange/80 flex items-center gap-1">
                        Respond to Doubt
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </motion.div>
        )}

        {/* METRICS TAB */}
        {activeTab === 'metrics' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-5 bg-surface border border-border rounded-2xl">
                <p className="text-xs font-black uppercase text-ink3 mb-1">Total Students</p>
                <h3 className="text-3xl font-display font-black text-ink">1,248</h3>
              </div>
              <div className="p-5 bg-surface border border-border rounded-2xl">
                <p className="text-xs font-black uppercase text-ink3 mb-1">Avg Attendance</p>
                <h3 className="text-3xl font-display font-black text-emerald-600">86%</h3>
              </div>
              <div className="p-5 bg-surface border border-border rounded-2xl">
                <p className="text-xs font-black uppercase text-ink3 mb-1">Planner Compliance</p>
                <h3 className="text-3xl font-display font-black text-orange">92%</h3>
                <span className="text-[10px] text-ink3 font-bold">Daily DPP & Study Tasks</span>
              </div>
              <div className="p-5 bg-surface border border-border rounded-2xl">
                <p className="text-xs font-black uppercase text-ink3 mb-1">Avg Rating</p>
                <h3 className="text-3xl font-display font-black text-indigo-600">4.8/5</h3>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 bg-surface border border-border rounded-2xl">
                <h3 className="text-sm font-bold text-ink mb-6">Live Class Attendance (Weekly)</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metricsData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                      <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Bar dataKey="attendance" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="p-5 bg-surface border border-border rounded-2xl">
                <h3 className="text-sm font-bold text-ink mb-6">Average Watch Time (Mins)</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={metricsData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Area type="monotone" dataKey="watchTime" stroke="#10B981" strokeWidth={3} fillOpacity={1} fill="url(#colorTime)" />
                      <defs>
                        <linearGradient id="colorTime" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
        {activeMonitorClass && (
        <LiveClassMonitor cls={activeMonitorClass} onClose={() => setActiveMonitorClass(null)} />
      )}
      {activeStudioClass && (
          <LiveStudioModal 
            cls={activeStudioClass}
            onClose={() => setActiveStudioClass(null)}
            onStartStream={() => handleToggleStreaming(activeStudioClass.id, true)}
            onStopStream={() => handleToggleStreaming(activeStudioClass.id, false)}
          />
        )}
      </div>
  );
}
