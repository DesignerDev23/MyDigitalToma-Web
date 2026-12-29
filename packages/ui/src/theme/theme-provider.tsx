'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  DENSITY_STORAGE_KEY,
  THEME_STORAGE_KEY,
  type Density,
  type ResolvedTheme,
  type ThemePreference,
} from './boot';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
  density: Density;
  setDensity: (density: Density) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked; the choice still applies for this visit.
  }
}

const asTheme = (value: string | null): ThemePreference =>
  value === 'light' || value === 'dark' ? value : 'system';
const asDensity = (value: string | null, fallback: Density): Density => (value === 'compact' || value === 'comfortable' ? value : fallback);

function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(next: ResolvedTheme, animate: boolean) {
  const root = document.documentElement;
  if (root.dataset.theme === next) return;
  const update = () => {
    root.dataset.theme = next;
  };
  if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  if (typeof document.startViewTransition === 'function') {
    document.startViewTransition(update);
    return;
  }
  root.classList.add('theme-transition');
  update();
  window.setTimeout(() => root.classList.remove('theme-transition'), 320);
}

export function ThemeProvider({ children, defaultDensity = 'comfortable' }: { children: ReactNode; defaultDensity?: Density }) {
  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [system, setSystem] = useState<ResolvedTheme>('light');
  const [density, setDensityState] = useState<Density>(defaultDensity);
  const [ready, setReady] = useState(false);
  const userChange = useRef(false);

  useEffect(() => {
    setThemeState(asTheme(read(THEME_STORAGE_KEY)));
    setDensityState(asDensity(read(DENSITY_STORAGE_KEY), defaultDensity));
    setSystem(systemTheme());
    setReady(true);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMedia = () => setSystem(systemTheme());
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) setThemeState(asTheme(event.newValue));
      if (event.key === DENSITY_STORAGE_KEY) setDensityState(asDensity(event.newValue, defaultDensity));
    };
    media.addEventListener('change', onMedia);
    window.addEventListener('storage', onStorage);
    return () => {
      media.removeEventListener('change', onMedia);
      window.removeEventListener('storage', onStorage);
    };
  }, [defaultDensity]);

  const resolvedTheme: ResolvedTheme = theme === 'system' ? system : theme;

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.dataset.themePreference = theme;
    root.dataset.density = density;
    applyTheme(resolvedTheme, userChange.current);
    userChange.current = false;
  }, [ready, theme, resolvedTheme, density]);

  const setTheme = useCallback((next: ThemePreference) => {
    write(THEME_STORAGE_KEY, next);
    userChange.current = true;
    setThemeState(next);
  }, []);

  const setDensity = useCallback((next: Density) => {
    write(DENSITY_STORAGE_KEY, next);
    setDensityState(next);
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, density, setDensity }),
    [theme, resolvedTheme, setTheme, density, setDensity],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
