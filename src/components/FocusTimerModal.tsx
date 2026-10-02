/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, X, Check, Volume2, Sparkles, Clock, Target } from 'lucide-react';
import { cn } from '../lib/utils';
import { autoCheckoffPlannerTask } from '../lib/plannerSync';

interface FocusTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskTitle: string;
  subjectKey?: string;
  chapterName?: string;
  durationMinutes?: number;
  onComplete: () => void;
}

export default function FocusTimerModal({
  isOpen,
  onClose,
  taskTitle,
  subjectKey,
  chapterName,
  durationMinutes = 25,
  onComplete
}: FocusTimerModalProps) {
  const totalSeconds = durationMinutes * 60;
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [isRunning, setIsRunning] = useState(true);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    setTimeLeft(durationMinutes * 60);
    setIsRunning(true);
    setIsFinished(false);
  }, [durationMinutes, taskTitle, isOpen]);

  useEffect(() => {
    let interval: any = null;
    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft <= 0 && isRunning) {
      setIsRunning(false);
      setIsFinished(true);
      autoCheckoffPlannerTask({ subjectKey, chapterName });
      onComplete();
    }
    return () => clearInterval(interval);
  }, [isRunning, timeLeft, subjectKey, chapterName, onComplete]);

  if (!isOpen) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progressPct = ((totalSeconds - timeLeft) / totalSeconds) * 100;

  return (
    <div 
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-sm bg-surface border border-border rounded-[32px] p-6 shadow-2xl relative text-center space-y-6 animate-scaleUp overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-surface2">
          <div 
            className="h-full bg-orange transition-all duration-1000"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-orange-lt text-orange rounded-full text-[10px] font-black uppercase tracking-wider">
            <Clock className="w-3 h-3" />
            <span>Focus Pomodoro</span>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-surface2 flex items-center justify-center text-ink3 hover:text-ink cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink truncate px-2">{taskTitle}</h3>
          <p className="text-xs text-ink3">Keep distractions away. Focus until the bell rings!</p>
        </div>

        {/* Circular Display */}
        <div className="relative w-44 h-44 mx-auto flex flex-col items-center justify-center rounded-full border-4 border-orange/20 bg-surface2/50 shadow-inner">
          <span className="font-mono text-4xl sm:text-5xl font-black text-ink tracking-tight">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-widest text-ink3 mt-1">
            {isFinished ? 'Completed! 🎉' : isRunning ? 'In Progress' : 'Paused'}
          </span>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className="w-12 h-12 rounded-2xl bg-orange hover:bg-orange-dark text-white flex items-center justify-center shadow-lg shadow-orange/25 cursor-pointer active:scale-95 transition-all"
            title={isRunning ? 'Pause' : 'Resume'}
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>
          
          <button
            onClick={() => {
              setTimeLeft(totalSeconds);
              setIsRunning(true);
              setIsFinished(false);
            }}
            className="w-12 h-12 rounded-2xl bg-surface2 hover:bg-surface3 border border-border text-ink3 hover:text-ink flex items-center justify-center cursor-pointer active:scale-95 transition-all"
            title="Reset"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setTimeLeft(0);
              setIsRunning(false);
              setIsFinished(true);
              autoCheckoffPlannerTask({ subjectKey, chapterName });
              onComplete();
            }}
            className="px-4 h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
            title="Mark Done Early"
          >
            <Check className="w-4 h-4" />
            <span>Done</span>
          </button>
        </div>
      </div>
    </div>
  );
}
