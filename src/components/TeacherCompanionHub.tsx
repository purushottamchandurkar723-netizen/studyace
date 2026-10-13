/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Smartphone, 
  Video, 
  HelpCircle, 
  BarChart2, 
  MessageSquare, 
  Activity, 
  ArrowLeft, 
  ShieldAlert, 
  Radio, 
  Sparkles,
  CheckCircle2,
  Tv
} from 'lucide-react';
import { Screen } from '../App';
import { useAuth } from '../context/AuthContext';
import { collection, onSnapshot, db } from '../lib/firebase';
import LiveCompanionMonitor from './LiveCompanionMonitor';
import { cn } from '../lib/utils';

interface TeacherCompanionHubProps {
  navigateTo: (screen: Screen) => void;
  showToast: (msg: string) => void;
}

export default function TeacherCompanionHub({ navigateTo, showToast }: TeacherCompanionHubProps) {
  const { profile, user } = useAuth();
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<any | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'liveClasses'), (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
      setClasses(list);

      // If exactly 1 class is streaming and none selected, auto-select for zero-friction
      const streaming = list.filter(c => c.isStreaming);
      if (streaming.length === 1 && !selectedClass) {
        setSelectedClass(streaming[0]);
      }
    });
    return () => unsub();
  }, []);

  if (!profile || (profile.role !== 'teacher' && profile.role !== 'owner')) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4 border border-amber-200">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold font-display text-ink mb-2">Teacher Login Required</h2>
        <p className="text-xs text-ink3 max-w-sm mb-6 leading-relaxed">
          The 2nd Device Companion is designed for teachers to triage doubts, chats, and live polls on a mobile device while streaming from a computer.
        </p>
        <button
          onClick={() => navigateTo('home')}
          className="px-5 py-2.5 bg-orange text-white text-xs font-black uppercase tracking-wider rounded-xl cursor-pointer"
        >
          Return to Student Desk
        </button>
      </div>
    );
  }

  // If a class is currently being monitored, render LiveCompanionMonitor full-screen
  if (selectedClass) {
    return (
      <LiveCompanionMonitor
        cls={selectedClass}
        onClose={() => setSelectedClass(null)}
      />
    );
  }

  const streamingClasses = classes.filter(c => c.isStreaming);
  const upcomingClasses = classes.filter(c => !c.isStreaming);

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6 text-left">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigateTo('teacher-dashboard')}
            className="p-2.5 rounded-2xl bg-surface2 border border-border text-ink2 hover:text-ink cursor-pointer transition-colors"
            title="Back to Teacher Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-display font-black text-ink">2nd Device Companion Monitor</h1>
              <span className="text-[10px] uppercase font-black tracking-widest bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                Mobile / Tablet Mode
              </span>
            </div>
            <p className="text-xs text-ink3 font-medium">
              Signed in as <span className="font-bold text-ink">{profile.name || 'Teacher'}</span>
            </p>
          </div>
        </div>

        <button
          onClick={() => navigateTo('teacher-dashboard')}
          className="hidden sm:flex px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-surface2 border border-border text-ink hover:bg-surface cursor-pointer"
        >
          Teacher Dashboard
        </button>
      </div>

      {/* Two-Device Teaching Guide Banner */}
      <div className="p-5 rounded-3xl bg-linear-to-r from-indigo-50/70 via-surface to-orange-50/40 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-200">
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-ink flex items-center gap-2">
              Dual-Device Live Teaching Workflow
              <Sparkles className="w-3.5 h-3.5 text-orange" />
            </h3>
            <p className="text-xs text-ink3 mt-1 leading-relaxed">
              <strong>Device 1 (Laptop):</strong> Broadcasts video, mic & PPT in full quality.<br />
              <strong>Device 2 (Phone/Tablet):</strong> Keep this Companion open to solve student doubts with AI drafts, launch polls, and verify real lag claims in real time.
            </p>
          </div>
        </div>
      </div>

      {/* Active Live Broadcasts (Prioritized) */}
      <div>
        <h3 className="text-xs font-black uppercase tracking-widest text-ink3 mb-3 flex items-center gap-2">
          <Radio className="w-4 h-4 text-red-500 animate-pulse" />
          <span>Currently Streaming Now</span>
        </h3>

        {streamingClasses.length === 0 ? (
          <div className="p-8 text-center bg-surface border border-dashed border-border rounded-3xl space-y-2">
            <Tv className="w-10 h-10 text-ink3/40 mx-auto" />
            <p className="font-bold text-sm text-ink">No live stream currently active</p>
            <p className="text-xs text-ink3 max-w-sm mx-auto">
              Start streaming from your laptop in the Teacher Dashboard, or select a scheduled lecture below to preview the companion dashboard.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {streamingClasses.map(cls => (
              <div 
                key={cls.id} 
                className="p-5 bg-surface border-2 border-red-500/40 rounded-3xl shadow-sm hover:border-red-500 transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-red-500 text-white px-2 py-0.5 rounded-full animate-pulse flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-white rounded-full"></span> Live Stream Active
                    </span>
                    <span className="text-xs font-bold text-ink3">{cls.subject}</span>
                  </div>
                  <h4 className="font-bold text-base text-ink">{cls.topic}</h4>
                  <p className="text-xs text-ink3 mt-0.5">{cls.time}</p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <button
                    onClick={() => setSelectedClass(cls)}
                    className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-indigo-200 cursor-pointer transition-all active:scale-98"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Launch Companion for this Class</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scheduled / Upcoming Lectures */}
      {upcomingClasses.length > 0 && (
        <div>
          <h3 className="text-xs font-black uppercase tracking-widest text-ink3 mb-3">
            All Scheduled Lectures
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingClasses.map(cls => (
              <div 
                key={cls.id} 
                className="p-4 bg-surface border border-border rounded-2xl flex items-center justify-between hover:border-indigo-300 transition-all"
              >
                <div>
                  <h4 className="font-bold text-sm text-ink">{cls.topic}</h4>
                  <p className="text-xs text-ink3">{cls.subject} • {cls.time}</p>
                </div>
                <button
                  onClick={() => setSelectedClass(cls)}
                  className="px-3.5 py-2 rounded-xl bg-surface2 border border-border text-ink hover:bg-surface text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Open Companion</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
