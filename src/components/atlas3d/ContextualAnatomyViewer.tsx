"use client";

import dynamic from "next/dynamic";
import { resolveAtlasManifest } from "@/lib/clinical/atlas-catalog";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { AtlasLayer, AtlasManifest } from "@/lib/clinical/atlas-3d";
import { atlasStructureName } from "@/lib/clinical/atlas-names";
import { AtlasStructureName, AtlasSourceNames } from "./AtlasStructureName";
import { useTheme } from "@/components/ThemeProvider";
import {
  contextForStructure,
  contextStructures,
  contextViewArea,
  contextViewHidden,
  type AnatomyContext,
} from "@/lib/clinical/contextual-anatomy";
import { Icon } from "../WorkspaceUI";
import {
  initialObservation,
  reconcileObservation,
} from "../training/observation-state";
import type { CameraCommand } from "./types";
import { withLoadDeadline } from "./load-deadline";
import { LoadingIndicator } from "@/components/LoadingIndicator";

const Canvas = dynamic(() => import("./Atlas3DCanvas"), {
  ssr: false,
  loading: () => (
    <p role="status" className="p-6 text-sm text-slate">
      Đang mở không gian 3D…
    </p>
  ),
});

export type ContextualAnatomyProps = {
  context: AnatomyContext;
  title: string;
  onNavigate?: (id: string) => void;
  wholeBody?: boolean;
  compactChrome?: boolean;
};

