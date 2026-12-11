"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  NcsfMockExams,
  type NcsfMockExamsHandle,
} from "@/components/NcsfMockExams";
import { NcsfQuiz, type NcsfQuizSessionRequest } from "@/components/NcsfQuiz";
import { NcsfPageCorrections } from "@/components/NcsfCorrections";
import { CasePracticeLibrary } from "@/components/learning/CasePracticeLibrary";
import { LearningDashboard } from "@/components/learning/LearningDashboard";
import { useLearningProgress } from "@/components/learning/useLearningProgress";
import { Icon, PageHeading } from "@/components/WorkspaceUI";
import { NCSF_CPT, NCSF_LESSONS, NCSF_SOURCE, lessonOf } from "@/lib/ncsf-cpt";
import type { LearningDraft } from "@/lib/learning/types";
import type { PdfReaderHandle } from "@/components/PdfReader";
import { LoadingIndicator } from "@/components/LoadingIndicator";

// pdf.js needs browser APIs, so skip SSR.
const PdfReader = dynamic(() => import("@/components/PdfReader"), {
  ssr: false,
});

function LoginForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section
      className="panel grid max-w-5xl overflow-hidden lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]"
      aria-label="Truy cập thư viện NCSF"
    >
      <form
        className="space-y-4 self-start p-5 sm:p-7"
        aria-label="Đăng nhập thư viện NCSF"
        aria-busy={busy}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const res = await fetch("/api/ncsf/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
          }).catch(() => null);
          setBusy(false);
          if (res?.ok) onDone();
          else
            setError(
              res?.status === 401
                ? "Mật khẩu chưa đúng. Kiểm tra chữ hoa, chữ thường rồi nhập lại."
                : "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.",
            );
        }}
      >
        <h2 className="text-base font-semibold text-ink">Đăng nhập để học</h2>
        <p className="text-sm leading-6 text-slate">
          Tài liệu NCSF chỉ dành cho người có quyền truy cập. Nhập mật khẩu để
          tiếp tục.
        </p>
        <div>
          <label htmlFor="ncsf-password" className="field-label">
            Mật khẩu
          </label>
          <div className="relative">
            <input
              id="ncsf-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={busy}
              className="min-h-11 w-full pr-12 pl-3 text-sm"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
            />
            <button
              type="button"
              className="absolute top-0 right-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-lg text-xs font-semibold text-slate hover:text-cobalt"
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              aria-controls="ncsf-password"
              onClick={() => setShowPassword((shown) => !shown)}
            >
              {showPassword ? "Ẩn" : "Hiện"}
            </button>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate">
            Chưa có mật khẩu? Hỏi người đã chia sẻ Kinesis Lab với bạn; mật
            khẩu dùng chung do người quản lý ứng dụng đặt.
          </p>
        </div>
        {error && (
          <p className="alert-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button-primary w-full" disabled={busy}>
          {busy && <Icon name="spinner" className="size-4 animate-spin" />}
          {busy ? "Đang kiểm tra…" : "Đăng nhập"}
        </button>
      </form>
      <div className="border-t border-rule bg-cobalt-soft/40 p-5 sm:p-7 lg:border-l lg:border-t-0">
        <h2 className="text-xl font-semibold tracking-tight text-ink">
          Một chỗ để đọc, ôn và tự kiểm tra.
        </h2>
        <p className="mt-3 max-w-prose text-sm leading-7 text-slate">
          Chọn cách học phù hợp sau khi đăng nhập. Tài liệu và đề thi được mở
          trong thư viện riêng tư.
        </p>
        <dl className="mt-5 divide-y divide-rule text-sm">
          {[
            ["Đọc giáo trình", "Chọn chương, bài và mở trang cần tra cứu."],
            [
              "Đề cương ôn tập",
              "Ôn theo chương, từng bài đề ôn tập và xem lại trang được trích dẫn.",
            ],
            ["Đề thi thử", "Luyện tập với bộ đề trong thư viện."],
            [
              "Tiến độ học",
              "Tiếp tục phiên đang dở và ôn câu đến hạn trên trình duyệt này.",
            ],
          ].map(([title, detail]) => (
            <div key={title} className="py-3 first:pt-0 last:pb-0">
              <dt className="font-semibold text-ink">{title}</dt>
              <dd className="mt-1 leading-6 text-slate">{detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export default function NcsfLibraryPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [sessionError, setSessionError] = useState("");
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/ncsf/session", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: unknown) => {
        if (controller.signal.aborted) return;
        if (
          !data ||
          typeof data !== "object" ||
          !("authed" in data) ||
          typeof data.authed !== "boolean"
        )
          throw new Error("Invalid session response");
        setAuthed(data.authed);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setSessionError(
            "Không kiểm tra được quyền truy cập. Kiểm tra kết nối rồi thử lại.",
          );
      });
    return () => controller.abort();
  }, [sessionCheckAttempt]);
  const logout = async () => {
    setLoggingOut(true);
    setSessionError("");
    try {
      const response = await fetch("/api/ncsf/session", { method: "DELETE" });
      if (!response.ok) throw new Error("Logout failed");
      setAuthed(false);
    } catch {
      setSessionError(
        "Chưa đăng xuất được. Kiểm tra kết nối rồi chọn Đăng xuất lần nữa.",
      );
    } finally {
      setLoggingOut(false);
    }
  };

  const heading = (
    <>
      <PageHeading
        title="Giáo trình NCSF CPT tiếng Việt"
        description="Tài liệu học viên từ NCSF Việt Nam, lưu riêng tư và chỉ mở sau khi đăng nhập."
      >
        <a
          href={NCSF_SOURCE}
          target="_blank"
          rel="noreferrer"
          className="button-secondary"
        >
          Nguồn gốc
          <Icon name="external" className="size-4" />
        </a>
        {authed && (
          <button
            className="button-secondary"
            disabled={loggingOut}
            onClick={logout}
          >
            {loggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
          </button>
        )}
      </PageHeading>
      {authed && sessionError && (
        <p className="alert-error" role="alert">
          {sessionError}
        </p>
      )}
    </>
  );

  if (!authed)
    return (
      <div className="space-y-7">
        {heading}
        {authed === null ? (
          sessionError ? (
            <div className="space-y-3">
              <p className="alert-error" role="alert">
                {sessionError}
              </p>
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setSessionError("");
                  setSessionCheckAttempt((attempt) => attempt + 1);
                }}
              >
                Kiểm tra lại quyền truy cập
              </button>
            </div>
          ) : (
            <div
              className="flex min-h-40 items-center gap-3 text-sm text-slate"
              role="status"
            >
              <LoadingIndicator>Đang kiểm tra quyền truy cập…</LoadingIndicator>
            </div>
          )
        ) : (
          <LoginForm
            onDone={() => {
              setSessionError("");
              setAuthed(true);
            }}
          />
        )}
      </div>
    );
  return (
    <NcsfContent heading={heading} onSessionExpired={() => setAuthed(false)} />
  );
}

