/**
 * shared/reminders.ts
 *
 * «¿Cuánto antes?» of the NBA and NFL reminders (owner decision, fase 5: the server respects 5, 15 or 30 min).
 * The device subscribes `{sport}_lead_{n}` for the lead it chose (only while «Recordatorio» is on); the server
 * sends one reminder per lead to `(team A || team B || game) && lead_n && !mute`, so each device gets only its own.
 *
 * Which leads were already sent is a bitmask in the live snapshot (`rem`): 15 → 1 (the old `rem: 1`), 30 → 2,
 * 5 → 4. Pure functions.
 */

export type ReminderLead = 5 | 15 | 30;

export const REMINDER_LEADS: readonly ReminderLead[] = [30, 15, 5];

export const LEAD_BIT: Record<ReminderLead, number> = { 15: 1, 30: 2, 5: 4 };

/**
 * Leads due now and not sent yet: `lead` min before the start, in a window from 2 min after to 1 min before
 * (13–16 min for 15, as before), so a late tick of the every-minute poller still sends it once.
 */
export function remindersDue(tsSec: number, nowSec: number, sent = 0): ReminderLead[] {
  const left = tsSec - nowSec;
  return REMINDER_LEADS.filter(m => !(sent & LEAD_BIT[m]) && left > (m - 2) * 60 && left <= (m + 1) * 60);
}

/** The mask with these leads marked as sent. */
export function markSent(sent: number | undefined, leads: ReminderLead[]): number {
  return leads.reduce((a, m) => a | LEAD_BIT[m], sent ?? 0);
}
