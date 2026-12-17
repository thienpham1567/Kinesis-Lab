"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  NcsfMockExams,
  type NcsfMockExamsHandle,
} from "@/components/NcsfMockExams";
import { NcsfQuiz } from "@/components/NcsfQuiz";
import { NcsfPageCorrections } from "@/components/NcsfCorrections";
import { useLearningProgress } from "@/components/learning/useLearningProgress";
import { replaceQuery } from "@/components/ClinicalPageParts";
import { Icon, LoadingState, PageHeading } from "@/components/WorkspaceUI";
import { NCSF_CPT, NCSF_LESSONS, NCSF_SOURCE, lessonOf } from "@/lib/ncsf-cpt";
import type { PdfReaderHandle } from "@/components/PdfReader";

// pdf.js needs browser APIs, so skip SSR.
const PdfReader = dynamic(() => import("@/components/PdfReader"), {
  ssr: false,
});

type View = "read" | "quiz" | "mock";
const VIEWS: readonly View[] = ["read", "quiz", "mock"];
// The first 8 entries are the chapters; the rest are source PDFs.
const CHAPTERS = NCSF_CPT.slice(0, 8);
const SOURCE_FILES = NCSF_CPT.slice(8);

export default function NcsfLibraryPage() {
  const heading = (
        <PageHeading
          title="Giáo trình NCSF CPT tiếng Việt"
          description="Tài liệu học viên từ NCSF Việt Nam: đọc giáo trình, ôn theo đề cương và làm đề thi thử."
        >
          <a
            href={NCSF_SOURCE}
            target="_blank"
            rel="noreferrer"
            className="button-secondary"
          >
            Nguồn tài liệu NCSF
            <Icon name="external" className="size-4" />
          </a>
        </PageHeading>
  );
  return (
    <Suspense
      fallback={
        <div className="space-y-7">
          {heading}
          <LoadingState className="panel">Đang mở giáo trình…</LoadingState>
        </div>
      }
    >
      <NcsfContent heading={heading} />
    </Suspense>
  );
}

