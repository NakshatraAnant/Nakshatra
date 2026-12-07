import { afterEach, describe, expect, it, vi } from 'vitest';
import { PATTERNS, getHapticsOn, pulse, setHapticsOn } from './haptics';

const store = new Map<string, string>();
const stubStorage = () => vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
stubStorage();
afterEach(() => { store.clear(); vi.unstubAllGlobals(); stubStorage(); });

describe('haptic ticks', () => {
  it('are off by default and never vibrate while off', () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate, userActivation: { isActive: true } });
    expect(getHapticsOn()).toBe(false);
    expect(pulse('react')).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('vibrate once switched on, only straight after a user action', () => {
    const vibrate = vi.fn(() => true);
    setHapticsOn(true);
    vi.stubGlobal('navigator', { vibrate, userActivation: { isActive: false } });
    expect(pulse('react')).toBe(false);
    vi.stubGlobal('navigator', { vibrate, userActivation: { isActive: true } });
    expect(pulse('celebrate')).toBe(true);
    expect(vibrate).toHaveBeenCalledWith(PATTERNS.celebrate);
  });

  it('do nothing where the browser cannot vibrate', () => {
    setHapticsOn(true);
    vi.stubGlobal('navigator', { userActivation: { isActive: true } });
    expect(pulse('select')).toBe(false);
  });

  it('stay ticks: every pattern is under 100 ms of vibration', () => {
    for (const p of Object.values(PATTERNS)) expect(p.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0)).toBeLessThan(100);
  });
});