function NcsfContent({
  heading,
  onSessionExpired,
}: {
  heading: React.ReactNode;
  onSessionExpired?: () => void;
}) {
  const [view, setView] = useState<"read" | "quiz" | "mock" | "cases" | "progress">(
    "read",
  );
  const [casesOpened, setCasesOpened] = useState(false);
  const [quizOpened, setQuizOpened] = useState(false);
  const [fromQuizCitation, setFromQuizCitation] = useState(false);
  const [mockOpened, setMockOpened] = useState(false);
  const [fromProgress, setFromProgress] = useState(false);
  const [quizSessionRequest, setQuizSessionRequest] =
    useState<NcsfQuizSessionRequest | null>(null);
  const [pendingMockDraft, setPendingMockDraft] =
    useState<LearningDraft | null>(null);
  const requestSeqRef = useRef(0);

  const progress = useLearningProgress();
  const mockRef = useRef<NcsfMockExamsHandle | null>(null);
  const [slug, setSlug] = useState<string>(NCSF_CPT[0].slug);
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
  const openCitation = (s: string, p = 1) => {
    setSlug(s);
    setStartPage(p);
    setCurrentPage(p);
    setFromQuizCitation(true);
    setView("read");
  };

  const openCases = () => {
    setCasesOpened(true);
    setView("cases");
  };

  const handleResumeDraft = (draft: LearningDraft) => {
    setFromProgress(true);
    if (draft.source === "ncsf-mock") {
      setMockOpened(true);
      setPendingMockDraft(draft);
      setView("mock");
      return;
    }
    requestSeqRef.current += 1;
    setQuizSessionRequest({
      id: requestSeqRef.current,
      kind: "resume-draft",
      draft,
    });
    setQuizOpened(true);
    setView("quiz");
  };

  const handleStartDueReview = () => {
    requestSeqRef.current += 1;
    setFromProgress(true);
    setQuizSessionRequest({
      id: requestSeqRef.current,
      kind: "due-review",
    });
    setQuizOpened(true);
    setView("quiz");
  };

  const handleStartDomainStudy = (domain: string) => {
    requestSeqRef.current += 1;
    setFromProgress(true);
    setQuizSessionRequest({
      id: requestSeqRef.current,
      kind: "domain-study",
      domain,
    });
    setQuizOpened(true);
    setView("quiz");
  };

  return (
    <div className="ncsf-study-page space-y-7 [&_.page-description]:max-sm:hidden">
      {heading}
      <div
        className="tab-bar flex-nowrap overflow-x-auto sm:flex-wrap [&_.tab-button]:shrink-0 [&_.tab-button]:whitespace-nowrap [&_.tab-button]:px-3.5"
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
          <Icon name="clock" className="size-4" />
          Đề thi thử
        </button>
        <button
          type="button"
          aria-pressed={view === "cases"}
          className="tab-button"
          onClick={openCases}
        >
          <Icon name="activity" className="size-4" />
          Luyện tình huống
        </button>
        <button
          type="button"
          aria-pressed={view === "progress"}
          className="tab-button"
          onClick={() => setView("progress")}
        >
          <Icon name="target" className="size-4" />
          Tiến độ học
        </button>
      </div>
      {view === "progress" && (
        <LearningDashboard
          progress={progress}
          readingBookmark={{
            slug,
            chapterTitle: current.title,
            page: currentPage,
          }}
          onOpenCases={openCases}
          onResumeDraft={handleResumeDraft}
          onStartDueReview={handleStartDueReview}
          onStartDomainStudy={handleStartDomainStudy}
          onResumeReading={() => {
            setStartPage(currentPage);
            setView("read");
          }}
        />
      )}
      {casesOpened && (
        <div hidden={view !== "cases"}>
          <CasePracticeLibrary
            attempts={progress.submissions.filter((attempt) => attempt.source === "pt-case")}
            onSubmit={progress.submitAttempt}
          />
        </div>
      )}
      {mockOpened && (
        <section
          hidden={view !== "mock"}
          className="panel min-w-0 p-4 sm:p-5"
          aria-label="Đề thi thử"
        >
          <NcsfMockExams
            apiRef={mockRef}
            progress={progress}
            pendingDraft={pendingMockDraft}
            onDraftConsumed={() => setPendingMockDraft(null)}
            onBackToProgress={
              fromProgress ? () => setView("progress") : undefined
            }
            onSessionExpired={onSessionExpired}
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
            onSessionExpired={onSessionExpired}
            progress={progress}
            sessionRequest={quizSessionRequest}
            onBackToProgress={
              fromProgress ? () => setView("progress") : undefined
            }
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
                  {NCSF_CPT.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <nav
                className="ncsf-chapter-nav panel hidden p-2 lg:block"
                aria-label="Chương"
              >
                <ul className="space-y-1">
                  {NCSF_CPT.map((c) => (
                    <li key={c.slug}>
                      <button
                        onClick={() => openChapter(c.slug)}
                        aria-current={c.slug === slug ? "page" : undefined}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm leading-5 ${
                          c.slug === slug
                            ? "bg-cobalt-soft font-semibold text-cobalt"
                            : "text-ink hover:bg-surface"
                        }`}
                      >
                        {c.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
              {lessons && (
                <section className="panel p-3" aria-label="Bài trong chương">
                  <h2 className="px-1 text-sm font-semibold text-ink">
                    Bài trong chương
                  </h2>
                  <label className="ncsf-lesson-select mt-2 block lg:hidden">
                    <span className="sr-only">Chọn bài</span>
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
                  <ul className="ncsf-lesson-list mt-2 hidden space-y-1 lg:block">
                    {lessons.map((l, i) => (
                      <li key={l.title}>
                        <button
                          onClick={() => jumpToPage(l.from)}
                          aria-current={
                            i === activeLesson ? "page" : undefined
                          }
                          className={`w-full rounded-lg px-3 py-2 text-left text-sm leading-5 ${
                            i === activeLesson
                              ? "bg-cobalt-soft font-semibold text-cobalt"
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
