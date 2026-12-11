"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  THEME_STORAGE_KEY,
  isForcedMode,
  type ColorMode,
  type ResolvedMode,
} from "@/lib/theme";

type ThemeContextValue = {
  mode: ColorMode;
  resolved: ResolvedMode;
  setMode: (mode: ColorMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: "system",
  resolved: "light",
  setMode: () => {},
});

const DARK_QUERY = "(prefers-color-scheme: dark)";
const THEME_CHANGE_EVENT = "kinesis-theme-change";

function applyMode(mode: ColorMode) {
  const root = document.documentElement;
  // Switch every colour at once; per-element transitions made some controls lag behind.
  root.dataset.themeSwitching = "";
  if (isForcedMode(mode)) root.dataset.theme = mode;
  else delete root.dataset.theme;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => delete root.dataset.themeSwitching),
  );
}

// One snapshot string keeps useSyncExternalStore stable: "<mode>:<resolved>".
function readSnapshot() {
  const forced = document.documentElement.dataset.theme;
  if (isForcedMode(forced)) return `${forced}:${forced}`;
  return `system:${window.matchMedia(DARK_QUERY).matches ? "dark" : "light"}`;
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    applyMode(isForcedMode(event.newValue) ? event.newValue : "system");
    onChange();
  };
  media.addEventListener("change", onChange);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Hydrate with "system:light", then read what THEME_BOOT and the OS already applied.
  const snapshot = useSyncExternalStore(subscribe, readSnapshot, () => "system:light");
  const [mode, resolved] = snapshot.split(":") as [ColorMode, ResolvedMode];

  const setMode = useCallback((next: ColorMode) => {
    applyMode(next);
    try {
      if (isForcedMode(next)) localStorage.setItem(THEME_STORAGE_KEY, next);
      else localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // Keep the current session usable when browser storage is unavailable.
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const value = useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