function NcsfContent({ heading }: { heading: React.ReactNode }) {
  const searchParams = useSearchParams();
  const [view, setView] = useState<View>(() => {
    const v = searchParams.get("view") as View;
    return VIEWS.includes(v) ? v : "read";
  });
  const [quizOpened, setQuizOpened] = useState(view === "quiz");
  const [fromQuizCitation, setFromQuizCitation] = useState(false);
  const [mockOpened, setMockOpened] = useState(view === "mock");

  const progress = useLearningProgress();
  const mockRef = useRef<NcsfMockExamsHandle | null>(null);
  const [slug, setSlug] = useState<string>(() => {
    const ch = searchParams.get("ch");
    return NCSF_CPT.some((c) => c.slug === ch) ? ch! : NCSF_CPT[0].slug;
  });
  const [startPage, setStartPage] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const readerRef = useRef<PdfReaderHandle | null>(null);
  const chapterIndex = NCSF_CPT.findIndex((c) => c.slug === slug);
  const current = NCSF_CPT[chapterIndex] ?? NCSF_CPT[0];
  const lessons =
    chapterIndex >= 0 && chapterIndex < NCSF_LESSONS.length
      ? NCSF_LESSONS[chapterIndex]
      : undefined;
  const activeLesson = lessons ? lessonOf(chapterIndex + 1, currentPage) : -1;

  const openChapter = (s: string) => {
    setSlug(s);
    setStartPage(1);
    setCurrentPage(1);
    setView("read");
  };
  const jumpToPage = (p: number) => readerRef.current?.jumpTo(p);

  // Reload or a shared link lands on the same mode and chapter.
  useEffect(() => {
    replaceQuery({
      view: view === "read" ? null : view,
      ch: slug === NCSF_CPT[0].slug ? null : slug,
    });
  }, [view, slug]);
  const openCitation = (s: string, p = 1) => {
    setSlug(s);
    setStartPage(p);
    setCurrentPage(p);
    setFromQuizCitation(true);
    setView("read");
  };

  return (
    <div className="ncsf-study-page space-y-7 [&_.page-description]:max-sm:hidden">
      {heading}
      <div
        className="tab-bar grid grid-cols-3 [&_.tab-button]:flex-col [&_.tab-button]:gap-1.5 [&_.tab-button]:px-1.5 [&_.tab-button]:text-center [&_.tab-button]:leading-tight sm:[&_.tab-button]:flex-row sm:[&_.tab-button]:gap-2 sm:[&_.tab-button]:px-3.5"
        role="group"
        aria-label="Chế độ học"
      >
        <button
          type="button"
          aria-pressed={view === "read"}
          className="tab-button"
          onClick={() => setView("read")}
        >
          <Icon name="book" className="size-4" />
          Đọc giáo trình
        </button>
        <button
          type="button"
          aria-pressed={view === "quiz"}
          className="tab-button"
          onClick={() => {
            setQuizOpened(true);
            setView("quiz");
          }}
        >
          <Icon name="check" className="size-4" />
          Đề cương ôn tập
        </button>
        <button
          type="button"
          aria-pressed={view === "mock"}
          className="tab-button"
          onClick={() => {
            mockRef.current?.reshuffle();
            setMockOpened(true);
            setView("mock");
          }}
        >
          <Icon name="file" className="size-4" />
          Đề thi thử
        </button>
      </div>
      {mockOpened && (
        <section
          hidden={view !== "mock"}
          className="panel min-w-0 p-4 sm:p-5"
          aria-label="Đề thi thử"
        >
          <NcsfMockExams
            apiRef={mockRef}
            progress={progress}
          />
        </section>
      )}
      {quizOpened && (
        <section
          hidden={view !== "quiz"}
          className="panel min-w-0 p-4 sm:p-5"
          aria-label="Đề cương ôn tập"
        >
          <NcsfQuiz
            onOpenPage={openCitation}
            progress={progress}
          />
        </section>
      )}
      {view === "read" && (
        <div className="space-y-4">
          {fromQuizCitation && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate">
                Đáp án và kết quả của bài đang làm vẫn được giữ trong phiên này.
              </p>
              <button
                type="button"
                className="button-primary"
                onClick={() => setView("quiz")}
              >
                Quay lại bài đang làm
              </button>
            </div>
          )}
          <div className="ncsf-reading-grid grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <div className="ncsf-chapter-sidebar space-y-4 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
              <label className="ncsf-chapter-select block lg:hidden">
                <span className="field-label">Chương</span>
                <select
                  value={slug}
                  onChange={(e) => openChapter(e.target.value)}
                  className="min-h-11 w-full px-3 text-sm"
                >
                  <optgroup label="Giáo trình">
                    {CHAPTERS.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Tài liệu gốc (PDF)">
                    {SOURCE_FILES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.title}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              {lessons && (
                <label className="ncsf-lesson-select block lg:hidden">
                  <span className="field-label">Bài trong chương</span>
                  <select
                    value={activeLesson}
                    onChange={(e) => {
                      const lesson = lessons[Number(e.target.value)];
                      if (lesson) jumpToPage(lesson.from);
                    }}
                    className="min-h-11 w-full px-3 text-sm"
                  >
                    {lessons.map((l, i) => (
                      <option key={l.title} value={i}>
                        Bài {i + 1} · {l.title} (trang {l.from})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <nav
                className="ncsf-chapter-nav panel hidden p-2 lg:block"
                aria-label="Chương"
              >
                {[CHAPTERS, SOURCE_FILES].map((group, gi) => (
                  <div key={gi} className={gi ? "mt-2 border-t border-rule pt-2" : undefined}>
                    {gi > 0 && (
                      <h2 className="px-3 pb-1 pt-1 text-xs font-semibold text-slate">
                        Tài liệu gốc (PDF)
                      </h2>
                    )}
                    <ul className="space-y-1">
                      {group.map((c) => (
                        <li key={c.slug}>
                          <button
                            onClick={() => openChapter(c.slug)}
                            aria-current={c.slug === slug ? "page" : undefined}
                            className={`w-full rounded-lg px-3 py-2 text-left text-sm leading-5 ${
                              c.slug === slug
                                ? "bg-cobalt-soft font-semibold text-ink"
                                : "text-ink hover:bg-surface"
                            }`}
                          >
                            {c.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
              {lessons && (
                <section className="ncsf-lesson-panel panel hidden p-3 lg:block" aria-label="Bài trong chương">
                  <h2 className="px-1 text-sm font-semibold text-ink">
                    Bài trong chương
                  </h2>
                  <ul className="mt-2 space-y-1">
                    {lessons.map((l, i) => (
                      <li key={l.title}>
                        <button
                          onClick={() => jumpToPage(l.from)}
                          aria-current={
                            i === activeLesson ? "page" : undefined
                          }
                          className={`w-full rounded-lg px-3 py-2 text-left text-sm leading-5 ${
                            i === activeLesson
                              ? "bg-cobalt-soft font-semibold text-ink"
                              : "text-ink hover:bg-surface"
                          }`}
                        >
                          Bài {i + 1} · {l.title}
                          <span className="block text-xs font-normal text-slate">
                            Từ trang {l.from}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
            <section
              className="panel min-w-0 p-4 sm:p-5"
              aria-label={current.title}
            >
              <h2 className="mb-3 text-base font-semibold text-ink">
                {current.title}
              </h2>
              {chapterIndex >= 0 && chapterIndex < 8 && (
                <NcsfPageCorrections
                  chapter={chapterIndex + 1}
                  page={currentPage}
                />
              )}
              <PdfReader
                key={slug}
                file={`/api/ncsf/${slug}`}
                startPage={startPage}
                apiRef={readerRef}
                onPageChange={setCurrentPage}
              />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
