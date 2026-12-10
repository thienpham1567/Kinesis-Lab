export const THEME_STORAGE_KEY = "kinesis-color-mode";

export const COLOR_MODES = [
  { id: "system", name: "Theo hệ thống", icon: "monitor" },
  { id: "light", name: "Sáng", icon: "sun" },
  { id: "dark", name: "Tối", icon: "moon" },
] as const;

export type ColorMode = (typeof COLOR_MODES)[number]["id"];
export type ResolvedMode = "light" | "dark";

export function isForcedMode(value: string | null | undefined): value is ResolvedMode {
  return value === "light" || value === "dark";
}

// Runs before paint: apply a saved light/dark override; no attribute means follow the OS.
// Also drops the retired palette key (linen/slate/dusk).
export const THEME_BOOT = `try{localStorage.removeItem("kinesis-theme");var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