export function ContextualAnatomyViewer(props: ContextualAnatomyProps) {
  const [manifest, setManifest] = useState<AtlasManifest | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    withLoadDeadline(
      fetch("/anatomy/3d/manifest.json", { signal: controller.signal }).then(
        async (response) => {
          if (!response.ok) throw new Error("Manifest unavailable");
          return response.json() as Promise<AtlasManifest>;
        },
      ).then(resolveAtlasManifest),
      15000,
      () => {
        if (!controller.signal.aborted) {
          setFailed(true);
          controller.abort();
        }
      },
    )
      .then((data) => {
        if (!controller.signal.aborted) setManifest(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [retry]);

  if (!manifest)
    return (
      <section
        className="panel space-y-3 p-5"
        aria-label={`3D · ${props.title}`}
      >
        <h3 className="font-semibold text-ink">{props.title}</h3>
        {failed ? (
          <>
            <p role="alert" className="text-sm text-slate">
              Chưa tải được danh mục 3D. Bạn vẫn có thể đọc kiến thức và hình có
              nguồn.
            </p>
            <button
              type="button"
              className="button-secondary"
              onClick={() => {
                setFailed(false);
                setRetry((n) => n + 1);
              }}
            >
              Thử lại 3D
            </button>
          </>
        ) : (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-slate"
          >
            <LoadingIndicator>Đang tải danh mục giải phẫu…</LoadingIndicator>
          </p>
        )}
      </section>
    );
  return (
    <ContextualAnatomyPanel
      key={props.wholeBody ? "body" : `${props.context.kind}/${props.context.id}`}
      {...props}
      manifest={manifest}
    />
  );
}

function ContextualAnatomyPanel({
  context,
  title,
  onNavigate,
  manifest,
  wholeBody = false,
  compactChrome = false,
}: ContextualAnatomyProps & { manifest: AtlasManifest }) {
  const { resolved: colorMode } = useTheme();
  const related = useMemo(
    () => contextStructures(manifest.structures, context),
    [manifest, context],
  );
  const area = contextViewArea(manifest, related, wholeBody);
  const showMuscle = wholeBody || context.kind !== "region";
  const showJoint = !wholeBody && context.kind === "region";
  const [side, setSide] = useState<"both" | "left" | "right">("both");
  const [surroundings, setSurroundings] = useState(false);
  const [layers, setLayers] = useState<Record<AtlasLayer, boolean>>({
    bone: true,
    muscle: showMuscle,
    joint: showJoint,
  });
  const defaultView: CameraCommand["type"] =
    (context.kind === "trigger" &&
      !["pec_minor", "iliopsoas", "tfl_vastus_lateralis"].includes(
        context.id,
      )) ||
    [
      "upper_back_traps",
      "lats_teres",
      "glutes",
      "hamstrings",
      "calves",
      "lumbar",
    ].includes(context.id)
      ? "back-oblique"
      : "front-oblique";
  const [stored, setObservation] = useState(() => ({
    ...initialObservation(context.id, defaultView),
    selectedId: context.kind === "region" ? null : (related[0]?.id ?? null),
  }));
  const areaStructures = manifest.structures.filter(
    (s) => area === "full" || (area && s.areas.includes(area)),
  );
  const hiddenIds = new Set(
    contextViewHidden(areaStructures, related, side, {
      wholeBody,
      surroundings,
      kind: context.kind,
    }),
  );
  const visible = areaStructures.filter(
    (s) => layers[s.layer] && !hiddenIds.has(s.id),
  );
  const visibleIds = new Set(visible.map((s) => s.id));
  const reconciled = reconcileObservation(
    stored,
    context.id,
    defaultView,
    visibleIds,
  );
  const caseSelection =
    wholeBody && context.kind !== "region" && reconciled.selectedId === null
      ? (related.find((s) => visibleIds.has(s.id))?.id ?? null)
      : reconciled.selectedId;
  const observation =
    caseSelection === reconciled.selectedId
      ? reconciled
      : { ...reconciled, selectedId: caseSelection };
  if (observation !== stored) setObservation(observation);
  const selected = visible.find((s) => s.id === observation.selectedId);
  const options = wholeBody
    ? related.filter((s) => layers[s.layer] && !hiddenIds.has(s.id))
    : visible;
  const frameIds = wholeBody
    ? undefined
    : new Set(related.filter((s) => visibleIds.has(s.id)).map((s) => s.id));
  const markIds = wholeBody
    ? related.filter((s) => visibleIds.has(s.id)).map((s) => s.id)
    : [];
  const send = (type: CameraCommand["type"]) =>
    setObservation((state) => ({
      ...state,
      command: { type, revision: state.command.revision + 1 },
    }));
  function choose(id: string) {
    const structure = visible.find((s) => s.id === id);
    if (!structure) return;
    setObservation((state) => ({
      ...state,
      selectedId: id,
      isolatedId: state.isolatedId ? id : null,
      command: { type: "focus", revision: state.command.revision + 1 },
    }));
    const destination = contextForStructure(structure, context.kind);
    if (destination && destination !== context.id) onNavigate?.(destination);
  }
  function reset() {
    setSide("both");
    setSurroundings(false);
    setLayers({ bone: true, muscle: showMuscle, joint: showJoint });
    setObservation((state) => ({
      ...initialObservation(
        context.id,
        defaultView,
        state.command.revision + 1,
      ),
      selectedId: context.kind === "region" ? null : (related[0]?.id ?? null),
    }));
  }
  if (!area)
    return (
      <section className="panel p-4">
        <p className="text-sm text-slate">
          Chưa có cấu trúc 3D được liên kết cho mục này. Hãy tiếp tục xem kiến
          thức và hình nguồn.
        </p>
      </section>
    );
  const sourceDetails = (
    <details className="border-t border-rule pt-3 text-xs leading-5 text-slate">
      <summary className="cursor-pointer font-semibold text-ink">
        Nguồn mô hình & phạm vi sử dụng
      </summary>
      <p className="mt-2">
        Mô hình Z-Anatomy · CC BY-SA 4.0. Liên kết theo tên và phân vùng của
        catalog để tra cứu; không xác nhận hình học, số đo, tình trạng đau
        hoặc tổn thương cá nhân.
      </p>
      {wholeBody && (
        <p className="mt-2">
          Hình là toàn bộ hệ cơ–xương của atlas. Cơ hoặc vùng đang tra được
          đánh dấu. Có vùng đầu trong hệ cơ–xương; không có da, nội tạng. Đây không phải vị trí điểm
          kích hoạt.
        </p>
      )}
      {context.kind === "trigger" && (
        <p className="mt-2">
          Không hiển thị tọa độ điểm kích hoạt hoặc vùng đau lan khi chưa có
          nguồn ánh xạ cụ thể. Chọn cơ chỉ mở kiến thức tham khảo.
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
        <a
          href="/anatomy/3d/ATTRIBUTION.md"
          target="_blank"
          rel="noreferrer"
          className="text-cobalt underline"
        >
          Xuất xứ & giấy phép
        </a>
        <Link
          href={`/atlas?${new URLSearchParams({ area, ...(selected ? { structure: selected.id } : {}) })}`}
          className="text-cobalt underline"
        >
          Mở trong Giải phẫu 3D ↗
        </Link>
      </div>
    </details>
  );
  const layerToggles = (
    <div className="flex flex-wrap gap-x-4 text-xs text-ink">
      {(["bone", "muscle", "joint"] as const).map((layer, index) => (
        <label key={layer} className="flex min-h-10 items-center gap-2">
          <input
            type="checkbox"
            checked={layers[layer]}
            onChange={(e) =>
              setLayers((state) => ({
                ...state,
                [layer]: e.target.checked,
              }))
            }
          />
          {["Xương", "Cơ", "Khớp & dây chằng"][index]}
        </label>
      ))}
      {!wholeBody && (
        <label className="flex min-h-10 items-center gap-2">
          <input
            type="checkbox"
            checked={surroundings}
            onChange={(e) => setSurroundings(e.target.checked)}
          />
          Cấu trúc xung quanh
        </label>
      )}
    </div>
  );
  const sideButtons = (
    <div
      className={
        compactChrome
          ? "flex flex-wrap gap-1.5"
          : "flex flex-wrap gap-1.5 border-y border-rule bg-canvas px-3 py-2"
      }
      role="group"
      aria-label="Bên cơ thể"
    >
      {(["both", "left", "right"] as const).map((value, index) => (
        <button
          key={value}
          type="button"
          className={
            compactChrome
              ? `button-secondary ${side === value ? "!border-cobalt !bg-cobalt-soft !text-ink" : ""}`
              : "button-secondary min-h-10 px-3 text-xs"
          }
          aria-pressed={side === value}
          onClick={() => setSide(value)}
        >
          {["Hai bên", "Bên trái", "Bên phải"][index]}
        </button>
      ))}
    </div>
  );
  return (
    <section
      className="panel min-w-0 overflow-hidden"
      aria-label={`3D · ${title}`}
      data-anatomy-context={`${context.kind}/${context.id}`}
    >
      {compactChrome ? (
        <div className="border-b border-rule bg-sheet">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="min-w-0 flex-1 break-words text-sm font-semibold leading-6 text-ink">
              {selected ? (
                <AtlasStructureName structure={selected} />
              ) : (
                "Chọn một cấu trúc để bắt đầu"
              )}
            </p>
            <button
              type="button"
              className="icon-button shrink-0"
              aria-label="Đặt lại góc nhìn"
              onClick={reset}
            >
              <Icon name="refresh" className="size-4" />
            </button>
          </div>
          <details className="border-t border-rule">
            <summary className="min-h-11 cursor-pointer px-4 py-3 text-xs font-semibold text-slate hover:text-ink">
              Góc nhìn, bên và lớp hiển thị
            </summary>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pb-3">
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Góc nhìn 3D"
              >
                {(["front", "back", "left", "right"] as const).map(
                  (view, index) => (
                    <button
                      key={view}
                      type="button"
                      className="button-secondary"
                      onClick={() => send(view)}
                    >
                      {["Trước", "Sau", "Trái", "Phải"][index]}
                    </button>
                  ),
                )}
              </div>
              {sideButtons}
              {layerToggles}
            </div>
          </details>
        </div>
      ) : (
        <>
          <header className="space-y-2 px-4 py-3">
            <p className="meta-label">Quan sát cấu trúc · Atlas 3D</p>
            <h3 className="font-display text-base font-semibold text-ink">
              {title}
            </h3>
            <p className="text-xs leading-5 text-slate">
              <span className="pointer-coarse:hidden">Kéo để xoay · Ctrl/⌘ + cuộn để phóng to.</span>
              <span className="hidden pointer-coarse:inline">Kéo ngang để xoay · Chụm để phóng to.</span>{" "}
              Chọn cấu trúc trên hình hoặc trong danh sách.
            </p>
          </header>
          {sideButtons}
        </>
      )}
      <div
        className={
          wholeBody
            ? "relative h-[clamp(12rem,62svh,40rem)] min-w-0 bg-surface"
            : "relative h-[clamp(12rem,62svh,22.5rem)] min-w-0 bg-surface sm:h-[clamp(12rem,62svh,28.75rem)]"
        }
      >
        <Canvas
          bundleUrl={manifest.bundles[area].url}
          structures={manifest.structures}
          layers={layers}
          hiddenIds={hiddenIds}
          frameIds={frameIds}
          searchTargetIds={markIds.length ? new Set(markIds) : undefined}
          isolatedId={compactChrome ? null : observation.isolatedId}
          selectedId={selected?.id ?? null}
          thicknessId={null}
          materialStudy={false}
          showSurfaceLabels={false}
          studyRetry={0}
          onStudyStatus={() => {}}
          muscleOpacity={1}
          quality={compactChrome ? "detailed" : "auto"}
          presentation={colorMode}
          projection="orthographic"
          learningMode
          showStructureLabels={false}
          command={observation.command}
          onSelect={choose}
        />
      </div>
      {compactChrome ? (
        selected && (
          <div className="space-y-1 border-t border-rule px-4 py-3">
            <AtlasSourceNames structure={selected} />
          </div>
        )
      ) : (
        <div className="space-y-3 border-t border-rule p-3 sm:p-4">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Góc nhìn 3D"
          >
            {(["front", "back", "left", "right"] as const).map((view, index) => (
              <button
                key={view}
                type="button"
                className="button-secondary min-h-10 px-3 text-xs"
                onClick={() => send(view)}
              >
                {["Trước", "Sau", "Trái", "Phải"][index]}
              </button>
            ))}
          </div>
          <label className="field-label text-xs">
            Cấu trúc đang quan sát
            <select
              value={selected?.id ?? ""}
              onChange={(e) => {
                if (e.target.value) choose(e.target.value);
              }}
            >
              <option value="">
                {options.length
                  ? "Chọn cấu trúc…"
                  : "Không có cấu trúc trong lớp/bên đã chọn"}
              </option>
              {options.map((s) => (
                <option key={s.id} value={s.id}>
                  {atlasStructureName(s)}
                </option>
              ))}
            </select>
          </label>
          <div className="text-xs leading-5 text-slate" aria-live="polite">
            {selected ? (
              <AtlasStructureName
                structure={selected}
                className="font-semibold text-ink"
              />
            ) : (
              `${options.length} cấu trúc có thể chọn`
            )}
          </div>
          {selected && <AtlasSourceNames structure={selected} />}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className="button-secondary min-h-10 text-xs"
              disabled={!selected}
              onClick={() => send("focus")}
            >
              Tập trung
            </button>
            <button
              type="button"
              className="button-secondary min-h-10 text-xs"
              disabled={!selected}
              aria-pressed={Boolean(observation.isolatedId)}
              onClick={() => {
                setObservation((state) => ({
                  ...state,
                  isolatedId: state.isolatedId ? null : (selected?.id ?? null),
                  command: {
                    type: state.isolatedId ? defaultView : "focus",
                    revision: state.command.revision + 1,
                  },
                }));
              }}
            >
              {observation.isolatedId ? "Hiện lại ngữ cảnh" : "Cô lập cấu trúc"}
            </button>
            <button
              type="button"
              className="button-secondary min-h-10 text-xs"
              onClick={reset}
            >
              Đặt lại
            </button>
          </div>
          {layerToggles}
          {sourceDetails}
        </div>
      )}
    </section>
  );
}
