"use client";

import Link from "next/link";
import { ClinicalEvidencePanel } from "@/components/ClinicalEvidencePanel";
import {
  SCREENING_EVIDENCE,
  MEDICATION_EVIDENCE,
  LAB_EVIDENCE,
} from "@/lib/clinical/evidence-assessment";
import { normalizeLabExtraction } from "@/lib/clinical/lab-extraction";
import { compressImageForUpload, MAX_UPLOAD_BYTES } from "@/lib/image-compress";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ClientTrainingWorkspace } from "@/components/training/ClientTrainingWorkspace";
import { TrainingLog } from "@/components/training/TrainingLog";
import { BodyMapExplorer } from "@/components/BodyMapExplorer";
import { ChatPanel } from "@/components/ChatPanel";
import { RomAssessment } from "@/components/RomAssessment";
import { EmptyState, Icon } from "@/components/WorkspaceUI";
import { NO_TRAINING_LEVEL, STATUS_LABELS, clientMeta, clientStatus } from "@/components/ClientRecordCard";
import { useLeaveGuard } from "@/lib/use-leave-guard";
import { matchClientIssuesToRegions } from "@/lib/clinical/anatomy-atlas";
import { NO_SAFETY_WARNINGS, PARQ_ITEMS, safetyNotes } from "@/lib/clinical/safety";
import type { BiomarkerRecord, Client } from "@/lib/types";

type Tab =
  | "overview"
  | "program"
  | "workouts"
  | "progress"
  | "ban-do"
  | "ho-so"
  | "co-do"
  | "bien-do"
  | "xet-nghiem"
  | "chat"
  | "training";

const FIELD_LABELS: Record<string, string> = {
  name: "Tên bệnh lý / thuốc",
  since: "Thời điểm phát hiện",
  dose: "Liều dùng và thời gian uống",
  region: "Vùng khớp / cột sống",
  painTriggers: "Cử động gây đau",
  safeRom: "Biên độ và bài tập thay thế an toàn",
  notes: "Ghi chú lâm sàng",
};

export default function ClientDetailPage() {
  return (
    <Suspense
      fallback={
        <p className="panel p-6 text-sm text-slate" role="status">
          Đang mở hồ sơ…
        </p>
      }
    >
      <ClientDetailRoute />
    </Suspense>
  );
}

function ClientDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <ClientDetailPageInner key={id} id={id} />;
}

