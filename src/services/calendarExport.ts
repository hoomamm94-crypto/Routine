import { dailyReminderTimes } from './reminderSchedule';
import { toDateKey } from '../utils/date';

/**
 * Builds an .ics calendar file with daily repeating water reminders.
 * Importing it into Samsung Calendar gives reliable alarms from Android
 * itself, even when the browser is asleep. It is created on the device and
 * never uploaded. Limitation: calendar alarms don't know your intake, so they
 * don't stop when the target is reached.
 */
export function buildReminderCalendar(wake: string, sleep: string, intervalMin: number, title: string, body: string): string {
  const day = toDateKey().replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ROUTINE//Water reminders//EN', 'CALSCALE:GREGORIAN'];
  dailyReminderTimes(wake, sleep, intervalMin).forEach((t, i) => {
    const hhmm = t.replace(':', '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:routine-water-${day}-${i}@routine.local`,
      `DTSTAMP:${stamp}`,
      // Floating local time: follows the phone's time zone.
      `DTSTART:${day}T${hhmm}00`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:${esc(title)}`,
      `DESCRIPTION:${esc(body)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(title)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadCalendar(ics: string): void {
  const blob = new Blob([ics], { type: 'text/calendar' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'routine-water-reminders.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
