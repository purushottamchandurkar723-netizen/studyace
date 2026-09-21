import React, { useState, useEffect } from 'react';
import { Screen } from '../App';
import { ArrowLeft, Calendar, PlayCircle, Clock, CheckCircle2, RefreshCw, Target, BookOpen, Brain, Zap, ArrowRight, Video, Flame, TrendingUp, AlertCircle, FileText, Loader2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { cn, loadItem, saveItem } from '../lib/utils';
import { getSyllabusAggregateStats } from '../utils/masteryHelper';
import PlannerChat from './PlannerChat';
import { SUBJECTS, CLASS_SUBJECTS } from '../constants';

interface PlannerProps {
  navigateTo: (s: Screen, subKey?: string | null, chIdx?: number | null) => void;
  showToast: (msg: string) => void;
}

type TaskType = 'live' | 'backlog' | 'recorded' | 'practice' | 'revision' | 'paper';

interface PlannerTask {
  id: string;
  type: TaskType;
  subject: string;
  topic: string;
  time?: string;
  duration?: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'completed' | 'in-progress';
  performanceContext?: string;
}

interface DailyPlan {
  dayIndex: number;
  dayName: string;
  tasks: PlannerTask[];
}

export default function StudyPlanner({ navigateTo, showToast }: PlannerProps) {
  const { selectedClass } = useAuth();
  const [activeTab, setActiveTab] = useState<'today' | 'weekly' | 'performance'>('today');
  const [activeDay, setActiveDay] = useState<number>(0); 
  const [weeklyPlan, setWeeklyPlan] = useState<DailyPlan[]>([]);
  const [agentFeedback, setAgentFeedback] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [hasGenerated, setHasGenerated] = useState<boolean>(false);

  const daysOfWeek = ['Today', 'Tomorrow', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];

  useEffect(() => {
    const savedPlan = loadItem<DailyPlan[]>('vidyaguru_weekly_plan', []);
    const savedFeedback = loadItem<string>('vidyaguru_agent_feedback', '');
    if (savedPlan && savedPlan.length > 0) {
      setWeeklyPlan(savedPlan);
      setHasGenerated(true);
      if (savedFeedback) setAgentFeedback(savedFeedback);
    }
  }, []);

  const generateAIPlanner = async () => {
    setIsGenerating(true);
    showToast('The Boss Agent is analyzing your performance...');
    
    try {
            const stats = getSyllabusAggregateStats();
      const mistakes = loadItem<any[]>('vidypath_mistakes_v1', []).slice(0, 5); // Send top 5 recent mistakes
      const liveClasses = loadItem<any[]>('vidyaguru_live_classes', []);
      
      const response = await fetch('/api/generate-planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classLevel: selectedClass,
          stats,
          mistakes,
          liveClasses
        })
      });
      
      if (!response.ok) throw new Error('Failed to generate planner');
      
      const data = await response.json();
      
      if (data && data.weeklyPlan) {
        setWeeklyPlan(data.weeklyPlan);
        setAgentFeedback(data.agentFeedback || "I've optimized your schedule based on your recent activity.");
        saveItem('vidyaguru_weekly_plan', data.weeklyPlan);
        saveItem('vidyaguru_agent_feedback', data.agentFeedback || '');
        setHasGenerated(true);
        showToast('Planner generated successfully!');
      }
    } catch (err: any) {
      console.error(err);
      showToast('Error generating AI Planner. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const getTaskIcon = (type: TaskType) => {
    switch(type) {
      case 'backlog': return <Clock className="w-4 h-4 text-amber-500" />;
      case 'practice': return <Target className="w-4 h-4 text-emerald-500" />;
      case 'revision': return <RefreshCw className="w-4 h-4 text-orange" />;
      case 'paper': return <FileText className="w-4 h-4 text-indigo-500" />;
      default: return <BookOpen className="w-4 h-4 text-slate-500" />;
    }
  };

  const getTaskColor = (type: TaskType) => {
    switch(type) {
      case 'live': return 'bg-red-50 border-red-100 text-red-700';
      case 'backlog': return 'bg-amber-50 border-amber-100 text-amber-700';
      case 'recorded': return 'bg-blue-50 border-blue-100 text-blue-700';
      case 'practice': return 'bg-emerald-50 border-emerald-100 text-emerald-700';
      case 'revision': return 'bg-orange-lt border-orange/20 text-orange-800';
      case 'paper': return 'bg-indigo-50 border-indigo-100 text-indigo-700';
      default: return 'bg-slate-50 border-slate-100 text-slate-700';
    }
  };

  const todaysTasks = weeklyPlan.find(d => d.dayIndex === activeDay)?.tasks || [];

  return (
    <div className="relative animate-fadeIn min-h-screen bg-bg">
      <div className="max-w-6xl mx-auto px-4 py-8 pb-32 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => navigateTo('home')} 
              className="w-10 h-10 bg-surface rounded-full flex items-center justify-center border border-border shadow-sm text-ink2 hover:text-ink hover:bg-surface2 transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-black text-ink flex items-center gap-3">
                VidyaGuru <span className="text-orange">Planner</span>
              </h1>
              <p className="text-xs sm:text-sm font-medium text-ink2 mt-1 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-orange" />
                AI-Personalized Weekly Schedule
              </p>
            </div>
          </div>
          
          <button 
            onClick={generateAIPlanner}
            disabled={isGenerating}
            className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-800 transition-all disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            {hasGenerated ? "Regenerate Plan" : "Generate Plan"}
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-px">
          {[
            { id: 'today', label: 'Action Plan', icon: <Target className="w-4 h-4" /> },
            { id: 'weekly', label: 'Weekly Overview', icon: <Calendar className="w-4 h-4" /> },
            { id: 'performance', label: 'Boss Agent Insights', icon: <User className="w-4 h-4" /> }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "px-5 py-3 text-xs sm:text-sm font-bold uppercase tracking-wider rounded-t-xl transition-all flex items-center gap-2 border-b-2",
                activeTab === tab.id 
                  ? "bg-surface border-orange text-orange shadow-[0_-4px_10px_-5px_rgba(255,107,0,0.2)]" 
                  : "border-transparent text-ink3 hover:text-ink hover:bg-surface2"
              )}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="space-y-8">
          
          {!hasGenerated && !isGenerating ? (
            <div className="bg-surface border border-border rounded-3xl p-12 text-center shadow-sm max-w-2xl mx-auto mt-10">
              <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <Brain className="w-10 h-10 text-indigo-500" />
              </div>
              <h3 className="text-xl font-black text-ink mb-3">No Active Plan Found</h3>
              <p className="text-sm text-ink3 max-w-md mx-auto mb-8">
                The Boss Agent needs to analyze your recent performance, backlog, and mistakes to generate a highly personalized weekly schedule.
              </p>
              <button 
                onClick={generateAIPlanner}
                className="px-6 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all hover:scale-105 active:scale-95"
              >
                Generate My Plan Now
              </button>
            </div>
          ) : isGenerating ? (
            <div className="bg-surface border border-border rounded-3xl p-12 text-center shadow-sm max-w-2xl mx-auto mt-10">
              <Loader2 className="w-12 h-12 text-orange animate-spin mx-auto mb-4" />
              <h3 className="text-lg font-bold text-ink">Boss Agent is Analyzing...</h3>
              <p className="text-sm text-ink3 mt-2">Checking your weak areas, test scores, and syncing with live classes...</p>
            </div>
          ) : (
            <>
              {activeTab === 'today' && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                  
                  {/* Day Selector */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
                    {daysOfWeek.map((day, idx) => (
                      <button
                        key={day}
                        onClick={() => setActiveDay(idx)}
                        className={cn(
                          "flex-shrink-0 min-w-[80px] py-3 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all border",
                          activeDay === idx 
                            ? "bg-orange text-white border-orange shadow-lg shadow-orange/20 scale-105" 
                            : "bg-surface text-ink2 border-border hover:bg-surface2"
                        )}
                      >
                        <span className="text-[10px] font-bold uppercase">{day}</span>
                        <span className="text-lg font-black">{idx === 0 ? "Now" : `+${idx}`}</span>
                      </button>
                    ))}
                  </div>

                  {/* Task List */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    <div className="lg:col-span-2 space-y-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-bold text-lg text-ink flex items-center gap-2">
                          Your Action Plan
                          <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full uppercase tracking-wider">AI Generated</span>
                        </h3>
                      </div>

                      {todaysTasks.length === 0 ? (
                        <div className="p-8 text-center bg-surface2/50 rounded-2xl border border-dashed border-border">
                          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                          <p className="font-bold text-ink">No tasks scheduled for this day.</p>
                        </div>
                      ) : (
                        todaysTasks.map((task, idx) => (
                          <motion.div 
                            key={task.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="bg-surface rounded-2xl border border-border p-5 hover:border-slate-300 transition-all flex flex-col sm:flex-row gap-5"
                          >
                            <div className="flex items-start gap-4 flex-1">
                              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border", getTaskColor(task.type))}>
                                {getTaskIcon(task.type)}
                              </div>
                              <div className="space-y-1.5 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-black uppercase tracking-widest text-ink3">{task.subject}</span>
                                  <span className={cn(
                                    "text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border",
                                    task.type === 'live' ? "bg-red-50 text-red-600 border-red-200" :
                                    task.type === 'backlog' ? "bg-amber-50 text-amber-600 border-amber-200" :
                                    task.type === 'practice' ? "bg-emerald-50 text-emerald-600 border-emerald-200" :
                                    "bg-slate-100 text-slate-600 border-slate-200"
                                  )}>
                                    {task.type}
                                  </span>
                                  {task.priority === 'high' && (
                                    <span className="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200">
                                      Urgent
                                    </span>
                                  )}
                                </div>
                                <h4 className="font-bold text-ink text-sm sm:text-base leading-tight">{task.topic}</h4>
                                
                                {task.performanceContext && (
                                  <div className="flex items-center gap-1.5 mt-2 text-[10px] text-ink3 font-medium bg-surface2 px-2 py-1 rounded-lg w-fit">
                                    <Brain className="w-3 h-3 text-orange" />
                                    <span>{task.performanceContext}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3 shrink-0 border-t sm:border-t-0 sm:border-l border-border pt-4 sm:pt-0 sm:pl-5">
                              <div className="text-left sm:text-right">
                                {task.time && <div className="text-xs font-black text-ink">{task.time}</div>}
                                {task.duration && <div className="text-[10px] font-bold text-ink3 flex items-center justify-start sm:justify-end gap-1"><Clock className="w-3 h-3" /> {task.duration}</div>}
                              </div>
                              <button 
                                onClick={() => showToast(`Starting ${task.type} task: ${task.topic}`)}
                                className={cn(
                                  "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 active:scale-95",
                                  task.type === 'live' ? "bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/20" :
                                  "bg-slate-800 hover:bg-slate-700 text-white"
                                )}
                              >
                                {task.type === 'live' ? 'Join Class' : 'Start Task'}
                              </button>
                            </div>
                          </motion.div>
                        ))
                      )}
                    </div>

                    {/* Right Sidebar - Analytics & Stats */}
                    <div className="space-y-6">
                      <div className="bg-gradient-to-br from-indigo-900 to-slate-900 rounded-[24px] p-6 text-white relative overflow-hidden shadow-xl shadow-indigo-900/10">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl -mr-10 -mt-10"></div>
                        <h3 className="font-black text-lg mb-1 relative z-10 flex items-center gap-2">
                          <Target className="w-5 h-5 text-indigo-400" /> Daily Target
                        </h3>
                        <p className="text-indigo-200 text-xs font-medium mb-6 relative z-10">Complete today's tasks to maintain your streak.</p>
                        
                        <div className="space-y-4 relative z-10">
                          <div>
                            <div className="flex justify-between text-xs font-bold mb-2">
                              <span>Overall Completion</span>
                              <span className="text-indigo-300">0%</span>
                            </div>
                            <div className="h-2 bg-black/30 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-indigo-400 to-purple-400 w-0 rounded-full"></div>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10">
                            <div>
                              <div className="text-[10px] text-indigo-300 uppercase font-bold mb-1">Tasks</div>
                              <div className="text-xl font-black">{todaysTasks.length}</div>
                            </div>
                            <div>
                              <div className="text-[10px] text-indigo-300 uppercase font-bold mb-1">Est. Time</div>
                              <div className="text-xl font-black">
                                {todaysTasks.reduce((acc, t) => acc + (parseInt(t.duration || '0') || 0), 0)}<span className="text-sm">m</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {agentFeedback && (
                        <div className="bg-surface border border-border rounded-[24px] p-6 shadow-sm">
                          <h3 className="font-bold text-ink mb-4 flex items-center gap-2">
                            <Brain className="w-4 h-4 text-orange" /> Boss Agent Note
                          </h3>
                          <div className="space-y-3">
                            <div className="bg-orange-lt/10 border border-orange/20 p-4 rounded-xl text-sm text-ink2 leading-relaxed">
                              {agentFeedback}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </motion.div>
              )}

              {activeTab === 'weekly' && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                  <div className="bg-surface border border-border rounded-[32px] p-8 sm:p-10 shadow-sm">
                    <h2 className="text-2xl font-display font-black text-ink mb-6 flex items-center gap-3">
                      <Calendar className="w-6 h-6 text-orange" /> 7-Day Overview
                    </h2>
                    
                    <div className="space-y-6">
                      {weeklyPlan.map((day, idx) => (
                        <div key={idx} className="border-b border-border last:border-0 pb-6 last:pb-0">
                          <h4 className="font-bold text-ink mb-3">{day.dayName} {idx === 0 && '(Today)'}</h4>
                          <div className="flex flex-wrap gap-2">
                            {day.tasks.map(t => (
                              <div key={t.id} className={cn("px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-2", getTaskColor(t.type))}>
                                {getTaskIcon(t.type)}
                                {t.subject}: {t.type}
                              </div>
                            ))}
                            {day.tasks.length === 0 && (
                              <span className="text-xs text-ink3">Rest Day / Free Time</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'performance' && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-surface border border-border rounded-[32px] p-8 sm:p-12 text-center shadow-sm max-w-3xl mx-auto">
                   <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-6">
                     <User className="w-10 h-10 text-indigo-500" />
                   </div>
                   <h2 className="text-2xl font-display font-black text-ink mb-3">Boss Agent Oversight</h2>
                   <p className="text-ink2 mx-auto mb-8 text-sm leading-relaxed text-left">
                     The Boss Agent tracks your activity across the entire app. It notices when you fail questions in the Mock Tests, marks your mistakes in the Mistake Book, and observes your Question Bank accuracy.
                     <br/><br/>
                     <strong>How it works:</strong>
                     <br/>- If your Quiz accuracy is below 80%, it schedules <b>Revision</b> tasks.
                     <br/>- If you have unread chapters, it schedules <b>Backlog Completion</b>.
                     <br/>- Live Classes are pulled directly from your scheduled batches.
                   </p>
                </motion.div>
              )}
            </>
          )}

        </div>
      </div>
      {/* Planner Chat Bot */}
      {hasGenerated && (
        <PlannerChat 
          currentPlan={weeklyPlan}
          onPlanUpdate={(newPlan) => {
            setWeeklyPlan(newPlan);
            saveItem('vidyaguru_weekly_plan', newPlan);
            showToast('Plan successfully adjusted by Assistant!');
          }}
          subjectsList={Object.values(CLASS_SUBJECTS[selectedClass] || SUBJECTS).map((s: any) => s.label)}
        />
      )}
    </div>
  );
}
