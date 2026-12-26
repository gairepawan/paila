import { Reminder } from '../types/paila';
import { getSyncedNow } from './dates';

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function toLocalEventTime(dueDate: string, dueTime: string, addMinutes = 0): string {
  const [y, m, d] = dueDate.split('-').map(Number);
  const [hh, mm] = (dueTime || '09:00').split(':').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1, hh || 9, mm || 0);
  if (addMinutes) dt.setMinutes(dt.getMinutes() + addMinutes);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
}

export function buildReminderICS(reminder: Reminder): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Paila//Personal Life Companion//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${reminder.id}@paila.app`,
    `DTSTAMP:${toIcsStamp(getSyncedNow())}`,
    `DTSTART:${toLocalEventTime(reminder.dueDate, reminder.dueTime)}`,
    `DTEND:${toLocalEventTime(reminder.dueDate, reminder.dueTime, 30)}`,
    `SUMMARY:${escapeIcs(reminder.title)}`,
  ];

  if (reminder.notes?.trim()) {
    lines.push(`DESCRIPTION:${escapeIcs(`${reminder.notes.trim()}\n\nCategory: ${reminder.category} · Priority: ${reminder.priority}`)}`);
  } else {
    lines.push(`DESCRIPTION:${escapeIcs(`Category: ${reminder.category} · Priority: ${reminder.priority}`)}`);
  }

  if (reminder.recurrence === 'daily') lines.push('RRULE:FREQ=DAILY');
  else if (reminder.recurrence === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
  else if (reminder.recurrence === 'monthly') lines.push('RRULE:FREQ=MONTHLY');

  lines.push(
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(reminder.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  );

  return lines.join('\r\n');
}

export function downloadReminderICS(reminder: Reminder): void {
  const ics = buildReminderICS(reminder);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = reminder.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'reminder';
  a.href = url;
  a.download = `paila-${slug}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
