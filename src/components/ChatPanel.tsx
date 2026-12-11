"use client";

import { ClinicalEvidencePanel } from "./ClinicalEvidencePanel";
import { ASSISTANT_EVIDENCE } from "@/lib/clinical/evidence-assessment";
import type { EvidenceIndexEntry } from "@/lib/clinical/evidence-registry";
import { answerCitationsFromEvidence, type ChatAnswerCitation } from "@/lib/chat/answer-citations";
import { readNdjson } from "@/lib/ai/stream-events";
import { isNearStudyBottom } from "@/lib/chat/study-scroll";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  ANATOMY_REGIONS,
  detectRegionsInText,
  matchClientIssuesToRegions,
  type AnatomyRegionId,
} from "@/lib/clinical/anatomy-atlas";
import { NO_SAFETY_WARNINGS, safetyNotes } from "@/lib/clinical/safety";
import type { ChatMessage, ChatSourceStatus, Client, PubMedPaper, RagHit } from "@/lib/types";
import { JointDiagramSvg } from "./JointDiagramSvg";
import { MarkdownAnswer } from "./MarkdownAnswer";
import { Icon } from "./WorkspaceUI";

const REGION_CHIP: Record<AnatomyRegionId, string> = {
  cervical: "Cổ",
  shoulder: "Vai",
  thoracic_core: "Ngực / Core",
  lumbar: "Thắt lưng",
  hip_pelvis: "Háng",
  thigh_hamstring: "Đùi",
  knee: "Gối",
  ankle_foot: "Cổ chân",
};

const DRAFT_STARTERS = [
  {
    label: "Phân tích bài tập",
    prompt: "Tôi muốn phân tích một bài tập. Hãy hỏi tôi tên bài, mục tiêu và cách thực hiện, rồi giúp tôi đối chiếu cơ sinh học với nguồn phù hợp.",
  },
  {
    label: "Chuẩn bị tư vấn",
    prompt: "Tôi muốn chuẩn bị một buổi tư vấn cho học viên. Hãy giúp tôi xác định thông tin còn thiếu trong hồ sơ và các câu hỏi cần làm rõ trước khi trao đổi về tập luyện.",
  },
  {
    label: "Đọc hiểu y văn",
    prompt: "Tôi muốn đọc hiểu một tài liệu khoa học. Hãy hỏi tôi tài liệu hoặc đoạn trích cần đọc, rồi giúp tôi phân biệt kết quả, phạm vi áp dụng và giới hạn của nguồn.",
  },
];

