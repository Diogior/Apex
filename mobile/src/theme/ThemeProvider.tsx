import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useAppearanceStore, type Appearance } from '@/state/appearance';
import { dark, light, type Palette } from './tokens';

export type { Appearance };

type ThemeValue = {
  c: Palette;
  isDark: boolean;
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

// Dark is the default. The choice is saved on the phone (state/appearance.ts).
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const appearance = useAppearanceStore((s) => s.appearance);
  const setAppearance = useAppearanceStore((s) => s.setAppearance);
  const isDark = appearance === 'system' ? system !== 'light' : appearance === 'dark';
  const value = useMemo(
    () => ({ c: isDark ? dark : light, isDark, appearance, setAppearance }),
    [isDark, appearance, setAppearance],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const v = useContext(ThemeContext);
  if (!v) throw new Error('useTheme must be used inside ThemeProvider');
  return v;
}