function ClientDetailPageInner({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const requestedTab = searchParams.get("tab");
  const tab: Tab = [
    "overview",
    "program",
    "workouts",
    "progress",
    "ban-do",
    "ho-so",
    "co-do",
    "bien-do",
    "xet-nghiem",
    "chat",
    "training",
  ].includes(requestedTab ?? "")
    ? (requestedTab as Tab)
    : "overview";
  function setTab(nextTab: Tab) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", nextTab);
    if (nextTab !== "training") next.delete("exercise");
    router.push(`/clients/${encodeURIComponent(id)}?${next}`, {
      scroll: false,
    });
  }
  const [client, setClient] = useState<Client | null>(null);
  const [biomarkers, setBiomarkers] = useState<BiomarkerRecord[]>([]);
  const [chatRequest, setChatRequest] = useState<{ id: string; text: string } | undefined>();
  const chatRequestNumber = useRef(0);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingClient, setDeletingClient] = useState(false);
  const [deleteClientError, setDeleteClientError] = useState("");
  const loadRequest = useRef<AbortController | null>(null);

  async function deleteCurrentClient() {
    if (deletingClient) return;
    setDeletingClient(true);
    setDeleteClientError("");
    try {
      const res = await fetch(`/api/clients/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Không xóa được hồ sơ");
      }
      router.push("/clients");
    } catch (e) {
      setDeleteClientError(
        e instanceof Error
          ? e.message
          : "Không xóa được hồ sơ. Kiểm tra kết nối và thử lại.",
      );
      setDeletingClient(false);
    }
  }

  const load = useCallback(() => {
    loadRequest.current?.abort();
    const controller = new AbortController();
    loadRequest.current = controller;
    return fetch(`/api/clients/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (controller.signal.aborted) return false;
        if (res.status === 404) {
          setClient(null);
          setNotFound(true);
          setLoadError("Không tìm thấy học viên. Hồ sơ có thể đã được xóa.");
          return false;
        }
        const data = await res.json();
        if (controller.signal.aborted) return false;
        if (!res.ok || !data.client) throw new Error("Không tải được hồ sơ");
        setClient(data.client);
        setBiomarkers(data.biomarkers ?? []);
        setLoadError("");
        setNotFound(false);
        return true;
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setLoadError("Không tải được hồ sơ. Kiểm tra kết nối và thử tải lại.");
        return false;
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    void load();
    return () => loadRequest.current?.abort();
  }, [load]);

  function retryLoad() {
    setLoading(true);
    setLoadError("");
    return load();
  }

  async function save(patch: Partial<Client>) {
    if (!client || saving) return;
    setSaving(true);
    setError("");
    setSavedToast("");
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Không lưu được");
      else {
        setClient(data.client);
        setSavedToast("Đã lưu cập nhật hồ sơ");
      }
    } catch {
      setError("Không thể lưu hồ sơ. Kiểm tra kết nối và thử lại.");
    } finally {
      setSaving(false);
    }
  }

  if (!client && notFound) {
    return (
      <EmptyState
        icon="users"
        title="Không tìm thấy hồ sơ"
        action={
          <Link href="/clients" className="button-secondary">
            Về danh sách học viên
          </Link>
        }
      >
        Hồ sơ có thể đã bị xóa hoặc đường dẫn không đúng.
      </EmptyState>
    );
  }

  if (!client) {
    return (
      <div className="panel p-8 text-center text-sm text-slate" role="status">
        <Icon
          name={loadError ? "alert" : "spinner"}
          className={`mx-auto mb-4 size-6 ${loadError ? "text-crimson" : "animate-spin text-cobalt"}`}
        />
        <p>{loadError || "Đang mở hồ sơ học viên…"}</p>
        {loadError && (
          <button type="button" className="button-primary mt-5" disabled={loading} onClick={retryLoad}>
            {loading ? "Đang tải hồ sơ…" : "Thử tải lại"}
          </button>
        )}
        {loadError && (
          <Link href="/clients" className="button-secondary mt-5 ml-2">
            Về danh sách học viên
          </Link>
        )}
      </div>
    );
  }

  const autoWarnings = safetyNotes(client).split("\n");
  const hasWarnings = !(autoWarnings.length === 1 && autoWarnings[0] === NO_SAFETY_WARNINGS);
  const status = clientStatus(client);
  const romRecords = biomarkers.filter((b) => b.kind === "rom");
  const labRecords = biomarkers.filter((b) => b.kind !== "rom");
  const regionAlertsCount = Object.keys(
    matchClientIssuesToRegions(client),
  ).length;

  const clinicalTabs: { id: Tab; label: string; badge?: number }[] = [
    {
      id: "ban-do",
      label: "Bản đồ điểm đau",
      badge: regionAlertsCount,
    },
    { id: "ho-so", label: "Hồ sơ lâm sàng" },
    {
      id: "co-do",
      label: "Bảng kiểm trước tập",
      badge: Object.values(client.red_flags?.parq ?? {}).filter(
        (v) => v === true,
      ).length,
    },
    { id: "bien-do", label: "Biên độ khớp", badge: romRecords.length },
    {
      id: "xet-nghiem",
      label: "Xét nghiệm & InBody",
      badge: labRecords.length,
    },
  ];

  const clinicalActive = clinicalTabs.some(t => t.id === tab);
  // The legacy training log is opened from Tiến triển, so that tab stays selected.
  const primaryTab: Tab = clinicalActive ? "ho-so" : tab === "training" ? "progress" : tab;
  const primaryTabs: { id: Tab; label: string; short?: string }[] = [
    { id: "overview", label: "Tổng quan" },
    { id: "program", label: "Giáo án" },
    { id: "workouts", label: "Buổi tập & lịch sử", short: "Buổi tập" },
    { id: "progress", label: "Tiến triển" },
    { id: "ho-so", label: "Hồ sơ & đánh giá", short: "Hồ sơ" },
    { id: "chat", label: "Tư vấn" },
  ];

  return (
    <div className="client-detail-workspace min-w-0 space-y-4 sm:space-y-6">
      <Link
        href="/clients"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate hover:text-cobalt"
      >
        <Icon name="arrow-left" className="size-4" />
        Danh sách học viên
      </Link>
      <div className="panel p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 wrap-anywhere">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {client.name}
            </h1>
            <p className="mt-1 text-sm text-slate">
              {clientMeta(client)} · {client.training_level || NO_TRAINING_LEVEL}
            </p>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-ink"><span className="font-semibold">Mục tiêu: </span>{client.goals || "Chưa ghi mục tiêu"}</p>
          </div>
          <div
            className="flex flex-wrap items-center gap-2 text-xs"
            aria-live="polite"
          >
            {saving && (
              <span className="font-medium text-cobalt">Đang lưu...</span>
            )}
            {savedToast && (
              <span className="rounded bg-cleared-soft px-2.5 py-1 font-medium text-ink">
                {savedToast}
              </span>
            )}
          </div>
        </div>

        <div id="client-safety" className="mt-4 scroll-mt-4 sm:mt-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`flex w-fit max-w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${status.className}`}>
              <Icon name={status.icon} className="size-3.5" />
              {status.label}
            </span>
            {!status.screeningComplete && status.level !== "incomplete" && (
              <span className="text-xs text-slate">{STATUS_LABELS.incomplete}</span>
            )}
            {!status.screeningComplete && (
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-cobalt hover:underline"
                onClick={() => setTab("co-do")}
              >
                Hoàn tất bảng kiểm trước tập
                <Icon name="arrow-right" className="size-3.5" />
              </button>
            )}
          </div>
          {hasWarnings ? (
            <div className="mt-3 rounded-xl border border-caution/25 bg-caution-soft/60 p-4">
              <h2 className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Icon name="shield" className="size-4" />
                Lưu ý an toàn & điều chỉnh tải
              </h2>
              <ul className="mt-1.5 space-y-1 wrap-anywhere text-sm leading-6 text-ink sm:text-xs sm:leading-5">
                {autoWarnings.map((w) => (
                  <li key={w}>• {w}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-2 text-xs leading-5 text-slate">{autoWarnings[0]}</p>
          )}
        </div>
      </div>

      {error ? (
        <p className="alert-error" role="alert">{error}</p>
      ) : null}
      {loadError ? (
        <div className="alert-error" role="alert">
          <p>{loadError}</p>
          <button type="button" className="button-secondary mt-3" disabled={loading || saving} onClick={retryLoad}>
            {loading ? "Đang tải hồ sơ…" : "Thử tải lại hồ sơ"}
          </button>
        </div>
      ) : null}

      <PinnedRecordTabs name={client.name}>
        <TabStrip
          label="Các phần hồ sơ học viên"
          idPrefix="client-tab"
          panelId="client-panel"
          tabs={primaryTabs}
          selected={primaryTab}
          onSelect={setTab}
          phoneGrid
        />
      </PinnedRecordTabs>
      <div role="tabpanel" id="client-panel" aria-labelledby={`client-tab-${primaryTab}`} className="space-y-4 sm:space-y-6">
      <ClientTrainingWorkspace
        key={client.id}
        clientId={client.id}
        clientGoal={client.goals}
        destination={tab === "overview" || tab === "program" || tab === "workouts" || tab === "progress" ? tab : null}
        onNavigate={setTab}
        onOpenLegacy={() => setTab("training")}
      />
      {clinicalActive && (
        <TabStrip
          label="Đánh giá lâm sàng"
          idPrefix="client-clinical-tab"
          panelId="client-clinical-panel"
          tabs={clinicalTabs}
          selected={tab}
          onSelect={setTab}
          level="sub"
        />
      )}
      <div
        role={clinicalActive ? "tabpanel" : undefined}
        id="client-clinical-panel"
        aria-labelledby={clinicalActive ? `client-clinical-tab-${tab}` : undefined}
      >
      <KeepVisitedPanel active={tab === "ban-do"}>
        <BodyMapExplorer
          mode="client"
          client={client}
          onAskRegion={(prompt) => {
            chatRequestNumber.current += 1;
            setChatRequest({ id: `${id}:${chatRequestNumber.current}`, text: prompt });
            setTab("chat");
          }}
        />
      </KeepVisitedPanel>
      <KeepVisitedPanel active={tab === "ho-so"}>
        <ProfileForm client={client} onSave={save} saving={saving} />
        <DeleteClientZone
          name={client.name}
          open={confirmDelete}
          deleting={deletingClient}
          error={deleteClientError}
          onOpen={() => {
            setConfirmDelete(true);
            setDeleteClientError("");
          }}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => void deleteCurrentClient()}
        />
      </KeepVisitedPanel>
      <KeepVisitedPanel active={tab === "co-do"}>
        <RedFlagForm client={client} onSave={save} saving={saving} />
      </KeepVisitedPanel>
      <KeepVisitedPanel active={tab === "training"}>
        <TrainingLog clientId={client.id} initialExerciseId={searchParams.get("exercise")} />
      </KeepVisitedPanel>
      <KeepVisitedPanel active={tab === "bien-do"}>
        <RomAssessment client={client} records={romRecords} onChange={load} />
      </KeepVisitedPanel>
      <KeepVisitedPanel active={tab === "xet-nghiem"}>
        <Labs clientId={client.id} records={labRecords} onChange={load} />
      </KeepVisitedPanel>
      </div>
      <KeepVisitedPanel active={tab === "chat"}>
        <ChatPanel clientId={client.id} draftRequest={chatRequest} placeholder={`Hỏi về bài tập hoặc chuẩn bị tư vấn cho ${client.name}...`} />
      </KeepVisitedPanel>
      </div>
    </div>
  );
}

function KeepVisitedPanel({ active, children }: { active: boolean; children: ReactNode }) {
  const [visited, setVisited] = useState(active);
  if (active && !visited) setVisited(true);
  return <div hidden={!active} inert={!active}>{active || visited ? children : null}</div>;
}

function TabStrip({
  label,
  idPrefix,
  panelId,
  tabs,
  selected,
  onSelect,
  phoneGrid = false,
  level = "primary",
}: {
  /** "sub" draws an underlined strip so it reads as nested under the primary tabs. */
  level?: "primary" | "sub";
  /** Phones only: a 3-column grid with short labels, so every tab is in view. */
  phoneGrid?: boolean;
  label: string;
  idPrefix: string;
  panelId: string;
  tabs: { id: Tab; label: string; short?: string; badge?: number }[];
  selected: Tab;
  onSelect: (tab: Tab) => void;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = tabs.findIndex((t) => t.id === selected);
  // On phones the strip scrolls sideways; bring the selected tab into view.
  useEffect(() => {
    const button = buttons.current[selectedIndex];
    const strip = button?.parentElement;
    if (!button || !strip || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2;
  }, [selectedIndex]);
  // Manual activation: arrows move focus, Enter/Space opens the tab (each open is a navigation).
  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    buttons.current[next]?.focus();
  }
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`${level === "sub" ? "subtab-bar" : "tab-bar"} relative ${phoneGrid ? "max-sm:grid max-sm:grid-cols-3" : "max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:[scrollbar-width:none]"}`}
    >
      {tabs.map((t, index) => (
        <button
          key={t.id}
          ref={(node) => {
            buttons.current[index] = node;
          }}
          type="button"
          role="tab"
          id={`${idPrefix}-${t.id}`}
          aria-selected={t.id === selected}
          aria-controls={panelId}
          tabIndex={t.id === selected ? 0 : -1}
          onClick={() => onSelect(t.id)}
          onKeyDown={(event) => moveFocus(event, index)}
          className={`${level === "sub" ? "subtab-button" : "tab-button"} shrink-0 whitespace-nowrap ${phoneGrid ? "max-sm:px-2" : ""}`}
        >
          {t.short ? (
            <>
              <span className="sm:hidden">{t.short}</span>
              <span className="max-sm:hidden">{t.label}</span>
            </>
          ) : (
            t.label
          )}
          {t.badge != null && t.badge > 0 && (
            <span className="ml-2 rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">{t.badge}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/**
 * Phones: pins the record tabs under the toolbar. Once pinned, the client's
 * name shows above them (it sits in the space the sticky offset reserves, so
 * the page never shifts), and choosing a tab scrolls its panel into view.
 */
function PinnedRecordTabs({ name, children }: { name: string; children: React.ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const node = bar.current;
    const scroller = node?.closest("[data-workspace-scroll]");
    if (!node || !scroller) return;
    const observer = new IntersectionObserver(
      ([entry]) => setPinned(entry.intersectionRatio < 1 && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0) + 1),
      { root: scroller, rootMargin: "-29px 0px 0px 0px", threshold: 1 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  function revealPanel(event: React.MouseEvent) {
    const node = bar.current;
    const scroller = node?.closest("[data-workspace-scroll]");
    if (!node || !scroller || !(event.target as Element).closest('[role="tab"]')) return;
    if (!window.matchMedia("(max-width: 639px)").matches) return;
    const offset = node.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 28;
    if (offset <= 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollBy({ top: offset, behavior: reduce ? "auto" : "smooth" });
  }
  return (
    <div ref={bar} onClickCapture={revealPanel} className="flow-root max-sm:sticky max-sm:top-7 max-sm:z-20">
      <p
        aria-hidden={!pinned}
        className={`-mt-7 h-7 truncate bg-canvas px-1 text-sm leading-7 font-semibold text-ink transition-opacity sm:hidden ${pinned ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        {name}
      </p>
      <div className={pinned ? "max-sm:shadow-md max-sm:rounded-[14px]" : ""}>{children}</div>
    </div>
  );
}

function DeleteClientZone({
  name,
  open,
  deleting,
  error,
  onOpen,
  onCancel,
  onConfirm,
}: {
  name: string;
  open: boolean;
  deleting: boolean;
  error: string;
  onOpen: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <section
      aria-labelledby="delete-client-heading"
      className="mt-6 rounded-lg border border-crimson/25 bg-sheet p-5"
    >
      <h2 id="delete-client-heading" className="text-sm font-semibold text-ink">
        Xóa hồ sơ học viên
      </h2>
      <p className="mt-1 text-xs leading-5 text-slate">
        Xóa hồ sơ cùng chỉ số, xét nghiệm, giáo án và buổi tập. Không thể hoàn tác.
      </p>
      {open ? (
        <div
          role="alertdialog"
          aria-labelledby="delete-client-confirm"
          className="mt-4 rounded-xl border border-crimson/25 bg-crimson-soft p-4 text-sm leading-6 text-ink"
        >
          <p id="delete-client-confirm">
            Xóa vĩnh viễn hồ sơ <strong>{name}</strong> cùng toàn bộ dữ liệu liên
            quan? Hành động này <strong>không thể hoàn tác</strong>.
          </p>
          {error && (
            <p className="mt-2 text-xs font-semibold text-crimson" role="alert">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="button-secondary"
              disabled={deleting}
              autoFocus
              onClick={() => {
                onCancel();
                requestAnimationFrame(() => trigger.current?.focus());
              }}
            >
              Hủy
            </button>
            <button
              type="button"
              className="button-danger"
              disabled={deleting}
              onClick={onConfirm}
            >
              <Icon
                name={deleting ? "spinner" : "trash"}
                className={`size-4 ${deleting ? "animate-spin" : ""}`}
              />
              {deleting ? "Đang xóa…" : "Xóa vĩnh viễn"}
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={trigger}
          type="button"
          className="button-secondary mt-4 text-crimson"
          onClick={onOpen}
        >
          <Icon name="trash" className="size-4" />
          Xóa hồ sơ…
        </button>
      )}
    </section>
  );
}

function UnsavedNote({ show }: { show: boolean }) {
  return show ? (
    <span className="text-xs text-slate" role="status">
      Có thay đổi chưa lưu
    </span>
  ) : null;
}

const PROFILE_FIELDS = [
  "name",
  "age",
  "sex",
  "goals",
  "training_level",
  "notes",
  "medical_conditions",
  "medications",
  "orthopedic_issues",
] as const satisfies readonly (keyof Client)[];

// An emptied field or list matches a value that was never filled in.
function blankToNull(value: unknown) {
  return value === "" || (Array.isArray(value) && value.length === 0) ? null : (value ?? null);
}

function ProfileForm({
  client,
  onSave,
  saving,
}: {
  client: Client;
  saving: boolean;
  onSave: (p: Partial<Client>) => Promise<void>;
}) {
  const [form, setForm] = useState(client);
  const dirty = PROFILE_FIELDS.some(
    (key) => JSON.stringify(blankToNull(form[key])) !== JSON.stringify(blankToNull(client[key])),
  );
  useLeaveGuard(dirty);

  return (
    <form
      className="space-y-6 rounded-lg border border-rule bg-sheet p-5 shadow-xs"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(Object.fromEntries(PROFILE_FIELDS.map((key) => [key, form[key]])));
      }}
    >
      <div className="grid gap-4 md:grid-cols-4">
        <Field label="Họ và tên học viên" className="md:col-span-2">
          <input
            className="w-full px-3 py-2 text-sm"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label="Tuổi">
          <input
            type="number"
            className="w-full px-3 py-2 text-sm"
            value={form.age ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                age: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        </Field>
        <Field label="Giới tính sinh học">
          <select
            className="w-full px-3 py-2 text-sm"
            value={form.sex ?? ""}
            onChange={(e) =>
              setForm({ ...form, sex: e.target.value || null })
            }
          >
            <option value="">Chưa rõ giới</option>
            <option value="Nam">Nam</option>
            <option value="Nữ">Nữ</option>
          </select>
        </Field>
        <Field label="Kinh nghiệm vận động" className="md:col-span-2">
          <input
            className="w-full px-3 py-2 text-sm"
            list="training-level-options"
            value={form.training_level ?? ""}
            onChange={(e) =>
              setForm({ ...form, training_level: e.target.value })
            }
            placeholder="Chọn hoặc ghi rõ, VD: Mới bắt đầu (6 tháng)"
          />
          <datalist id="training-level-options">
            <option value="Mới bắt đầu" />
            <option value="Trung cấp" />
            <option value="Vận động viên" />
          </datalist>
        </Field>
        <Field label="Mục tiêu trọng tâm" className="md:col-span-2">
          <input
            className="w-full px-3 py-2 text-sm"
            value={form.goals ?? ""}
            onChange={(e) => setForm({ ...form, goals: e.target.value })}
          />
        </Field>
      </div>

      <JsonList
        label="1. Bệnh lý nền đã được chẩn đoán"
        hint="Ví dụ: Thoát vị đĩa đệm L4-L5, Tăng huyết áp độ 1, Đái tháo đường type 2"
        items={form.medical_conditions}
        fields={["name", "since", "notes"]}
        onChange={(medical_conditions) =>
          setForm({ ...form, medical_conditions })
        }
      />

      <JsonList
        label="2. Thuốc đang sử dụng và tác động sinh lý khi gắng sức"
        hint="Ví dụ: Bisoprolol 5mg (chẹn beta — dùng RPE), Metformin 500mg, Rosuvastatin 10mg"
        items={form.medications}
        fields={["name", "dose", "notes"]}
        onChange={(medications) => setForm({ ...form, medications })}
      />

      <JsonList
        label="3. Vấn đề cơ xương khớp, cử động gây đau và biên độ an toàn"
        hint="Ghi rõ góc độ gây đau và biến thể bài tập không đau"
        items={form.orthopedic_issues}
        fields={["region", "painTriggers", "safeRom", "notes"]}
        onChange={(orthopedic_issues) =>
          setForm({ ...form, orthopedic_issues })
        }
      />

      <Field label="Ghi chú lâm sàng và lịch sử sinh hoạt">
        <textarea
          rows={3}
          className="w-full px-3 py-2 text-sm"
          value={form.notes ?? ""}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className="button-primary">
          {saving ? "Đang lưu…" : "Lưu cập nhật hồ sơ"}
        </button>
        <UnsavedNote show={dirty && !saving} />
      </div>
    </form>
  );
}

function RedFlagForm({
  client,
  onSave,
  saving,
}: {
  client: Client;
  saving: boolean;
  onSave: (p: Partial<Client>) => Promise<void>;
}) {
  const parq = { ...(client.red_flags?.parq ?? {}) };
  const [notes, setNotes] = useState(client.red_flags?.notes ?? "");
  const [answers, setAnswers] = useState<Record<string, boolean | null>>(parq);

  const positiveCount = Object.values(answers).filter((v) => v === true).length;
  const dirty =
    blankToNull(notes) !== blankToNull(client.red_flags?.notes) ||
    PARQ_ITEMS.some((q) => (answers[q.id] ?? null) !== (parq[q.id] ?? null));
  useLeaveGuard(dirty);

  return (
    <form
      className="space-y-5 rounded-lg border border-rule bg-sheet p-5 shadow-xs"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({ red_flags: { parq: answers, notes } });
      }}
    >
      <ClinicalEvidencePanel evidence={SCREENING_EVIDENCE} />
      <ClinicalEvidencePanel
        evidence={MEDICATION_EVIDENCE}
        title="Thuốc và giới hạn cảnh báo tự động"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">
            Bảng kiểm trước tập của ứng dụng
          </h2>
          <p className="text-xs text-slate">
            Bảy câu tự xây dựng, chưa được thẩm định hoặc xác thực bản dịch. Mục
            Có cần khai thác thêm theo triệu chứng; không tự động cấp phép hoặc
            cấm tập.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-semibold text-ink ${
            positiveCount > 0
              ? "border-caution/30 bg-caution-soft"
              : "border-cleared/30 bg-cleared-soft"
          }`}
        >
          {positiveCount > 0
            ? `${positiveCount} mục trả lời CÓ — Cần lưu ý lâm sàng`
            : "Chưa ghi mục CÓ — không xác nhận an toàn tập"}
        </span>
      </div>

      <ul className="divide-y divide-rule rounded-md border border-rule">
        {PARQ_ITEMS.map((q) => (
          <li
            key={q.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
          >
            <span className="max-w-xl text-sm text-ink">{q.label}</span>
            <span className="flex gap-1.5">
              {([true, false, null] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() => setAnswers({ ...answers, [q.id]: v })}
                  aria-pressed={answers[q.id] === v}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                    answers[q.id] === v
                      ? v === true
                        ? "bg-crimson text-on-crimson"
                        : v === false
                          ? "bg-cleared text-on-cleared"
                          : "bg-ink text-sheet"
                      : "bg-surface text-ink hover:bg-cobalt-soft"
                  }`}
                >
                  {v === true ? "Có" : v === false ? "Không" : "Chưa hỏi"}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>

      <Field label="Ghi chú phân loại nguy cơ và hướng dẫn của bác sĩ điều trị">
        <textarea
          rows={3}
          className="w-full px-3 py-2 text-sm"
          placeholder="Ghi rõ kết luận của bác sĩ chuyên khoa, ngưỡng nhịp tim hoặc huyết áp giới hạn..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className="button-primary">
          {saving ? "Đang lưu…" : "Lưu bảng sàng lọc"}
        </button>
        <UnsavedNote show={dirty && !saving} />
      </div>
    </form>
  );
}

function Labs({
  clientId,
  records,
  onChange,
}: {
  clientId: string;
  records: BiomarkerRecord[];
  onChange: () => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const [draft, setDraft] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const deleteRequest = useRef(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteStatus, setDeleteStatus] = useState("");
  useLeaveGuard(draft !== "");

  async function deleteRecord(recordId: string) {
    if (deleteRequest.current) return;
    deleteRequest.current = true;
    setDeletingId(recordId);
    setDeleteError("");
    setDeleteStatus("");
    try {
      const res = await fetch(`/api/biomarkers?id=${encodeURIComponent(recordId)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Không xóa được bản ghi");
      const refreshed = await onChange().catch(() => false);
      setDeleteStatus(refreshed
        ? "Đã xóa bản ghi."
        : "Đã xóa bản ghi; chưa tải lại được danh sách. Hãy thử tải lại hồ sơ.");
    } catch {
      setDeleteError("Không xóa được bản ghi. Kiểm tra kết nối và thử lại.");
    } finally {
      deleteRequest.current = false;
      setDeletingId(null);
    }
  }

  async function upload(file: File) {
    setBusy(true);
    setMsg("");
    try {
      const payload = await compressImageForUpload(file);
      if (payload.size > MAX_UPLOAD_BYTES) {
        setMsg("PDF vượt 4 MB; hãy xuất ảnh JPG/PNG hoặc PDF nhỏ hơn rồi tải lại.");
        return;
      }
      const fd = new FormData();
      fd.set("file", payload);
      const extracted = await fetch("/api/extract-lab", {
        method: "POST",
        body: fd,
      });
      if (extracted.status === 413) {
        setMsg("Tệp vượt giới hạn tải lên của máy chủ (4,5 MB); hãy dùng tệp nhỏ hơn.");
        return;
      }
      const data = await extracted.json();
      if (!extracted.ok) {
        setMsg(data.error ?? "Không đọc được phiếu");
        return;
      }
      setDraft(JSON.stringify(normalizeLabExtraction(data), null, 2));
      setConfirmed(false);
    } catch (err) {
      setMsg(
        err instanceof Error
          ? err.message
          : "Không đọc được phiếu; hãy thử lại",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    if (!confirmed) return;
    setBusy(true);
    setMsg("");
    try {
      const data = normalizeLabExtraction(JSON.parse(draft));
      if (!data.recorded_at)
        throw new Error(
          "Cần điền recorded_at đúng ngày in trên phiếu trước khi lưu",
        );
      const res = await fetch("/api/biomarkers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          ...data,
          ai_summary:
            "Người dùng đã xác nhận bản chép với phiếu gốc; chưa được chuyên gia diễn giải. " +
            data.ai_summary,
        }),
      });
      if (!res.ok)
        throw new Error((await res.json()).error ?? "Không lưu được");
      setDraft("");
      setConfirmed(false);
      await onChange();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Không lưu được bản chép");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <ClinicalEvidencePanel evidence={LAB_EVIDENCE} />
      {draft && (
        <section
          className="panel space-y-3 p-4"
          aria-label="Bản nháp phiếu cần đối chiếu"
        >
          <h3 className="font-semibold text-ink">Đối chiếu trước khi lưu</h3>
          <p className="text-xs leading-5 text-slate">
            So từng tên, giá trị, đơn vị, khoảng tham chiếu, cờ và ngày với
            phiếu gốc. Sửa bản chép bên dưới nếu cần. Cờ unknown có nghĩa phiếu
            chưa cho cờ rõ; không phải bình thường. Việc xác nhận không là chẩn
            đoán.
          </p>
          <textarea
            aria-label="Dữ liệu trích xuất để đối chiếu"
            rows={14}
            className="w-full rounded border border-rule p-3 font-mono text-xs"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setConfirmed(false);
            }}
          />
          <label className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Tôi đã đối chiếu bản chép với phiếu gốc
          </label>
          <div className="flex gap-3">
            <button
              className="button-primary"
              disabled={busy || !confirmed}
              onClick={() => void saveDraft()}
            >
              Lưu bản đã đối chiếu
            </button>
            <button
              className="text-xs text-slate underline"
              disabled={busy}
              onClick={() => setDraft("")}
            >
              Hủy bản nháp
            </button>
          </div>
        </section>
      )}

      <div className="rounded-lg border border-dashed border-rule-strong bg-sheet p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Đọc phiếu xét nghiệm máu và phiếu InBody bằng AI
            </h2>
            <p className="mt-0.5 text-xs text-slate">
              Hỗ trợ ảnh chụp phiếu xét nghiệm (Glucose, HbA1c, Lipid, AST/ALT,
              CK, Vitamin D, Ferritin) hoặc phiếu InBody (SMM, PBF, VFA, ECW
              Ratio).
            </p>
          </div>
          <button type="button" className="button-primary" disabled={busy} onClick={() => fileInput.current?.click()}>
            {busy
              ? "Đang phân tích phiếu..."
              : "Tải ảnh / PDF phiếu xét nghiệm"}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (f) void upload(f);
            }}
          />
        </div>
        {msg ? (
          <p className="mt-3 text-xs font-medium text-crimson" role="alert">{msg}</p>
        ) : null}
      </div>

      {deleteError && <p className="alert-error" role="alert">{deleteError}</p>}
      {deleteStatus && <p className="text-sm text-ink" role="status">{deleteStatus}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {records.map((r) => (
          <article
            key={r.id}
            className="rounded-lg border border-rule bg-sheet p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
              <div>
                <span
                  className={`inline-block rounded px-2 py-0.5 text-xs font-semibold text-ink ${
                    r.kind === "inbody"
                      ? "bg-cobalt-soft"
                      : "bg-cleared-soft"
                  }`}
                >
                  {r.kind === "inbody"
                    ? "Thành phần cơ thể (InBody)"
                    : "Sinh hóa và huyết học"}
                </span>
                <p className="mt-1 font-mono text-xs text-slate">
                  Ngày đo: {r.recorded_at}
                </p>
              </div>
              <button
                type="button"
                className="min-h-11 shrink-0 text-xs font-medium text-crimson hover:underline disabled:opacity-50"
                disabled={deletingId !== null}
                aria-label={`Xóa bản ghi ${r.kind === "inbody" ? "InBody" : "xét nghiệm"} ngày ${r.recorded_at}`}
                onClick={() => deleteRecord(r.id)}
              >
                {deletingId === r.id ? "Đang xóa bản ghi…" : "Xóa bản ghi"}
              </button>
            </div>

            <dl className="mt-3 grid gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-3">
              {Object.entries(r.metrics ?? {}).map(([k, v]) => {
                const metric =
                  v && typeof v === "object" && "value" in v
                    ? (v as {
                        value: unknown;
                        unit?: string;
                        flag?: string;
                        reference_range?: string;
                      })
                    : {
                        value: v,
                        unit: "",
                        flag: "unknown",
                        reference_range: "",
                      };
                const isHigh = metric.flag === "high";
                const isLow = metric.flag === "low";
                const badgeCls = isHigh
                  ? "border-crimson/30 bg-crimson-soft/60"
                  : isLow
                    ? "border-caution/30 bg-caution-soft/60"
                    : "border-rule bg-canvas/70";
                return (
                  <div
                    key={k}
                    className={`min-w-0 wrap-anywhere rounded-md border p-2.5 text-ink ${badgeCls}`}
                  >
                    <dt className="text-xs font-medium">{k}</dt>
                    <dd className="mt-0.5">
                      <span className="block font-mono text-sm font-semibold">
                        {String(metric.value)} {metric.unit ?? ""}
                      </span>
                      <span className="mt-1 block text-xs">
                        Khoảng trên phiếu: {metric.reference_range || "chưa có"} ·{" "}
                        {metric.flag === "unknown" || !metric.flag
                          ? "Chưa có cờ"
                          : metric.flag === "normal"
                            ? "Phiếu gắn cờ trong khoảng"
                            : ""}
                      </span>
                      {(isHigh || isLow) && (
                        <span className="mt-0.5 block text-xs font-semibold">
                          {isHigh ? "Phiếu gắn cờ cao" : "Phiếu gắn cờ thấp"}
                        </span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>

            {r.ai_summary ? (
              <div className="mt-4 rounded-md bg-surface/70 p-3.5 text-xs leading-6 text-ink">
                <p className="font-display font-semibold text-ink">
                  Ghi chú AI / bản cũ có thể chưa được rà soát y khoa:
                </p>
                <p className="mt-1 wrap-anywhere whitespace-pre-wrap">{r.ai_summary}</p>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      className={`block space-y-1 text-xs font-medium text-slate ${className}`}
    >
      <span>{label}</span>
      {children}
    </label>
  );
}

function JsonList<T extends object>({
  label,
  hint,
  items,
  fields,
  onChange,
}: {
  label: string;
  hint: string;
  items: T[];
  fields: string[];
  onChange: (items: T[]) => void;
}) {
  const list = items ?? [];
  return (
    <div className="space-y-3 rounded-md border border-rule bg-canvas/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-sm font-bold text-ink">{label}</p>
          <p className="text-xs text-slate">{hint}</p>
        </div>
        <button
          type="button"
          className="button-secondary"
          onClick={() =>
            onChange([
              ...list,
              Object.fromEntries(fields.map((f) => [f, ""])) as T,
            ])
          }
        >
          <Icon name="plus" className="size-4" />
          Thêm mục
        </button>
      </div>

      {list.map((item, i) => (
        <div
          key={`${label}-${i}`}
          className="grid gap-3 rounded-md border border-rule bg-sheet p-3 md:grid-cols-3"
        >
          {fields.map((f) => (
            <label key={f} className="block space-y-1 text-xs text-slate">
              <span>{FIELD_LABELS[f] ?? f}</span>
              <input
                className="w-full px-2.5 py-1.5 text-sm"
                value={String((item as Record<string, unknown>)[f] ?? "")}
                onChange={(e) => {
                  const next = [...list];
                  next[i] = { ...item, [f]: e.target.value };
                  onChange(next);
                }}
              />
            </label>
          ))}
          <div className="md:col-span-3">
            <button
              type="button"
              className="text-xs font-medium text-crimson hover:underline"
              onClick={() => onChange(list.filter((_, j) => j !== i))}
            >
              Xóa mục này
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