export function ChatPanel({
  clientId: lockedClientId,
  initialClientId,
  placeholder = "Nhập tình huống lâm sàng, triệu chứng đau cơ học, chỉ số xét nghiệm hoặc bài tập cần kiểm tra...",
  initialPrompt,
  draftRequest,
  onClose,
}: {
  /** Set when the panel lives in the app-shell drawer; renders a close button. */
  onClose?: () => void;
  clientId?: string;
  initialClientId?: string;
  placeholder?: string;
  initialPrompt?: string;
  draftRequest?: { id: string; text: string };
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedId, setSelectedId] = useState<string>(
    lockedClientId ?? initialClientId ?? "",
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState(initialPrompt ?? "");
  const [busy, setBusy] = useState(false);
  const [rag, setRag] = useState<RagHit[]>([]);
  const [pubmed, setPubmed] = useState<PubMedPaper[]>([]);
  const [curated, setCurated] = useState<EvidenceIndexEntry[]>([]);
  const [sourceStatus, setSourceStatus] = useState<ChatSourceStatus | null>(null);
  const [notice, setNotice] = useState("");
  const [model, setModel] = useState("");
  const [error, setError] = useState("");
  const [visualRegionId, setVisualRegionId] = useState<AnatomyRegionId | null>(
    null,
  );
  const scroller = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const composerId = useId();
  const [clientsLoading, setClientsLoading] = useState(true);
  const [clientsError, setClientsError] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const inFlight = useRef(false);
  const followLatest = useRef(true);
  const [newContent, setNewContent] = useState(false);
  const appliedDraftRequest = useRef<string | null>(null);

  useEffect(() => {
    if (!draftRequest || appliedDraftRequest.current === draftRequest.id) return;
    appliedDraftRequest.current = draftRequest.id;
    setInput(current => current.trim() ? `${current}\n\n${draftRequest.text}` : draftRequest.text);
    composer.current?.focus();
  }, [draftRequest]);

  useEffect(() => {
    if (followLatest.current) {
      scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
    }
  }, [messages]);

  useEffect(() => () => { requestRef.current?.abort(); }, []);

  useEffect(() => {
    let ignore = false;
    fetch("/api/clients")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (ignore) return;
        if (!ok) throw new Error("clients");
        setClients(data.clients ?? []);
      })
      .catch(() => {
        if (!ignore) setClientsError(true);
      })
      .finally(() => {
        if (!ignore) setClientsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const activeClient =
    clients.find((c) => c.id === (lockedClientId ?? selectedId)) ?? null;
  const activeSafety = activeClient
    ? safetyNotes(activeClient).split("\n")
    : [];

  // Determine the most relevant visual diagram for the current consultation context
  const conversationText = [input, ...messages.map((m) => m.content)].join(" ");
  const detectedFromText = detectRegionsInText(conversationText);
  const clientAlerts = matchClientIssuesToRegions(activeClient);
  const firstClientRegionId = Object.keys(clientAlerts)[0] as
    AnatomyRegionId | undefined;

  const effectiveRegionId: AnatomyRegionId | null =
    visualRegionId ?? detectedFromText[0]?.id ?? firstClientRegionId ?? null;

  const activeVisualRegion = effectiveRegionId
    ? (ANATOMY_REGIONS.find((r) => r.id === effectiveRegionId) ?? null)
    : null;

  function resetConversation() {
    followLatest.current = true;
    setNewContent(false);
    setMessages([]);
    setInput("");
    setRag([]);
    setPubmed([]);
    setCurated([]);
    setSourceStatus(null);
    setNotice("");
    setModel("");
    setError("");
    setVisualRegionId(null);
    composer.current?.focus();
  }

  async function sendText(rawText: string) {
    const text = rawText.trim();
    if (!text || inFlight.current) return;
    inFlight.current = true;
    followLatest.current = true;
    setNewContent(false);
    const failedTurn = messages
      .map((message) => message.role)
      .lastIndexOf("user");
    const history =
      error && failedTurn >= 0 ? messages.slice(0, failedTurn) : messages;
    const next = [
      ...history.filter((message) => message.content.trim()),
      { role: "user" as const, content: text },
    ];
    setMessages([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    setError("");
    setRag([]);
    setPubmed([]);
    setCurated([]);
    setSourceStatus(null);
    setNotice("");
    setModel("");
    const controller = new AbortController();
    requestRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: next.slice(-11).map(({ role, content }) => ({ role, content })),
          clientId: (lockedClientId ?? selectedId) || undefined,
        }),
      });
      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error ?? "Chưa kết nối được phiên tư vấn. Vui lòng thử lại.");
      }
      let assistant = "";
      let complete = false;
      let streamError = false;
      let nextCitations: ChatAnswerCitation[] = [];
      for await (const evt of readNdjson<{
            type: string;
            text?: string;
            model?: string;
            rag?: RagHit[];
            pubmed?: PubMedPaper[];
            curated?: EvidenceIndexEntry[];
            sourceStatus?: ChatSourceStatus;
            error?: string;
          }>(res.body)) {
          if (evt.type === "meta") {
            setRag(evt.rag ?? []);
            setPubmed(evt.pubmed ?? []);
            setModel(evt.model ?? "");
            setCurated(evt.curated ?? []);
            nextCitations = answerCitationsFromEvidence(evt.curated ?? []);
            setSourceStatus(evt.sourceStatus ?? null);
          } else if (evt.type === "token") {
            assistant += evt.text ?? "";
            setMessages([...next, { role: "assistant", content: assistant, citations: nextCitations }]);
            if (!followLatest.current) setNewContent(true);
          } else if (evt.type === "error") {
            streamError = true;
            setError(evt.error ?? "Lỗi xử lý");
          } else if (evt.type === "warning") {
            setNotice(current => [current, evt.text].filter(Boolean).join(" "));
          } else if (evt.type === "done") {
            complete = true;
          }
      }
      if (!complete && !streamError) throw new Error("Kết nối bị gián đoạn; câu trả lời có thể chưa đầy đủ. Vui lòng thử lại.");
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Không gửi được câu hỏi");
    } finally {
      inFlight.current = false;
      requestRef.current = null;
      setBusy(false);
    }
  }

  const evidence = (
    <div className="px-5 pt-4"><ClinicalEvidencePanel evidence={ASSISTANT_EVIDENCE} title="Nguồn, phạm vi và giới hạn trợ lý" /></div>
  );

  return (
    <section
      className={`consultation-panel flex flex-col ${onClose ? "h-full overflow-y-auto overscroll-contain" : "panel overflow-hidden"}`}
      aria-label="Phiên tư vấn chuyên môn"
    >
      <div className="border-b border-rule px-5 py-4 sm:px-6">
        <div className={`flex items-center justify-between gap-3 ${onClose ? "" : "flex-wrap"}`}>
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-cobalt-soft text-cobalt">
              <Icon name="message" className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {lockedClientId ? "Tư vấn theo hồ sơ" : "Hỏi nhanh"}
              </h2>
              <p className="mt-0.5 text-xs text-slate">
                Nguồn theo chủ đề · Cần kiểm tra từng câu trả lời
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={resetConversation}
              className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-slate hover:text-cobalt disabled:opacity-50"
            >
              <Icon name="refresh" className="size-3.5" />
              Phiên mới
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng khung hỏi"
              className="ml-auto inline-flex size-11 items-center justify-center rounded-lg text-slate hover:bg-surface hover:text-ink"
            >
              <Icon name="close" className="size-5" />
            </button>
          )}
        </div>
        {!lockedClientId && (
          <div className="mt-4">
            <label className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:gap-3">
              <span className="flex shrink-0 items-center gap-2 font-medium text-slate">
                <Icon name="users" className="size-4" />
                Hồ sơ học viên
              </span>
              <select
                aria-label="Chọn hồ sơ học viên"
                value={selectedId}
                disabled={clientsLoading || busy}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  resetConversation();
                }}
                className="min-h-10 w-full min-w-0 flex-1 px-2.5 py-2 text-xs font-medium text-ink"
              >
                <option value="">
                  {clientsLoading
                    ? "Đang tải hồ sơ…"
                    : "Tra cứu chung · Không gắn hồ sơ"}
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.age ?? "?"} tuổi)
                  </option>
                ))}
              </select>
            </label>
            {clientsError && (
              <p className="mt-2 text-xs text-crimson" role="status">
                Chưa tải được hồ sơ.{" "}
                <Link href="/clients" className="underline underline-offset-2">
                  Mở trang Học viên để thử lại
                </Link>
                .
              </p>
            )}
          </div>
        )}
      </div>

      {evidence}

      {/* The record header already says when there are no warnings; only point to real ones. */}
      {activeClient && lockedClientId && !(activeSafety.length === 1 && activeSafety[0] === NO_SAFETY_WARNINGS) && (
        <p className="flex flex-wrap items-center gap-x-2 border-b border-rule px-5 py-3 text-xs leading-5 text-slate sm:px-6">
          <Icon name="shield" className="size-4 shrink-0" />
          {`${activeSafety.length} lưu ý an toàn trong hồ sơ.`}
          <a href="#client-safety" className="inline-flex min-h-11 items-center font-medium text-cobalt underline underline-offset-2">
            Xem lưu ý
          </a>
        </p>
      )}

      {activeClient && !lockedClientId && (
        <div className="border-b border-caution/20 bg-caution-soft/60 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <h3 className="flex items-center gap-2 font-semibold text-caution">
              <Icon name="shield" className="size-4" />
              Lưu ý trước khi tập · {activeClient.name}
            </h3>
            <Link
              href={`/clients/${activeClient.id}`}
              className="inline-flex min-h-8 items-center gap-1 font-medium text-cobalt"
            >
              Xem hồ sơ
              <Icon name="arrow-right" className="size-3.5" />
            </Link>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-6 text-ink">
            {activeSafety.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="consultation-reference border-b border-rule px-5 sm:px-6">
        <summary className="py-3 text-xs font-semibold text-cobalt">
          Tham chiếu giải phẫu
          {activeVisualRegion && <span className="font-normal"> · {activeVisualRegion.name}</span>}
        </summary>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <p className="text-xs text-slate">Chọn vùng để mở sơ đồ tham khảo.</p>
          <Link
            href="/atlas"
            className="inline-flex min-h-7 items-center gap-1 text-[11px] font-medium text-cobalt"
          >
            Atlas
            <Icon name="external" className="size-3" />
          </Link>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ANATOMY_REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={activeVisualRegion?.id === r.id}
              onClick={() =>
                setVisualRegionId(visualRegionId === r.id ? null : r.id)
              }
              className={`min-h-11 min-w-11 rounded-lg border px-3 text-xs font-medium transition-colors ${activeVisualRegion?.id === r.id ? "border-cobalt bg-cobalt-soft text-cobalt" : "border-rule bg-sheet text-slate hover:border-cobalt/40 hover:text-cobalt"}`}
            >
              {REGION_CHIP[r.id]}
            </button>
          ))}
        </div>
        {activeVisualRegion && (
          <details
            key={activeVisualRegion.id}
            className="my-3 rounded-xl border border-rule bg-canvas px-3.5"
          >
            <summary className="py-3 text-xs font-medium text-cobalt">
              Xem sơ đồ · {activeVisualRegion.name}
            </summary>
            <div className="space-y-3 pb-3">
              <JointDiagramSvg regionId={activeVisualRegion.id} />
              <p className="text-xs leading-6 text-slate">
                {activeVisualRegion.biomechanicsKey}
              </p>
            </div>
          </details>
        )}
        <div className="h-3" />
      </details>

      <div
        ref={scroller}
        role="log"
        aria-label="Nội dung phiên tư vấn"
        aria-busy={busy}
        tabIndex={-1}
        onScroll={(event) => {
          followLatest.current = isNearStudyBottom(event.currentTarget);
          if (followLatest.current) setNewContent(false);
        }}
        className={`flex-1 space-y-5 overflow-y-auto px-5 py-2 sm:px-6 ${messages.length > 0 ? `${onClose ? "min-h-60" : "max-h-[62dvh] min-h-[320px]"} py-6` : ""}`}
      >
        {messages.map((m, idx) =>
          m.role === "assistant" && !m.content && !busy ? null : (
            <article
              key={`${m.role}-${idx}`}
              className={`[overflow-wrap:anywhere] ${m.role === "user" ? "ml-auto max-w-[92%] rounded-2xl rounded-tr-sm border border-cobalt/10 bg-cobalt-soft px-4 py-3.5" : "rounded-xl py-2"}`}
            >
              <div className="mb-2 flex items-center gap-2 text-xs">
                <span
                  className={`flex size-6 items-center justify-center rounded-md text-[11px] font-semibold ${m.role === "user" ? "bg-cobalt/10 text-cobalt" : "bg-cleared-soft text-ink"}`}
                >
                  {m.role === "user" ? (
                    "PT"
                  ) : (
                    <Icon name="activity" className="size-3.5" />
                  )}
                </span>
                <span className="font-semibold text-ink">
                  {m.role === "user"
                    ? "Câu hỏi của bạn"
                    : "Phân tích lâm sàng & vận động"}
                </span>
              </div>
              {m.role === "assistant" && m.content ? (
                <MarkdownAnswer text={m.content} citations={m.citations} streaming={busy && idx === messages.length - 1} className="text-sm" />
              ) : (
                <div className="whitespace-pre-wrap text-sm leading-7 text-ink">
                  {m.content ||
                    (busy ? (
                      <span className="inline-flex items-center gap-2 text-xs text-slate">
                        <Icon name="spinner" className="size-4 animate-spin" />
                        Đang đối chiếu y văn và hồ sơ…
                      </span>
                    ) : (
                      ""
                    ))}
                </div>
              )}
            </article>
          ),
        )}
      </div>
      {newContent && (
        <div className="flex justify-center px-5 py-2">
          <button
            type="button"
            className="button-secondary catch-up-button"
            onClick={() => {
              followLatest.current = true;
              scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
              setNewContent(false);
              scroller.current?.focus({ preventScroll: true });
            }}
          >
            <Icon name="chevron-down" className="size-4" />
            Đến nội dung mới nhất
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="alert-error mx-5 my-3 sm:mx-6">
          <p className="flex items-center gap-2 font-semibold">
            <Icon name="alert" className="size-4" />
            Chưa thể hoàn tất phân tích
          </p>
          <p className="mt-1 text-xs">{error}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const lastIndex = messages.map((m) => m.role).lastIndexOf("user");
              const last = messages[lastIndex];
              if (last) {
                setInput(last.content);
                setMessages(messages.slice(0, lastIndex));
                setRag([]);
                setPubmed([]);
                setCurated([]);
                setSourceStatus(null);
                setNotice("");
                setModel("");
                setError("");
                composer.current?.focus();
              }
            }}
            className="mt-2 min-h-9 text-xs font-semibold underline underline-offset-4"
          >
            Đưa câu hỏi về ô nhập để thử lại
          </button>
        </div>
      )}

      {notice && <p role="status" className="mx-5 my-2 text-xs leading-5 text-caution sm:mx-6">{notice}</p>}
      {sourceStatus && (
        <div className="mx-5 my-3 rounded-lg border border-rule bg-canvas px-3 py-2 text-xs leading-5 text-slate sm:mx-6">
          <p className="font-medium text-ink">Phạm vi nguồn trong lượt trả lời này</p>
          <p>{sourceStatus.rag.message}</p>
          <p>{sourceStatus.pubmed.message}</p>
        </div>
      )}
      {(rag.length > 0 || pubmed.length > 0 || curated.length > 0) && (
        <details className="mx-5 my-3 rounded-xl border border-rule bg-canvas px-4 text-xs sm:mx-6">
          <summary className="py-3 font-semibold text-ink">
            Nguồn tham chiếu · {rag.length + pubmed.length + curated.length} mục
          </summary>
          <div className="grid max-h-60 gap-2 overflow-y-auto pb-4 sm:grid-cols-2">
            {rag.map((h) => (
              <div
                key={h.id}
                className="rounded-lg border border-rule bg-sheet p-3"
              >
                <p className="mb-1 break-all font-mono text-[11px] text-slate">RAG:{h.id}</p>
                <p className="font-medium text-ink">
                  {h.url ? <a href={h.url} target="_blank" rel="noreferrer" className="text-cobalt underline underline-offset-2">{h.title} ↗</a> : h.title}
                  {h.page != null ? ` · Trang ${h.page}` : ""}
                </p>
                <p className="mt-1 text-[11px] leading-5 text-slate">{h.chapter} · {h.year} · {h.licenseUrl ? <a href={h.licenseUrl} target="_blank" rel="noreferrer" className="underline">{h.license}</a> : h.license}</p>
                {h.authors?.length ? <p className="mt-1 text-xs leading-5 text-slate">{h.authors.length > 3 ? `${h.authors.slice(0, 3).join(", ")} et al.` : h.authors.join(", ")}</p> : null}
                <p className="mt-1 line-clamp-2 leading-5 text-slate">
                  {h.content}
                </p>
                {h.checkedAt && <p className="mt-1 text-xs text-slate">Nguồn kiểm tra {h.checkedAt} · Đoạn toàn văn, chưa xác nhận từng câu trả lời AI.</p>}
              </div>
            ))}
            {curated.map(item => (
              <div key={item.id} className="min-w-0 rounded-lg border border-rule bg-sheet p-3">
                <p className="mb-2 break-all font-mono text-[11px] text-slate">APP:{item.id}</p>
                <ClinicalEvidencePanel evidence={item.evidence} title={item.label} />
              </div>
            ))}
            {pubmed.map((p) => (
              <a
                key={p.pmid}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="block rounded-lg border border-rule bg-sheet p-3 hover:border-cobalt"
              >
                <span className="flex items-center justify-between gap-2 font-mono text-[11px] text-cobalt">
                  PMID {p.pmid} · {p.year}
                  <Icon name="external" className="size-3" />
                </span>
                <p className="mt-1 line-clamp-2 font-medium leading-5 text-ink">
                  {p.title}
                </p>
              </a>
            ))}
          </div>
        </details>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendText(input);
        }}
        className="mt-auto border-t border-rule bg-canvas/50 px-4 py-4 sm:px-5"
      >
        <label htmlFor={composerId} className="mb-2 block text-xs font-semibold text-ink">
          Nội dung câu hỏi chuyên môn
        </label>
        <div className="chat-composer overflow-hidden rounded-xl border border-rule-strong bg-sheet p-3 transition-shadow">
          <textarea
            ref={composer}
            id={composerId}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                // Phone keyboards have no Shift+Enter: Enter adds a line, the button sends.
                !window.matchMedia("(pointer: coarse)").matches
              ) {
                e.preventDefault();
                void sendText(input);
              }
            }}
            rows={3}
            placeholder={placeholder}
            className="block w-full resize-y px-1 py-1 text-[13px] leading-6"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
            <span className="text-xs leading-5 text-slate pointer-coarse:hidden">
              Enter để gửi <span className="mx-1">·</span> Shift + Enter xuống
              dòng
            </span>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="button-primary ml-auto"
            >
              <Icon
                name={busy ? "spinner" : "send"}
                className={`size-4 ${busy ? "animate-spin" : ""}`}
              />
              {busy ? "Đang trả lời…" : "Gửi câu hỏi"}
            </button>
          </div>
        </div>
        <p className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-xs leading-5 text-slate">
          <span>Luôn đối chiếu kết quả với đánh giá trực tiếp học viên.</span>
          {model && (
            <span className="max-w-full truncate font-mono" title={model}>
              {model}
            </span>
          )}
        </p>
        {messages.length === 0 && !input.trim() && (
          <div className="mt-4">
            <p className="text-xs leading-6 text-slate">Hoặc chọn gợi ý để soạn bản nháp; bạn có thể sửa trước khi gửi.</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Gợi ý soạn câu hỏi">
              {DRAFT_STARTERS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  className="button-secondary px-3 text-left"
                  onClick={() => {
                    setInput(starter.prompt);
                    composer.current?.focus();
                  }}
                >
                  {starter.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
