/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, Plus, Calendar, Clock, BookOpen, AlertCircle, Edit3 } from 'lucide-react';
import { PlannerTask, TaskType } from './StudyPlanner';
import { SUBJECTS, CLASS_SUBJECTS } from '../constants';
import { useAuth } from '../context/AuthContext';

interface AddCustomTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  dayIndex: number;
  dayName: string;
  initialTask?: PlannerTask | null;
  onAddTask: (task: PlannerTask) => void;
  onUpdateTask?: (task: PlannerTask) => void;
}

export default function AddCustomTaskModal({
  isOpen,
  onClose,
  dayIndex,
  dayName,
  initialTask,
  onAddTask,
  onUpdateTask
}: AddCustomTaskModalProps) {
  const { selectedClass } = useAuth();
  const currentSubs = CLASS_SUBJECTS[selectedClass] || SUBJECTS;

  const [subjectKey, setSubjectKey] = useState<string>(Object.keys(currentSubs)[0] || 'maths');
  const [topic, setTopic] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [taskType, setTaskType] = useState<TaskType>('practice');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');

  useEffect(() => {
    if (initialTask) {
      setSubjectKey(initialTask.subjectKey || Object.keys(currentSubs)[0] || 'maths');
      setTopic(initialTask.topic || '');
      const mins = parseInt(initialTask.duration || '30') || 30;
      setDurationMinutes(mins);
      setTaskType(initialTask.type || 'practice');
      setPriority(initialTask.priority || 'medium');
    } else {
      setSubjectKey(Object.keys(currentSubs)[0] || 'maths');
      setTopic('');
      setDurationMinutes(30);
      setTaskType('practice');
      setPriority('medium');
    }
  }, [initialTask, isOpen]);

  if (!isOpen) return null;

  const isEditing = !!initialTask;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    const sub = currentSubs[subjectKey];

    if (isEditing && initialTask && onUpdateTask) {
      const updatedTask: PlannerTask = {
        ...initialTask,
        type: taskType,
        subject: sub?.label || initialTask.subject,
        subjectKey,
        topic: topic.trim(),
        duration: `${durationMinutes}m`,
        priority
      };
      onUpdateTask(updatedTask);
    } else {
      const newTask: PlannerTask = {
        id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        type: taskType,
        subject: sub?.label || 'Homework',
        subjectKey,
        topic: topic.trim(),
        duration: `${durationMinutes}m`,
        time: '06:00 PM',
        priority,
        status: 'pending',
        actionLabel: 'Launch Task',
        performanceContext: 'Custom homework task added by you'
      };
      onAddTask(newTask);
    }
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-md bg-surface border border-border rounded-[32px] p-6 shadow-2xl relative text-left space-y-5 animate-scaleUp"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-lt text-orange flex items-center justify-center">
              {isEditing ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-bold text-sm text-ink">{isEditing ? 'Edit Study Task' : 'Add Custom Task'}</h3>
              <p className="text-[11px] text-ink3">Scheduled for {dayName}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-surface2 flex items-center justify-center text-ink3 hover:text-ink cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">
              Subject
            </label>
            <select
              value={subjectKey}
              onChange={e => setSubjectKey(e.target.value)}
              className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1 focus:outline-hidden"
            >
              {Object.entries(currentSubs).map(([key, sub]) => (
                <option key={key} value={key}>{sub.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">
              Task Description / Homework *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Complete Exercise 4.3 or Draw Biology diagram"
              value={topic}
              onChange={e => setTopic(e.target.value)}
              className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1 focus:outline-hidden focus:border-orange"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">
                Type
              </label>
              <select
                value={taskType}
                onChange={e => setTaskType(e.target.value as TaskType)}
                className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1 focus:outline-hidden"
              >
                <option value="practice">Practice / Questions</option>
                <option value="revision">Notes Revision</option>
                <option value="mistake">Mistake Review</option>
                <option value="paper">Mock / Assignment</option>
                <option value="backlog">Backlog / Reading</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-ink3 block">
                Estimated Duration
              </label>
              <select
                value={durationMinutes}
                onChange={e => setDurationMinutes(Number(e.target.value))}
                className="w-full bg-surface2 border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1 focus:outline-hidden"
              >
                <option value={15}>15 mins</option>
                <option value={30}>30 mins</option>
                <option value={45}>45 mins</option>
                <option value={60}>60 mins</option>
                <option value={90}>90 mins</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-orange hover:bg-orange-dark text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-orange/20 cursor-pointer transition-all active:scale-95"
          >
            {isEditing ? 'Save Changes' : 'Add Task to Day Plan'}
          </button>
        </form>
      </div>
    </div>
  );
}
