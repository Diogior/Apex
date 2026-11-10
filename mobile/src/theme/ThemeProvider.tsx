import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { dark, light, type Palette } from './tokens';

export type Appearance = 'dark' | 'light' | 'system';

type ThemeValue = {
  c: Palette;
  isDark: boolean;
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

// Dark is the default. The choice is kept in memory for now; it moves into the
// storage layer when that lands (build step 4).
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearance] = useState<Appearance>('dark');
  const isDark = appearance === 'system' ? system !== 'light' : appearance === 'dark';
  const value = useMemo(
    () => ({ c: isDark ? dark : light, isDark, appearance, setAppearance }),
    [isDark, appearance],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const v = useContext(ThemeContext);
  if (!v) throw new Error('useTheme must be used inside ThemeProvider');
  return v;
}
