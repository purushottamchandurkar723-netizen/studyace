/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { loadItem, saveItem } from './utils';

export interface PlannerTaskCompletionContext {
  subjectKey?: string;
  chapterName?: string;
  taskType?: 'quiz' | 'practice' | 'mistake' | 'paper' | 'notes';
}

/**
 * Automatically check off matching planner tasks when a student finishes an activity.
 * Returns true if a task was checked off.
 */
export function autoCheckoffPlannerTask(context: PlannerTaskCompletionContext): boolean {
  try {
    const weeklyPlan = loadItem<any[]>('vidyaguru_weekly_plan', []);
    if (!weeklyPlan || !Array.isArray(weeklyPlan) || weeklyPlan.length === 0) return false;

    let updated = false;

    // Check today's plan (dayIndex 0) first, or scan all days
    const newWeeklyPlan = weeklyPlan.map((day) => {
      if (!day.tasks || !Array.isArray(day.tasks)) return day;

      const newTasks = day.tasks.map((task: any) => {
        if (task.status === 'completed') return task;

        let matches = false;

        // Match by subject
        const subMatch = !context.subjectKey || 
          (task.subjectKey && task.subjectKey.toLowerCase() === context.subjectKey.toLowerCase()) ||
          (task.subject && task.subject.toLowerCase().includes(context.subjectKey.toLowerCase()));

        // Match by chapter
        const chMatch = !context.chapterName ||
          (task.chapter && task.chapter.toLowerCase() === context.chapterName.toLowerCase()) ||
          (task.topic && task.topic.toLowerCase().includes(context.chapterName.toLowerCase()));

        // Match by task type
        if (context.taskType === 'quiz' && (task.type === 'practice' || task.targetScreen === 'quiz')) {
          matches = subMatch && chMatch;
        } else if (context.taskType === 'mistake' && (task.type === 'mistake' || task.targetScreen === 'mistake-book')) {
          matches = true;
        } else if (context.taskType === 'paper' && (task.type === 'paper' || task.targetScreen === 'sample-papers')) {
          matches = subMatch;
        } else if (context.taskType === 'notes' && (task.type === 'revision' || task.type === 'backlog')) {
          matches = subMatch && chMatch;
        } else if (subMatch && chMatch) {
          matches = true;
        }

        if (matches && !updated) {
          updated = true;
          return {
            ...task,
            status: 'completed'
          };
        }
        return task;
      });

      return {
        ...day,
        tasks: newTasks
      };
    });

    if (updated) {
      saveItem('vidyaguru_weekly_plan', newWeeklyPlan);
    }

    return updated;
  } catch (err) {
    console.warn('Auto checkoff error:', err);
    return false;
  }
}
