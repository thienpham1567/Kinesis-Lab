"use client";

import { useEffect, useState, type RefObject } from "react";
import { Icon } from "./WorkspaceUI";

/** Safety stops lead each page; crimson is kept for this block and emergency actions only. */
export function UrgentSignsBlock({
  id,
  title,
  signs,
}: {
  id?: string;
  title: string;
  signs: { signs: string; action?: string; emergency?: boolean }[];
}) {
  if (signs.length === 0) return null;
  return (
    <section id={id} className="@container scroll-mt-16 rounded-lg border border-crimson/45 bg-crimson-soft p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-display text-base font-bold text-crimson">
        <Icon name="alert" className="size-4 shrink-0" />
        {title}
      </h3>
      <ul className="mt-2 max-w-4xl divide-y divide-crimson/15 text-sm leading-6 text-ink">
        {signs.map((s) => (
          <li
            key={s.signs}
            className={`py-2.5 last:pb-0 ${s.action ? "grid gap-x-5 gap-y-0.5 @lg:grid-cols-[9rem_minmax(0,1fr)]" : ""}`}
          >
            {s.action && (
              <strong className={`font-display ${s.emergency ? "text-crimson" : "text-ink"}`}>
                {s.action}
              </strong>
            )}
            <span className="block max-w-[60ch]">{s.signs}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Sticky jump links for a long reading page; the panel's own padding is cancelled so the bar spans it. */
export function SectionNav({
  label,
  sections,
}: {
  label: string;
  sections: readonly (readonly [id: string, label: string])[];
}) {
  return (
    <nav
      aria-label={label}
      className="sticky top-0 z-10 -mx-4 flex gap-1 overflow-x-auto border-b border-rule bg-sheet px-3 py-1 [scrollbar-width:none] sm:-mx-5 sm:px-4"
    >
      {sections.map(([id, text]) => (
        <a
          key={id}
          href={`#${id}`}
          className="inline-flex min-h-11 shrink-0 items-center rounded-md px-2.5 text-xs font-semibold text-slate hover:bg-cobalt-soft hover:text-cobalt"
        >
          {text}
        </a>
      ))}
    </nav>
  );
}

/**
 * After a pick, bring the answer into view: below the picker on phones, or back to its top.
 * Viewers settle their height a few frames after a switch, so wait for the result to stop moving.
 */
export function useRevealOnPick(ref: RefObject<HTMLElement | null>) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!tick) return;
    let raf = 0;
    let frames = 0;
    let still = 0;
    let lastTop = Number.NaN;
    const step = () => {
      const node = ref.current;
      const scroller = node?.closest<HTMLElement>("[data-workspace-scroll]");
      if (!node || !scroller) return;
      const top = node.getBoundingClientRect().top;
      still = top === lastTop ? still + 1 : 0;
      lastTop = top;
      if (still < 3 && ++frames < 60) {
        raf = requestAnimationFrame(step);
        return;
      }
      const offset = top - scroller.getBoundingClientRect().top - 12;
      if (window.matchMedia("(min-width: 1024px)").matches && offset >= 0) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      scroller.scrollBy({ top: offset, behavior: reduce ? "auto" : "smooth" });
      node.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [tick, ref]);
  return () => setTick((t) => t + 1);
}

/** Keep the current pick in the address bar so a refresh or a shared link reopens it. */
export function replaceQuery(values: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}
