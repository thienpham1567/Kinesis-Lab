"use client";

import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

const TABS = [
  { id: "overview", label: "Tổng quan" },
  { id: "structures", label: "Danh mục" },
  { id: "knowledge", label: "Đã chọn" },
  { id: "sources", label: "Nguồn" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function AtlasLearningInspector({
  overview,
  structures,
  knowledge,
  sources,
  defaultTab = "overview",
  selectedId = null,
}: Record<Tab, ReactNode> & { defaultTab?: Tab; selectedId?: string | null }) {
  const [tab, setTab] = useState<Tab>(() => defaultTab);
  // Follow a newly picked structure to its details, unless the learner is browsing the list.
  const [seenId, setSeenId] = useState(selectedId);
  if (selectedId !== seenId) {
    setSeenId(selectedId);
    if (selectedId && tab !== "structures") setTab("knowledge");
  }
  const [open, setOpen] = useState(true);
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft")
      next = (index + TABS.length - 1) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    setTab(TABS[next].id);
    buttons.current[next]?.focus();
  }
  const panes = { overview, structures, knowledge, sources };
  return (
    <aside
      className="panel min-w-0 overflow-hidden lg:sticky lg:top-5"
      aria-label="Bàn học giải phẫu"
    >
      <header className="flex items-center justify-between gap-3 px-4 py-2.5">
        <p className="text-xs font-semibold tracking-tight text-ink">
          Bàn học giải phẫu
        </p>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-slate transition-colors hover:bg-surface hover:text-ink"
        >
          {open ? "Thu gọn" : "Mở nội dung"}
        </button>
      </header>
      <div id={`${id}-body`} hidden={!open}>
        <div
          role="tablist"
          aria-label="Nội dung bàn học"
          className="grid grid-cols-4 border-y border-rule bg-canvas"
        >
          {TABS.map((item, index) => (
            <button
              type="button"
              key={item.id}
              ref={(element) => {
                buttons.current[index] = element;
              }}
              id={`${id}-${item.id}`}
              role="tab"
              aria-selected={tab === item.id}
              aria-controls={`${id}-${item.id}-panel`}
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => setTab(item.id)}
              onKeyDown={(event) => moveTab(event, index)}
              className={`min-h-12 border-b-2 px-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt ${
                tab === item.id
                  ? "border-cobalt bg-sheet text-cobalt"
                  : "border-transparent text-slate hover:bg-surface/60 hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {TABS.map((item) => (
          <div
            key={item.id}
            role="tabpanel"
            id={`${id}-${item.id}-panel`}
            aria-labelledby={`${id}-${item.id}`}
            hidden={tab !== item.id}
            tabIndex={0}
            className="min-w-0 space-y-4 p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt lg:max-h-[72svh] lg:overflow-y-auto lg:overscroll-contain"
          >
            {tab === item.id ? panes[item.id] : null}
          </div>
        ))}
      </div>
    </aside>
  );
}
