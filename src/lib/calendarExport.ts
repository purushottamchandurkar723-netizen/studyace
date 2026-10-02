/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CalendarTaskExport {
  id: string;
  title: string;
  subject: string;
  durationMinutes: number;
  dayOffset: number; // 0 for today, 1 for tomorrow, etc.
  description?: string;
}

/**
 * Generates and triggers download of a standard .ics (iCalendar) file
 * compatible with Google Calendar, Apple Calendar, and Outlook.
 */
export function exportTasksToICalendar(tasks: CalendarTaskExport[], filename = 'vidypath-study-plan.ics') {
  const now = new Date();

  const formatICSDate = (date: Date) => {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  let icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vidya Prabhat//Study Planner 2026//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Vidya Prabhat Study Schedule',
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  tasks.forEach((t, i) => {
    const startDate = new Date();
    startDate.setDate(now.getDate() + t.dayOffset);
    // Schedule default starting around 16:00 (4:00 PM) with staggered offset
    startDate.setHours(16 + Math.floor(i * 0.75), (i * 45) % 60, 0, 0);

    const endDate = new Date(startDate.getTime() + (t.durationMinutes || 30) * 60 * 1000);

    icsContent.push(
      'BEGIN:VEVENT',
      `UID:vidyaprabhat-${t.id}-${startDate.getTime()}@vidyaprabhat.app`,
      `DTSTAMP:${formatICSDate(now)}`,
      `DTSTART:${formatICSDate(startDate)}`,
      `DTEND:${formatICSDate(endDate)}`,
      `SUMMARY:📚 [Vidya Prabhat] ${t.subject}: ${t.title}`,
      `DESCRIPTION:${t.description || 'Targeted study session from your Vidya Prabhat adaptive planner.'}`,
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Reminder: Time to study with Vidya Prabhat!',
      'END:VALARM',
      'END:VEVENT'
    );
  });

  icsContent.push('END:VCALENDAR');

  const blob = new Blob([icsContent.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
