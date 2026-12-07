/**
 * Haptic ticks on phones that support vibration (Android browsers; iOS Safari has no Vibration API, so nothing
 * happens there). Off by default and saved per device. When on, a very short pulse follows the same moments as
 * the interface sounds (a reaction, a selection, a celebration), only straight after something the person did.
 */
const KEY = 'nk_haptics';
const listeners = new Set<() => void>();

export type HapticCue = 'react' | 'celebrate' | 'select';

/** Pulse lengths in ms (vibrate, pause, vibrate…). Kept short: a tick, not a buzz. */
export const PATTERNS: Record<HapticCue, number[]> = {
  select: [8],
  react: [10],
  celebrate: [12, 60, 18],
};

export function hapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}
export function getHapticsOn(): boolean {
  try { return localStorage.getItem(KEY) === 'on'; } catch { return false; }
}
export function setHapticsOn(on: boolean) {
  try { if (on) localStorage.setItem(KEY, 'on'); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
export function onHapticsChange(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }

function justActed(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
  return ua ? ua.isActive : true;
}

export function pulse(cue: HapticCue): boolean {
  if (!getHapticsOn() || !hapticsSupported() || !justActed()) return false;
  try { return navigator.vibrate(PATTERNS[cue]); } catch { return false; }
}
