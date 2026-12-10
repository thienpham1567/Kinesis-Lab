"use client";

import { useEffect, useId, useRef, useState } from "react";
import { COLOR_MODES } from "@/lib/theme";
import { useTheme } from "./ThemeProvider";
import { Icon } from "./WorkspaceUI";

export function ThemePicker() {
  const { mode, resolved, setMode } = useTheme();
  const pickerId = useId();
  const listId = `${pickerId}-list`;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  const current = COLOR_MODES.find((item) => item.id === mode) ?? COLOR_MODES[0];
  const label = `Giao diện: ${current.name}${mode === "system" ? ` (${resolved === "dark" ? "tối" : "sáng"})` : ""}`;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    const listen = window.setTimeout(() => {
      document.addEventListener("pointerdown", onPointerDown);
    }, 0);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(listen);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="theme-picker" ref={root}>
      <button
        type="button"
        id={pickerId}
        ref={trigger}
        className="theme-picker-trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={listId}
        title={label}
        onClick={() => {
          const box = trigger.current?.getBoundingClientRect();
          if (box) {
            setMenuPos({
              top: box.bottom + 8,
              right: window.innerWidth - box.right,
            });
          }
          setOpen((value) => !value);
        }}
      >
        <Icon name={resolved === "dark" ? "moon" : "sun"} className="size-[18px]" />
      </button>
      {open && (
        <div
          id={listId}
          role="menu"
          aria-label="Giao diện"
          className="theme-picker-menu"
          style={{ top: menuPos.top, right: menuPos.right }}
        >
          {COLOR_MODES.map((item) => {
            const selected = item.id === mode;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                className={
                  selected
                    ? "theme-picker-option is-selected"
                    : "theme-picker-option"
                }
                onClick={() => {
                  setMode(item.id);
                  setOpen(false);
                  trigger.current?.focus();
                }}
              >
                <Icon name={item.icon} className="size-4" />
                <span className="theme-picker-name">{item.name}</span>
                {selected ? <Icon name="check" className="size-3.5" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
