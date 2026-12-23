/**
 * New-order alert sound for the admin panel.
 *
 * The settings are kept in this browser (localStorage), because each device
 * decides for itself how loud it should ring: the shop counter PC can ring
 * loudly while a phone stays quiet.
 */

export type SoundVolume = 'low' | 'medium' | 'high';
/** once: one chime · three: three chimes · until: keeps ringing until the admin clicks or taps. */
export type SoundRepeat = 'once' | 'three' | 'until';

export interface OrderSoundSettings {
  enabled: boolean;
  volume: SoundVolume;
  repeat: SoundRepeat;
}

const STORAGE_KEY = 'natura-admin-order-sound-v1';
export const DEFAULT_ORDER_SOUND: OrderSoundSettings = { enabled: true, volume: 'high', repeat: 'three' };

// Peak level of the main tone; its overtone adds half again, so 'high' stays just under clipping.
const GAIN: Record<SoundVolume, number> = { low: 0.12, medium: 0.35, high: 0.65 };
/** Seconds between chimes when repeating. */
const REPEAT_GAP = 2.2;
/** "Until clicked" stops by itself after this long, so a forgotten tab does not ring forever. */
const UNTIL_LIMIT_MS = 3 * 60 * 1000;

export function loadOrderSound(): OrderSoundSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return { ...DEFAULT_ORDER_SOUND, ...(saved && typeof saved === 'object' ? saved : {}) };
  } catch {
    return DEFAULT_ORDER_SOUND;
  }
}

export function saveOrderSound(settings: OrderSoundSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable: the setting lasts for this visit only */
  }
}

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** One "ding-dong": two bright notes, loud enough to hear across a shop. */
function chime(volume: SoundVolume, startAt = 0): void {
  const ctx = audio();
  if (!ctx) return;
  const peak = GAIN[volume];
  const notes: [number, number][] = [
    [1318.5, 0], // E6
    [987.8, 0.32], // B5
  ];
  for (const [frequency, offset] of notes) {
    const start = ctx.currentTime + startAt + offset;
    // The tone plus a softer overtone an octave up cuts through background noise.
    for (const [type, level] of [['triangle', 1], ['sine', 0.5]] as const) {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.type = type;
      tone.frequency.value = type === 'sine' ? frequency * 2 : frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak * level, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
      tone.connect(gain).connect(ctx.destination);
      tone.start(start);
      tone.stop(start + 0.8);
    }
  }
}

let untilTimer: number | undefined;
let untilStop: (() => void) | undefined;

/** Stops a ringing "until clicked" alert. */
export function stopOrderSound(): void {
  untilStop?.();
}

/** Plays the alert as set up on this device. `override` is used by the Test button. */
export function playOrderSound(override?: OrderSoundSettings): void {
  const settings = override ?? loadOrderSound();
  if (!settings.enabled) return;
  if (settings.repeat === 'once') return chime(settings.volume);
  if (settings.repeat === 'three') {
    for (let i = 0; i < 3; i++) chime(settings.volume, i * REPEAT_GAP);
    return;
  }

  // Keep ringing until the admin clicks, taps or presses a key anywhere.
  stopOrderSound();
  chime(settings.volume);
  const startedAt = Date.now();
  untilTimer = window.setInterval(() => {
    if (Date.now() - startedAt > UNTIL_LIMIT_MS) return stopOrderSound();
    chime(settings.volume);
  }, REPEAT_GAP * 1000);
  const stop = () => {
    window.clearInterval(untilTimer);
    window.removeEventListener('pointerdown', stop, true);
    window.removeEventListener('keydown', stop, true);
    untilStop = undefined;
  };
  untilStop = stop;
  // Registered on the next tick, so the click that started a test does not stop it at once.
  window.setTimeout(() => {
    if (untilStop !== stop) return;
    window.addEventListener('pointerdown', stop, true);
    window.addEventListener('keydown', stop, true);
  }, 0);
}
