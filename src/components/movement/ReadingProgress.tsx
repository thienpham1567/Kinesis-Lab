"use client";

import { useEffect, useRef, useState } from "react";
import { readingPosition } from "@/lib/ui/reading-position";

const LINKS = [
  { hash: "key", label: "Kiến thức trọng tâm" },
  { hash: "practice", label: "Thực hành" },
  { hash: "apply", label: "Áp dụng" },
  { hash: "quiz", label: "Tự kiểm tra" },
  { hash: "sources", label: "Nguồn" },
] as const;

const POSTURE_LINKS = [
  { hash: "screening", label: "Quy trình" },
  { hash: "tasks", label: "Phép thử" },
  { hash: "regions", label: "Theo vùng" },
  { hash: "adjust", label: "Kế hoạch" },
  { hash: "record", label: "Đo lại" },
  { hash: "sources", label: "Nguồn" },
] as const;

/* Mục lục dính đầu bài; vạch mảnh bên dưới chỉ vị trí cuộn, không đo mức đã đọc. */
export function ReadingProgress({ topicId }: { topicId: string }) {
  const [position, setPosition] = useState({ percent: 0, activeIndex: 0 });
  const navRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const links = topicId === "posture" ? POSTURE_LINKS : LINKS;

  useEffect(() => {
    const article = document.getElementById(`movement-article-${topicId}`);
    if (!article) return;
    const nav = navRef.current;
    if (!nav) return;
    const scroller = article.closest<HTMLElement>("[data-workspace-scroll]");
    const sections = links.map((link) => document.getElementById(`movement-${topicId}-${link.hash}`));
    const bottomNav = document.querySelector<HTMLElement>(".workspace-mobile-nav");
    let raf = 0;
    let anchorOffset = 0;
    const update = () => {
      const navHeight = nav.offsetHeight;
      const nextOffset = navHeight + 12;
      if (anchorOffset !== nextOffset) {
        anchorOffset = nextOffset;
        article.style.setProperty("--movement-anchor-offset", `${anchorOffset}px`);
      }
      const rect = article.getBoundingClientRect();
      const viewport = scroller?.getBoundingClientRect();
      const bottom = bottomNav?.getBoundingClientRect();
      const next = readingPosition({
        articleTop: rect.top,
        articleBottom: rect.bottom,
        viewportTop: viewport?.top ?? 0,
        viewportBottom: Math.min(viewport?.bottom ?? window.innerHeight, bottom && bottom.height > 0 ? bottom.top : window.innerHeight),
        navHeight,
        sectionScrollMargin: anchorOffset,
        sectionTops: sections.map((section) => section?.getBoundingClientRect().top ?? Infinity),
      });
      setPosition((current) => current.percent === next.percent && current.activeIndex === next.activeIndex ? current : next);
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    const scrollTarget = scroller ?? window;
    scrollTarget.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const observer = new ResizeObserver(onScroll);
    observer.observe(article);
    observer.observe(nav);
    if (scroller) observer.observe(scroller);
    return () => {
      cancelAnimationFrame(raf);
      scrollTarget.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      observer.disconnect();
    };
  }, [links, topicId]);

  // On phones the links share one scrolling row; keep the current section in view.
  useEffect(() => {
    const row = rowRef.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!row || !active || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2 });
  }, [position.activeIndex]);

  return (
    <nav
      ref={navRef}
      aria-label="Mục lục bài"
      className="reading-contents sticky top-0 z-20 -mx-1 bg-canvas/95 px-1 py-1 backdrop-blur-md"
    >
      <div className="overflow-hidden rounded-xl border border-rule bg-sheet shadow-sm">
        <div
          ref={rowRef}
          className="flex flex-wrap items-center gap-1 p-1 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:[scrollbar-width:none]"
        >
          {links.map((link, index) => (
            <a
              key={link.hash}
              href={`#movement-${topicId}-${link.hash}`}
              aria-current={position.activeIndex === index ? "location" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors hover:bg-cobalt-soft hover:text-cobalt focus-visible:-outline-offset-2 ${position.activeIndex === index ? "bg-cobalt-soft text-cobalt underline decoration-2 underline-offset-4" : "text-slate"}`}
            >
              {link.label}
            </a>
          ))}
        </div>
        <div className="h-0.5 bg-rule/50" aria-hidden="true">
          <div
            className="h-full origin-left bg-cobalt transition-transform duration-150"
            style={{ transform: `scaleX(${position.percent / 100})` }}
          />
        </div>
      </div>
    </nav>
  );
}
