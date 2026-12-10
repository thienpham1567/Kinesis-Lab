"use client";

import type { ReactNode } from "react";
import ShinyText from "./reactbits/ShinyText";
import { useTheme } from "./ThemeProvider";

// ponytail: mirrors --slate (base) and a stronger ink (shine) from globals.css, because
// ShinyText paints its gradient from parsed colours and cannot read CSS variables.
const SHINE = {
  light: { color: "#6c6153", shineColor: "#2a241e" },
  dark: { color: "#b8ab9b", shineColor: "#ffffff" },
} as const;

/** Uiverse pulse + React Bits ShinyText label for "loading…" status lines. */
export function LoadingIndicator({ children }: { children: ReactNode }) {
  const { resolved } = useTheme();
  return (
    <span className="inline-flex items-center gap-3">
      <span className="pulse-loader" aria-hidden="true" />
      <ShinyText {...SHINE[resolved]} speed={2.4} delay={0.6} shineWidth={30}>
        {children}
      </ShinyText>
    </span>
  );
}
