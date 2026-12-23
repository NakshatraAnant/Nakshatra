import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import { onPrefs, prefs } from '@/lib/prefs';
import { dark, light, type Colors } from './tokens';

interface Theme { c: Colors; scheme: 'dark' | 'light'; reduceMotion: boolean }
const Ctx = createContext<Theme>({ c: dark, scheme: 'dark', reduceMotion: false });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const choice = useSyncExternalStore(onPrefs, () => prefs().scheme ?? 'dark');
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);
  const scheme = choice === 'system' ? (system === 'light' ? 'light' : 'dark') : choice;
  const value = useMemo(() => ({ c: scheme === 'light' ? light : dark, scheme, reduceMotion }) as Theme, [scheme, reduceMotion]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);
