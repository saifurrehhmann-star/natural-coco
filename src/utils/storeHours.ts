/**
 * Store opening hours, shared by the storefront and the server.
 *
 * Times are "HH:MM" (24-hour) in Pakistan time. A closing time earlier than the
 * opening time runs past midnight: 11:00 → 00:30 means 11 AM to 12:30 AM.
 * The server checks every order with isStoreOpen(); the website uses the same
 * function to show the "store closed" notice and disable ordering.
 */
import type { StoreHours } from '../types';

export const DEFAULT_STORE_HOURS: StoreHours = {
  enabled: false,
  open: '11:00',
  close: '00:30',
  closedNow: false,
  closedMessage: '',
};

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(value: unknown): value is string {
  return typeof value === 'string' && TIME.test(value);
}

function toMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

/** Minutes since midnight in Pakistan (UTC+5 all year; Pakistan has no daylight saving). */
export function pakistanMinutes(now: Date = new Date()): number {
  return (now.getUTCHours() * 60 + now.getUTCMinutes() + 5 * 60) % (24 * 60);
}

/** "00:30" → "12:30 AM", "23:05" → "11:05 PM". */
export function formatTime(value: string): string {
  if (!isValidTime(value)) return value;
  const [h, m] = value.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** The saved hours merged over the defaults, so missing fields never break the check. */
export function resolveStoreHours(hours?: Partial<StoreHours> | null): StoreHours {
  return { ...DEFAULT_STORE_HOURS, ...(hours || {}) };
}

/** True when orders are accepted right now. Hours switched off: always open. */
export function isStoreOpen(hours?: Partial<StoreHours> | null, now: Date = new Date()): boolean {
  const h = resolveStoreHours(hours);
  if (h.closedNow) return false;
  if (!h.enabled || !isValidTime(h.open) || !isValidTime(h.close)) return true;
  const open = toMinutes(h.open);
  const close = toMinutes(h.close);
  if (open === close) return true; // same time: open all day
  const current = pakistanMinutes(now);
  return open < close ? current >= open && current < close : current >= open || current < close;
}

/** Shown while the admin has the shift switched OFF (the "closedNow" switch). */
export const SHIFT_OFF_MESSAGE = 'We are not taking any orders right now, please try after some time.';

/**
 * The notice shown to customers while the store is closed: the shift-off message when the
 * admin switched the shift OFF, otherwise the admin's own message or the store timing.
 */
export function storeClosedMessage(hours?: Partial<StoreHours> | null): string {
  const h = resolveStoreHours(hours);
  if (h.closedNow) return SHIFT_OFF_MESSAGE;
  if (h.closedMessage?.trim()) return h.closedMessage.trim();
  if (h.enabled && isValidTime(h.open) && isValidTime(h.close) && h.open !== h.close) {
    return `Store closed — we take orders daily from ${formatTime(h.open)} to ${formatTime(h.close)}.`;
  }
  return 'Store closed — we are not taking orders right now. Please check back soon.';
}
