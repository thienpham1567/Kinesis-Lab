"use client";

import { publishStudyContext } from "@/lib/chat/study-context";
import { atlasDisplayNames } from "@/lib/clinical/atlas-names";
import dynamic from "next/dynamic";
import { resolveAtlasManifest } from "@/lib/clinical/atlas-catalog";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { AtlasLearningInspector } from "./AtlasLearningInspector";
import {
  RegionLearningOverview,
  RegionLearningSources,
} from "./RegionLearningOverview";
import { atlasAreaHref, regionLearningSteps } from "./region-learning";
import { EmptyState, Icon, LoadingState } from "@/components/WorkspaceUI";
import { useTheme } from "@/components/ThemeProvider";
import { AtlasStructureName } from "./AtlasStructureName";
import { AtlasCatalogCorrectionDetails } from "./AtlasCatalogCorrectionDetails";
import {
  ATLAS_AREAS,
  ATLAS_LAYERS,
  isStructureVisible,
  resolveAtlasSearch,
  searchStructures,
  type AtlasArea,
  type AtlasLayer,
  type AtlasManifest,
  type AtlasStructure,
} from "@/lib/clinical/atlas-3d";
import { MUSCLE_GROUP_ATLAS } from "@/lib/clinical/muscle-hypertrophy-atlas";
import type { AtlasMotionProps, CameraCommand } from "./types";
import AnatomyEvidenceCard from "./AnatomyEvidenceCard";
import { AtlasGeometryNote } from "./AtlasGeometryNote";
import { RecallDueBar, RecallPrompt, RecallResult } from "./AtlasRecall";
import { useAtlasRecall } from "./useAtlasRecall";
import { recallView } from "@/lib/clinical/atlas-recall";
import { MuscleStudyCard } from "@/components/training/MuscleStudyCard";
import {
  matchingGroupStructures,
  trainingGroupForStructure,
} from "@/lib/clinical/training-atlas";
// Not lazy: without a connection a lazy panel would take the whole page down. It loads three.js and the data itself.
import JointMotionPanel, { type MotionTarget } from "./motion/JointMotionPanel";
import { jointsIn, motionsOf, type JointId } from "./motion/joint-motion";
import HipMaterialStudyControls from "./HipMaterialStudyControls";
import { HIP_STUDY_SAMPLES, type HipStudySample } from "./hip-material-policy";
import type { StudyStatus } from "./tissue-study-resources";
import { LoadingIndicator } from "@/components/LoadingIndicator";

const Atlas3DCanvas = dynamic(() => import("./Atlas3DCanvas"), {
  ssr: false,
  loading: () => (
    <div
      className="flex min-h-[480px] items-center justify-center gap-3 text-sm text-slate"
      role="status"
    >
      <LoadingIndicator>Đang mở không gian 3D…</LoadingIndicator>
    </div>
  ),
});

const DEFAULT_LAYERS: Record<AtlasLayer, boolean> = {
  bone: true,
  muscle: true,
  joint: true,
};
const CAMERA_VIEWS = [
  { type: "front", label: "Trước" },
  { type: "back", label: "Sau" },
  { type: "left", label: "Trái" },
  { type: "right", label: "Phải" },
] as const;

const NO_STRUCTURES: AtlasStructure[] = [];

function validArea(value?: string | null): AtlasArea {
  return ATLAS_AREAS.find((entry) => entry.id === value)?.id ?? "full";
}

function sideLabel(structure: AtlasStructure) {
  return structure.side === "left"
    ? "Bên trái"
    : structure.side === "right"
      ? "Bên phải"
      : "Không phân bên trong dữ liệu nguồn";
}

function thicknessMillimeters(meters: number) {
  return meters < 0.0001 ? "<0.1" : (meters * 1000).toFixed(1);
}

export default function Atlas3DExplorer({
  initialArea,
  initialStructure,
  initialGroup,
}: {
  initialArea?: string | null;
  initialStructure?: string | null;
  initialGroup?: string | null;
}) {
  const { resolved: colorMode } = useTheme();
  const [learning, setLearning] = useState<{
    step: number;
    projection: "perspective" | "orthographic";
  }>({ step: 0, projection: "orthographic" });
  const [manifest, setManifest] = useState<AtlasManifest | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [area, setArea] = useState<AtlasArea>(() => validArea(initialArea));
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
  const [isolatedId, setIsolatedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thicknessId, setThicknessId] = useState<string | null>(null);
  const [showSurfaceLabels, setShowSurfaceLabels] = useState(true);
  const [materialStudy, setMaterialStudy] = useState(false);
  const [studyStatus, setStudyStatus] = useState<StudyStatus>("idle");
  const [studyRetry, setStudyRetry] = useState(0);
  const [muscleOpacity, setMuscleOpacity] = useState(1);
  /** The joint being bent, and the region it was opened in. */
  const [motionOn, setMotionOn] = useState<(MotionTarget & { area: AtlasArea; askFirst: boolean }) | null>(null);
  const [motion, setMotion] = useState<AtlasMotionProps | null>(null);
  const [motionRefused, setMotionRefused] = useState(false);
  const [freeRotate, setFreeRotate] = useState(false);
  // null: element fullscreen unsupported (iPhone Safari), so the button stays hidden.
  const [fullscreen, setFullscreen] = useState<boolean | null>(null);
  useEffect(() => {
    if (!document.fullscreenEnabled) return;
    const sync = () =>
      setFullscreen(document.fullscreenElement?.id === "atlas-3d-stage");
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const [query, setQuery] = useState("");
  const [searchTargetIds, setSearchTargetIds] = useState<ReadonlySet<string>>(new Set());
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchFocused = useRef(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const searchContainer = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [focusedGroupId, setFocusedGroupId] = useState<string | null>(null);
  const [limit, setLimit] = useState(80);
  const [command, setCommand] = useState<CameraCommand>({
    type: "front",
    revision: 0,
  });
  const [shareStatus, setShareStatus] = useState("");
  const [manualShareUrl, setManualShareUrl] = useState("");
  const appliedRoute = useRef<string | null>(null);
  const recall = useAtlasRecall({
    structures: manifest?.structures ?? NO_STRUCTURES,
    area,
    onShow: showForReview,
  });
  const cancelRecall = useEffectEvent(recall.cancel);

  useEffect(() => {
    const routeKey = JSON.stringify([
      validArea(initialArea),
      initialStructure ?? null,
      initialGroup ?? null,
      retry,
    ]);
    // Native history updates also reach useSearchParams. A locally applied region
    // must not trigger a second manifest fetch that wipes a subsequent selection.
    if (appliedRoute.current === routeKey) return;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    const controller = new AbortController();
    fetch("/anatomy/3d/manifest.json", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Manifest unavailable");
        return response.json() as Promise<AtlasManifest>;
      })
      .then(resolveAtlasManifest)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (searchTimer.current) clearTimeout(searchTimer.current);
        searchTimer.current = null;
        searchFocused.current = false;
        appliedRoute.current = routeKey;
        cancelRecall();
        const nextArea = validArea(initialArea);
        const focusGroup = MUSCLE_GROUP_ATLAS.find(
          (g) => g.id === initialGroup,
        );
        const groupStructures = focusGroup
          ? matchingGroupStructures(data.structures, focusGroup.id).filter(
              (s) => nextArea === "full" || s.areas.includes(nextArea),
            )
          : [];
        const initial =
          data.structures.find(
            (structure) =>
              structure.id === initialStructure &&
              (nextArea === "full" || structure.areas.includes(nextArea)),
          ) ?? groupStructures[0];
        setManifest(data);
        setQuery("");
        setSearchTargetIds(new Set());
        setLearning((current) => ({ ...current, step: 0 }));
        setArea(nextArea);
        setSelectedId(initial?.id ?? null);
        setThicknessId(null);
        setMaterialStudy(false);
        setStudyStatus("idle");
        setFocusedGroupId(groupStructures.length ? focusGroup!.id : null);
        setHiddenIds(
          groupStructures.length
            ? new Set(
                data.structures
                  .filter(
                    (s) =>
                      s.layer !== "bone" &&
                      !(trainingGroupForStructure(s) === focusGroup!.id),
                  )
                  .map((s) => s.id),
              )
            : new Set(),
        );
        setIsolatedId(null);
        setLayers({
          ...DEFAULT_LAYERS,
          ...(initial ? { [initial.layer]: true } : {}),
        });
        setCommand((current) => ({
          type: initial ? "focus" : "front-oblique",
          revision: current.revision + 1,
        }));
        setLoadError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [initialArea, initialStructure, initialGroup, retry]);

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
  }, []);

  useEffect(() => {
    if (!suggestionsOpen) return;
    function dismissSuggestions(event: PointerEvent) {
      if (event.target instanceof Node && !searchContainer.current?.contains(event.target))
        setSuggestionsOpen(false);
    }
    document.addEventListener("pointerdown", dismissSuggestions);
    return () => document.removeEventListener("pointerdown", dismissSuggestions);
  }, [suggestionsOpen]);

  const search = useMemo(
    () => resolveAtlasSearch(manifest?.structures ?? [], query, area),
    [manifest, query, area],
  );
  const results = search.results;
  const areaStructures = useMemo(
    () => searchStructures(manifest?.structures ?? [], "", area),
    [manifest, area],
  );
  const visibleCount = areaStructures.filter((structure) =>
    isStructureVisible(structure, layers, hiddenIds, isolatedId),
  ).length;
  const selected = manifest?.structures.find(
    (structure) => structure.id === selectedId,
  );
  const muscleGroup = MUSCLE_GROUP_ATLAS.find(
    (entry) => selected && entry.id === trainingGroupForStructure(selected),
  );
  useEffect(() => {
    publishStudyContext(selected ? {
      structureId: selected.id,
      name: atlasDisplayNames(selected).vietnamese ?? atlasDisplayNames(selected).english,
      english: selected.english,
      side: selected.side === "left" || selected.side === "right" ? selected.side : null,
      area,
      groupId: trainingGroupForStructure(selected),
    } : null);
    return () => publishStudyContext(null);
  }, [selected, area]);

  const selectedVisible =
    selected && isStructureVisible(selected, layers, hiddenIds, isolatedId);

  const areaLabel =
    ATLAS_AREAS.find((entry) => entry.id === area)?.label ?? "Atlas giải phẫu";
  const learningSteps = useMemo(
    () => regionLearningSteps(area, manifest?.structures ?? []),
    [area, manifest],
  );

  function sendCommand(type: CameraCommand["type"]) {
    setCommand((current) => ({ type, revision: current.revision + 1 }));
  }

  function cancelSearch() {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = null;
  }

  function closeSuggestions(restoreFocus = false) {
    // Focus first: onFocus may open suggestions, so the final update closes them.
    if (restoreFocus) searchInput.current?.focus();
    setSuggestionsOpen(false);
  }

  /** Also ends a question: every caller is the learner moving on to something else. */
  function clearSearchTargets() {
    recall.cancel();
    cancelSearch();
    searchFocused.current = false;
    setSearchTargetIds(new Set());
  }

  function focusSearchTargets(targets: AtlasStructure[], nextArea: AtlasArea) {
    if (!targets.length) return;
    recall.cancel();
    cancelSearch();
    searchFocused.current = true;
    setSearchTargetIds(new Set(targets.map((structure) => structure.id)));
    setSelectedId(targets[0].id);
    setThicknessId(null);
    setMaterialStudy(false);
    setFocusedGroupId(null);
    setHiddenIds(new Set());
    setIsolatedId(null);
    setLayers({ ...DEFAULT_LAYERS, ...Object.fromEntries(targets.map((structure) => [structure.layer, true])) });
    setMuscleOpacity(1);
    setShareStatus("");
    setManualShareUrl("");
    if (nextArea !== area) {
      appliedRoute.current = JSON.stringify([nextArea, null, null, retry]);
      window.history.replaceState(null, "", atlasAreaHref(window.location.href, nextArea));
      setArea(nextArea);
    }
    sendCommand("search");
  }

  function searchFor(value: string, immediate = false) {
    recall.cancel();
    cancelSearch();
    setQuery(value);
    setLimit(80);
    setSearchTargetIds(new Set());
    setSelectedId(null);
    setThicknessId(null);
    setIsolatedId(null);
    setHiddenIds(new Set());
    const result = resolveAtlasSearch(manifest?.structures ?? [], value, area);
    if (result.kind === "match") {
      if (immediate) focusSearchTargets(result.targets, result.area);
      else searchTimer.current = setTimeout(() => focusSearchTargets(result.targets, result.area), 300);
    } else if (searchFocused.current) {
      searchFocused.current = false;
      sendCommand("reset");
    }
  }

  /** False when the tap answered a question or was the second half of a double tap: nothing else should follow. */
  function selectStructure(id: string, origin: "browse" | "search" = "browse"): boolean {
    const structure = manifest?.structures.find((entry) => entry.id === id);
    if (!structure) return false;
    // Not for a lookup, nor for a structure whose details are already on screen.
    // While a joint moves, a tap asks what that muscle does there, not a question about where it attaches.
    if (recall.pick(id, origin === "browse" && id !== selectedId && !motionOn) === "handled") return recall.settled();
    closeSuggestions(!!searchContainer.current?.contains(document.activeElement));
    if (origin === "search") {
      focusSearchTargets([structure], "full");
      return true;
    }
    openStructure(structure);
    return true;
  }

  function openStructure(structure: AtlasStructure) {
    const { id } = structure;
    cancelSearch();
    searchFocused.current = false;
    setSearchTargetIds(new Set());
    setSelectedId(id);
    setThicknessId((current) => (current === id ? current : null));
    setLayers((current) => ({ ...current, [structure.layer]: true }));
    setHiddenIds((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    setIsolatedId((current) => (current ? id : null));
    setShareStatus("");
    setManualShareUrl("");
    if (!motionOn) sendCommand("focus");
  }

  /** From a muscle's card with the joint it was asked for; from the toolbar with none. */
  function openMotion(wanted?: JointId) {
    const own = motionsOf(selectedId ?? "")[0];
    const joint = jointsIn(area).find(({ id }) => id === (wanted ?? own?.joint)) ?? jointsIn(area)[0];
    clearSearchTargets();
    setMotionRefused(false);
    setMotionOn({ joint: joint.id, side: own?.side ?? (selected?.side === "right" ? "right" : "left"), area, askFirst: wanted !== undefined });
  }

  function showMotion(next: AtlasMotionProps | null) {
    setMotionRefused(false);
    setMotion(next);
    // Once per joint and side: later changes only turn the colours.
    if (next && next.track !== motion?.track) sendCommand("joint");
  }

  function closeMotion() {
    setMotionOn(null);
    sendCommand(selectedId ? "focus" : "reset");
    document.getElementById("atlas-motion-toggle")?.focus({ preventScroll: true });
  }

  /** A muscle under review, opened where its answer can be found; null leaves nothing selected. */
  function showForReview(id: string | null, nextArea: AtlasArea) {
    if (nextArea !== area) changeArea(nextArea, false);
    const structure = manifest?.structures.find((entry) => entry.id === id);
    if (structure) return openStructure(structure);
    setSelectedId(null);
    setIsolatedId(null);
    sendCommand("reset");
  }

  function clearSelection(reframe: boolean): boolean {
    // The second half of a double tap; Esc always counts.
    if (!reframe && !recall.settled()) return false;
    if (recall.question && recall.question.phase !== "result") {
      // A tap beside the bone is not an answer. Esc gives up on the question.
      if (reframe) recall.skip();
      return true;
    }
    clearSearchTargets();
    setSelectedId(null);
    setThicknessId(null);
    setIsolatedId(null);
    if (reframe) sendCommand(motionOn ? "joint" : "reset");
    return true;
  }

  function changeArea(nextArea: AtlasArea, endsQuestion = true) {
    if (endsQuestion) recall.cancel();
    cancelSearch();
    searchFocused.current = false;
    setSearchTargetIds(new Set());
    appliedRoute.current = JSON.stringify([nextArea, null, null, retry]);
    window.history.replaceState(
      null,
      "",
      atlasAreaHref(window.location.href, nextArea),
    );
    setArea(nextArea);
    setFocusedGroupId(null);
    setSelectedId(null);
    setThicknessId(null);
    setMaterialStudy(false);
    setStudyStatus("idle");
    setHiddenIds(new Set());
    setIsolatedId(null);
    setQuery("");
    setLimit(80);
    setShareStatus("");
    setManualShareUrl("");
    setLearning((current) => ({ ...current, step: 0 }));
    setLayers(DEFAULT_LAYERS);
    setMuscleOpacity(1);
    sendCommand("front-oblique");
  }

  function restoreVisibility() {
    const wasSearching = searchFocused.current;
    clearSearchTargets();
    setQuery("");
    if (wasSearching) {
      setSelectedId(null);
      sendCommand("reset");
    }
    setFocusedGroupId(null);
    setLayers(DEFAULT_LAYERS);
    setHiddenIds(new Set());
    setIsolatedId(null);
  }

  function openStudySample(sample: HipStudySample) {
    clearSearchTargets();
    const preset = HIP_STUDY_SAMPLES[sample];
    const ids: ReadonlySet<string> = new Set(preset.ids);
    setMaterialStudy(true);
    setThicknessId(null);
    setSelectedId(preset.selectedId);
    setLayers({ bone: true, muscle: true, joint: true });
    setHiddenIds(
      new Set(
        (manifest?.structures ?? [])
          .filter((s) => !ids.has(s.id))
          .map((s) => s.id),
      ),
    );
    setIsolatedId(sample === "muscle" ? preset.selectedId : null);
    setMuscleOpacity(1);
    setQuery(sample === "muscle" ? "Cơ mông nhỡ" : "");
    setShareStatus("");
    setManualShareUrl("");
    sendCommand(sample === "muscle" ? "muscle" : "hip");
  }

  function applyLearningStep(index: number) {
    const step = learningSteps[index];
    if (!step || !manifest) return;
    clearSearchTargets();
    const target = step.structureId
      ? manifest.structures.find(
          (structure) =>
            structure.id === step.structureId &&
            (area === "full" || structure.areas.includes(area)),
        )
      : undefined;
    setLearning((current) => ({ ...current, step: index }));
    setLayers({ ...step.layers });
    setHiddenIds(new Set());
    setIsolatedId(target?.id ?? null);
    setSelectedId(target?.id ?? null);
    setThicknessId(null);
    setMaterialStudy(false);
    setMuscleOpacity(1);
    setFocusedGroupId(null);
    setQuery("");
    setLimit(80);
    setShareStatus("");
    setManualShareUrl("");
    sendCommand(target || !step.structureId ? step.camera : "reset");
  }

  async function shareSelection() {
    if (!selected) return;
    const url = new URL("/atlas", window.location.origin);
    url.searchParams.set("tab", "3d");
    url.searchParams.set("area", area);
    url.searchParams.set("structure", selected.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setShareStatus("Đã sao chép liên kết cấu trúc.");
      setManualShareUrl("");
    } catch {
      setManualShareUrl(url.toString());
      setShareStatus("Chọn và sao chép liên kết bên dưới.");
    }
  }

  if (loadError) {
    return (
      <div className="panel">
        <EmptyState icon="alert" title="Chưa tải được danh mục giải phẫu">
          <p>Kiểm tra kết nối rồi thử mở lại hệ vận động 3D.</p>
        </EmptyState>
        <div className="flex justify-center pb-8">
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              setLoadError(false);
              setRetry((current) => current + 1);
            }}
          >
            <Icon name="refresh" className="size-4" /> Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (!manifest) {
    return (
      <LoadingState className="panel min-h-80">
        Đang tải danh mục hệ vận động…
      </LoadingState>
    );
  }

  const bundle = manifest.bundles[area];
  const { question } = recall;
  const asking = question !== null && question.phase !== "result";
  const joints = jointsIn(area);
  // Not while a question is open: which muscles move together would give the answer away.
  const canMove = !asking && joints.length > 0;
  // Closed for good once left, so that another region starts at rest.
  if (motionOn && (!canMove || motionOn.area !== area)) setMotionOn(null);
  const inMotion = motionOn !== null && canMove && motionOn.area === area;
  const ownMotions = joints.filter(({ id }) => motionsOf(selectedId ?? "").some(({ joint }) => joint === id));
  const frameLabel = inMotion ? "Khung lại khớp đang xem" : selectedId ? "Khung lại cấu trúc đang chọn" : "Xem toàn cảnh";
  const view = recallView(
    question,
    { layers, hiddenIds, isolatedId, selectedId, searchTargetIds, muscleOpacity, hideNames: false },
    manifest.structures,
  );

  const structureList = (
    <>
      <ul
        className="max-h-80 overflow-y-auto overscroll-contain p-2"
        aria-label="Cấu trúc giải phẫu"
      >
        {results.slice(0, limit).map((structure) => {
          const visible = isStructureVisible(
            structure,
            layers,
            hiddenIds,
            isolatedId,
          );
          return (
            <li key={structure.id}>
              <button
                type="button"
                aria-pressed={searchTargetIds.has(structure.id) || structure.id === selectedId}
                onClick={() => selectStructure(structure.id, query.trim() ? "search" : "browse")}
                className={`my-0.5 flex min-h-11 w-full min-w-0 items-start gap-2 rounded-lg border px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt ${searchTargetIds.has(structure.id) || structure.id === selectedId ? "border-cobalt bg-cobalt-soft text-cobalt" : "border-transparent text-ink hover:bg-surface"}`}
              >
                <span
                  className={`mt-1.5 size-1.5 shrink-0 rounded-full ${visible ? "bg-cleared" : "bg-rule-strong"}`}
                  aria-hidden="true"
                />
                <span className="min-w-0 break-words">
                  <span className="block text-xs font-semibold leading-5">
                    <AtlasStructureName structure={structure} />
                  </span>
                  <span className="block text-xs leading-5 text-slate">
                    {sideLabel(structure)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {results.length === 0 && (
          <li className="px-3 py-7 text-center text-xs leading-6 text-slate">
            Thử tên Việt, Anh hoặc Latin khác.
          </li>
        )}
      </ul>
      {results.length > limit && (
        <div className="border-t border-rule p-3">
          <button
            type="button"
            className="button-secondary w-full"
            onClick={() => setLimit((current) => current + 80)}
          >
            Hiện thêm {Math.min(80, results.length - limit)} cấu trúc
          </button>
        </div>
      )}
    </>
  );
  const searchPanel = (
    <div className="overflow-hidden">
      <div className="border-b border-rule p-4">
        <h3 className="text-sm font-semibold text-ink">Danh mục cấu trúc</h3>
        <p className="mt-1 text-xs text-slate">{results.length} kết quả{query.trim() ? ` cho “${query.trim()}”` : " trong vùng"}</p>
      </div>
      {structureList}
    </div>
  );
  const knowledgePanel = (
    <div
      className="min-w-0"
      aria-live="polite"
    >
      {asking ? (
        <p className="py-2 text-sm leading-6 text-slate">
          Trả lời câu hỏi trên mô hình, hoặc chọn “Xem luôn”.
        </p>
      ) : selected ? (
        <div className="min-w-0 space-y-5 break-words">
          <header>
            <h3 className="text-lg font-semibold tracking-tight text-ink">
              <AtlasStructureName structure={selected} />
            </h3>
            {selected.latin && (
              <p lang="la" className="mt-1 text-xs italic leading-5 text-slate">
                {selected.latin}
              </p>
            )}
            <p className="mt-1 text-xs leading-5 text-slate">
              {ATLAS_LAYERS.find((layer) => layer.id === selected.layer)?.label}
              {" · "}
              {sideLabel(selected)}
            </p>
          </header>
          {question?.item.record.structureIds.includes(selected.id) && <RecallResult recall={recall} />}
          {canMove && !inMotion && ownMotions.map(({ id, label }) => (
            <button key={id} type="button" className="button-primary w-full" onClick={() => openMotion(id)}>
              Xem chuyển động{ownMotions.length > 1 && ` ở ${label.toLowerCase()}`}
            </button>
          ))}
          <AtlasGeometryNote structureId={selected.id} />
          <AnatomyEvidenceCard structureId={selected.id} />
          {muscleGroup && (
            <section className="space-y-3 border-t border-rule pt-4" aria-labelledby={`${selected.id}-group`}>
              <h4 id={`${selected.id}-group`} className="text-sm font-semibold text-ink">
                Thuộc nhóm cơ: {muscleGroup.name}
              </h4>
              <p className="text-xs leading-5 text-slate">
                Phần này mô tả cả nhóm theo tài liệu bên dưới, không phải nguyên
                ủy, bám tận hay thần kinh riêng của cấu trúc đang chọn. Mô hình 3D
                không thể hiện điểm bám hay hướng sợi đo trên từng người.
              </p>
              <MuscleStudyCard muscle={muscleGroup} compact />
            </section>
          )}
          {selected.thickness && (
            <section className="border-t border-rule pt-4" aria-labelledby={`${selected.id}-thickness`}>
              <h4 id={`${selected.id}-thickness`} className="text-sm font-semibold text-ink">
                Độ dày ước lượng từ mô hình 3D
              </h4>
              <p className="mt-2 text-xs leading-5 text-slate">
                Trung vị {thicknessMillimeters(selected.thickness.p50)} mm ·
                Khoảng {thicknessMillimeters(selected.thickness.min)}–
                {thicknessMillimeters(selected.thickness.max)} mm. Tính được ở{" "}
                {(
                  (selected.thickness.validVertices /
                    selected.thickness.vertices) *
                  100
                ).toFixed(1)}
                % điểm bề mặt.
              </p>
              <button
                type="button"
                className="button-secondary mt-3 w-full"
                disabled={!selectedVisible && thicknessId !== selected.id}
                aria-pressed={thicknessId === selected.id}
                onClick={() =>
                  setThicknessId((current) =>
                    current === selected.id ? null : selected.id,
                  )
                }
              >
                {thicknessId === selected.id
                  ? "Tắt bản đồ độ dày"
                  : "Xem bản đồ độ dày"}
              </button>
              <p className="mt-2 text-xs leading-5 text-slate">
                Khoảng cách đến mặt đối diện của mô hình 3D. Không phải số đo mô
                thật; không thể hiện bề dày lớp sụn hay gân riêng.
              </p>
            </section>
          )}
          <AtlasCatalogCorrectionDetails structure={selected} />
          <div className="space-y-2 border-t border-rule pt-3">
            <button
              type="button"
              className="button-secondary w-full"
              onClick={shareSelection}
            >
              <Icon name="external" className="size-4" />
              Sao chép liên kết
            </button>
            {shareStatus && (
              <p className="text-xs leading-5 text-slate" role="status">
                {shareStatus}
              </p>
            )}
            {manualShareUrl && (
              <label className="field-label">
                Liên kết cấu trúc
                <input
                  type="text"
                  readOnly
                  value={manualShareUrl}
                  onFocus={(event) => event.currentTarget.select()}
                />
              </label>
            )}
          </div>
          <a
            href={manifest.source.repository}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-9 items-center gap-1.5 text-xs text-cobalt"
          >
            Nguồn mô hình Z-Anatomy
            <Icon name="external" className="size-3" />
          </a>
        </div>
      ) : (
        <div className="py-2 text-center">
          <Icon name="target" className="mx-auto size-6 text-cobalt" />
          <h3 className="mt-3 text-sm font-semibold text-ink">
            Chọn một cấu trúc
          </h3>
          <p className="mt-2 text-xs leading-6 text-slate">
            Chạm vào mô hình hoặc chọn tên trong danh mục để đọc tên giải phẫu
            và ngữ cảnh PT.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <section
      id="atlas-learning-studio"
      className="min-w-0 scroll-mt-24 space-y-4"
      aria-label="Atlas 3D hệ vận động"
    >
      {focusedGroupId && (
        <div
          className="panel flex flex-wrap items-start justify-between gap-3 border-cobalt/25 bg-cobalt-soft/40 p-4"
          role="status"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">
              Đang xem nhóm:{" "}
              {MUSCLE_GROUP_ATLAS.find((g) => g.id === focusedGroupId)?.name}
            </p>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate">
              Giữ xương làm mốc và hiện các mesh thuộc nhóm. Nhóm do app tổ
              chức; không là bản đồ hoạt hóa hoặc xác nhận từng vị trí bám.
            </p>
          </div>
          <button
            type="button"
            className="button-secondary"
            onClick={restoreVisibility}
          >
            Hiện lại các lớp
          </button>
        </div>
      )}
      <RecallDueBar recall={recall} />
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-3">
          <div id="atlas-3d-model" tabIndex={-1} className="panel min-w-0 scroll-mt-5">
            <div className="rounded-t-[inherit] border-b border-rule bg-sheet">
              {/* One wrapping row: wide stages keep every control on a single line. */}
              <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3">
                <div className="w-full sm:w-44">
                  <label htmlFor="atlas-learning-area" className="sr-only">
                    Vùng học giải phẫu
                  </label>
                  <select
                    id="atlas-learning-area"
                    className="min-h-11 w-full px-3 text-sm"
                    value={area}
                    onChange={(event) => changeArea(validArea(event.target.value))}
                  >
                    {ATLAS_AREAS.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div
                  ref={searchContainer}
                  role="search"
                  aria-label="Tìm cấu trúc trên mô hình 3D"
                  className="relative z-20 min-w-0 flex-1 basis-48"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget))
                      setSuggestionsOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      closeSuggestions(true);
                    }
                  }}
                >
                  <label htmlFor="atlas-structure-search" className="sr-only">
                    Tìm cơ trên mô hình 3D
                  </label>
                  <div className="input-with-icon relative">
                    <Icon name="search" className="size-4 text-cobalt" />
                    <input
                      ref={searchInput}
                      id="atlas-structure-search"
                      type="search"
                      className={`min-h-11 w-full border-rule-strong text-sm ${query ? "pr-11" : ""}`}
                      placeholder="Tìm tên cơ"
                      title="Tìm theo tên Việt, Anh hoặc Latin"
                      aria-describedby="atlas-search-status"
                      value={query}
                      onFocus={() => setSuggestionsOpen(true)}
                      onClick={() => setSuggestionsOpen(true)}
                      onChange={(event) => {
                        setSuggestionsOpen(true);
                        searchFor(event.target.value);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                          event.preventDefault();
                          searchFor(query, true);
                          setSuggestionsOpen(false);
                        }
                      }}
                    />
                    {query && (
                      <button
                        type="button"
                        aria-label="Xóa từ khóa tìm cấu trúc"
                        onClick={() => {
                          searchFor("");
                          searchInput.current?.focus();
                        }}
                        className="absolute top-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-r-lg text-slate transition-colors hover:text-cobalt"
                      >
                        <Icon name="close" className="size-4" />
                      </button>
                    )}
                  </div>
                  <p
                    id="atlas-search-status"
                    className={
                      query.trim() || searchTargetIds.size
                        ? "mt-1.5 text-xs leading-5 text-slate"
                        : "sr-only"
                    }
                    aria-live="polite"
                  >
                    {search.kind === "missing"
                      ? `Không tìm thấy “${query.trim()}” trong mô hình 3D.`
                      : searchTargetIds.size
                        ? `Đang tô nổi bật ${searchTargetIds.size} cấu trúc trên toàn bộ cơ thể 3D. Cơ sâu được hiển thị xuyên lớp che.`
                        : query.trim()
                          ? `${results.length} kết quả · ${search.kind === "ambiguous" ? "Chọn tên bên dưới để định vị." : "Nhấn Enter để xem trên 3D."}`
                          : "Tra tên Việt, Anh hoặc Latin để tô nổi bật cấu trúc trên mô hình 3D."}
                  </p>
                  {suggestionsOpen && query.trim() && results.length > 0 && (
                    <div
                      className="absolute inset-x-0 top-full mt-2 overflow-hidden rounded-xl border border-rule bg-sheet shadow-lg [&_ul]:max-h-56"
                      aria-label="Gợi ý tìm kiếm cấu trúc"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-rule px-3 py-1">
                        <p className="text-xs font-semibold text-slate">
                          {results.length} kết quả
                        </p>
                        <button
                          type="button"
                          className="min-h-11 px-2 text-xs font-medium text-cobalt"
                          onClick={() => closeSuggestions(true)}
                        >
                          Ẩn gợi ý
                        </button>
                      </div>
                      {structureList}
                    </div>
                  )}
                </div>
                <div
                  className="tab-bar !flex-nowrap !gap-0.5 !rounded-xl !p-0.5 self-center max-sm:w-full"
                  role="group"
                  aria-label={`Lớp quan sát · ${areaLabel}`}
                >
                  {learningSteps.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      title={item.instruction}
                      aria-pressed={index === learning.step}
                      onClick={() => applyLearningStep(index)}
                      className="tab-button !min-h-[34px] whitespace-nowrap !rounded-[9px] !px-3 !py-1 text-xs pointer-coarse:!min-h-10 max-sm:flex-1 max-sm:text-sm"
                    >
                      {item.short}
                    </button>
                  ))}
                </div>
                <div className="ml-auto flex items-center gap-2 self-center max-sm:ml-0 max-sm:w-full max-sm:flex-wrap">
                  <label htmlFor="atlas-camera-view" className="sr-only">
                    Góc nhìn mô hình
                  </label>
                  <select
                    id="atlas-camera-view"
                    className="!min-h-10 px-3 text-xs pointer-coarse:!min-h-11 max-sm:flex-1"
                    value=""
                    onChange={(event) => {
                      const view = CAMERA_VIEWS.find(
                        (entry) => entry.type === event.target.value,
                      );
                      if (view) sendCommand(view.type);
                    }}
                  >
                    <option value="" disabled>
                      Góc nhìn
                    </option>
                    {CAMERA_VIEWS.map((view) => (
                      <option key={view.type} value={view.type}>
                        {view.label}
                      </option>
                    ))}
                  </select>
                  {joints.length > 0 && (
                    <button
                      id="atlas-motion-toggle"
                      type="button"
                      className="button-secondary !min-h-10 !px-3 !py-1.5 text-xs !font-normal aria-pressed:!border-cobalt aria-pressed:!text-cobalt pointer-coarse:!min-h-11 pointer-coarse:text-base max-sm:order-last max-sm:basis-full"
                      aria-pressed={inMotion}
                      disabled={!canMove}
                      onClick={() => (inMotion ? closeMotion() : openMotion())}
                    >
                      Chuyển động
                    </button>
                  )}
                  {/* Rarely changed settings: a small menu instead of a full-width band. Closes when focus leaves or on Esc. */}
                  <details
                    className="group relative max-sm:flex-1"
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget))
                        event.currentTarget.open = false;
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Escape" || !event.currentTarget.open)
                        return;
                      event.stopPropagation();
                      event.currentTarget.open = false;
                      event.currentTarget.querySelector("summary")?.focus();
                    }}
                  >
                    <summary className="button-secondary !min-h-10 cursor-pointer list-none gap-1.5 !px-3 !py-1.5 text-xs !font-normal pointer-coarse:!min-h-11 pointer-coarse:text-base max-sm:w-full max-sm:justify-between max-sm:text-base [&::-webkit-details-marker]:hidden">
                      Hiển thị
                      <Icon
                        name="chevron-down"
                        className="size-3.5 transition-transform group-open:rotate-180"
                      />
                    </summary>
                    <div className="absolute right-0 top-full z-30 mt-2 w-64 space-y-1 rounded-xl border border-rule bg-sheet p-2 shadow-lg">
                      <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-xs font-medium text-ink hover:bg-surface">
                        <input
                          type="checkbox"
                          checked={learning.projection === "orthographic"}
                          onChange={(event) =>
                            setLearning((current) => ({
                              ...current,
                              projection: event.target.checked
                                ? "orthographic"
                                : "perspective",
                            }))
                          }
                          className="size-4 accent-cobalt"
                        />
                        Chiếu trực giao
                      </label>
                      <div className="flex min-h-10 items-center gap-2.5 px-2 text-xs">
                        <label
                          htmlFor="atlas-muscle-opacity"
                          className="shrink-0 font-medium text-ink"
                        >
                          Độ đậm cơ
                        </label>
                        <input
                          id="atlas-muscle-opacity"
                          type="range"
                          min="15"
                          max="100"
                          step="5"
                          value={Math.round(muscleOpacity * 100)}
                          onChange={(event) =>
                            setMuscleOpacity(Number(event.target.value) / 100)
                          }
                          className="!min-h-10 min-w-0 flex-1 !border-0 !bg-transparent !p-0 accent-cobalt"
                        />
                        <output
                          htmlFor="atlas-muscle-opacity"
                          className="w-9 text-right font-mono text-ink tabular-nums"
                        >
                          {Math.round(muscleOpacity * 100)}%
                        </output>
                      </div>
                      <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-xs font-medium text-ink hover:bg-surface">
                        <input
                          type="checkbox"
                          checked={recall.enabled}
                          onChange={(event) => recall.setEnabled(event.target.checked)}
                          className="size-4 accent-cobalt"
                        />
                        Hỏi trước khi xem
                      </label>
                    </div>
                  </details>
                </div>
              </div>
            </div>
            <div
              id="atlas-3d-stage"
              tabIndex={-1}
              data-free-rotate={freeRotate}
              className={`relative scroll-mt-3 bg-surface ${inMotion ? "h-[clamp(12rem,42svh,42.5rem)] lg:h-[clamp(24rem,calc(100dvh-26rem),46rem)]" : "h-[clamp(12rem,58svh,42.5rem)] lg:h-[clamp(30rem,calc(100dvh-13rem),46rem)]"}`}
            >
              <Atlas3DCanvas
                bundleUrl={bundle.url}
                structures={manifest.structures}
                {...view}
                pickBeyondTargets={question !== null}
                thicknessId={asking ? null : thicknessId}
                materialStudy={area === "hip" && materialStudy && !asking}
                showSurfaceLabels={
                  area === "hip" && showSurfaceLabels
                }
                studyRetry={studyRetry}
                onStudyStatus={setStudyStatus}
                quality="detailed"
                presentation={colorMode}
                learningMode
                projection={learning.projection}
                showStructureLabels
                command={command}
                motion={inMotion ? motion : null}
                onMotionError={() => setMotionRefused(true)}
                onSelect={selectStructure}
                onClear={clearSelection}
                controls={
                <div
                  role="toolbar"
                  aria-label="Thu phóng mô hình"
                  className="absolute right-3 top-3 z-10 flex flex-col overflow-hidden rounded-lg border border-rule bg-sheet/95 shadow-sm [&>button]:!min-h-10 [&>button]:!min-w-10 [&>button]:!rounded-none [&>button]:!border-0 pointer-coarse:[&>button]:!min-h-11 pointer-coarse:[&>button]:!min-w-11"
                >
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Phóng to"
                    title="Phóng to (+)"
                    onClick={() => sendCommand("zoom-in")}
                  >
                    <Icon name="plus" className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="icon-button border-t !border-t-rule"
                    aria-label="Thu nhỏ"
                    title="Thu nhỏ (−)"
                    onClick={() => sendCommand("zoom-out")}
                  >
                    <Icon name="minus" className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="icon-button border-t !border-t-rule"
                    aria-label={frameLabel}
                    title={frameLabel}
                    onClick={() => sendCommand(inMotion ? "joint" : selectedId ? "focus" : "reset")}
                  >
                    <Icon name="target" className="size-4" />
                  </button>
                  {/* The slider lies outside the part that fills the screen. */}
                  {fullscreen !== null && !inMotion && (
                    <button
                      type="button"
                      className="icon-button border-t !border-t-rule"
                      aria-pressed={fullscreen}
                      aria-label="Toàn màn hình"
                      title={fullscreen ? "Thoát toàn màn hình (Esc)" : "Toàn màn hình"}
                      onClick={() =>
                        // Refusal (no user activation, embedded frame) leaves the stage as it is.
                        (fullscreen
                          ? document.exitFullscreen()
                          : document
                              .getElementById("atlas-3d-stage")
                              ?.requestFullscreen()
                        )?.catch(() => {})
                      }
                    >
                      <Icon name="expand" className="size-4" />
                    </button>
                  )}
                </div>
                }
              />
              <RecallPrompt recall={recall} structures={manifest.structures} />
              {searchTargetIds.size > 0 && (
                <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex justify-start">
                  <p className="max-w-full rounded-md border border-rule bg-sheet/95 px-2 py-1 text-[11px] leading-5 text-ink">
                    <span className="mr-1.5 inline-block size-2 rounded-full bg-cobalt" aria-hidden="true" />
                    Tô xuyên lớp để định vị
                  </p>
                </div>
              )}
              {thicknessId && selectedVisible && !question && !inMotion && (
                <div className="absolute inset-x-3 bottom-3 rounded-lg border border-rule bg-sheet/95 p-3 text-xs text-ink">
                  <p className="font-semibold">
                    Độ dày ước lượng · cấu trúc đã chọn
                  </p>
                  {/* Displayed colors of the thickness shader stops in tissue-materials.ts (after ACES + sRGB). */}
                  <div
                    className="mt-2 h-2 rounded-full bg-[linear-gradient(to_right,#3173d0,#84d9dc_33%,#e7cb5b_66%,#e32424)]"
                    aria-hidden="true"
                  />
                  <div className="mt-1 flex justify-between font-mono text-xs">
                    <span>0 mm</span>
                    <span>50 mm</span>
                    <span>100+ mm</span>
                  </div>
                  <p className="mt-1 text-xs text-slate">
                    Thang màu định tính · Xám: chưa tính được
                  </p>
                </div>
              )}
              {visibleCount === 0 && !question && (
                <div
                  className="absolute inset-x-4 bottom-4 rounded-xl border border-rule bg-sheet p-4 text-center text-sm text-slate"
                  role="status"
                >
                  <p>Không có cấu trúc nào đang hiển thị.</p>
                  <button
                    type="button"
                    className="button-secondary mt-3"
                    onClick={restoreVisibility}
                  >
                    Khôi phục hiển thị
                  </button>
                </div>
              )}
            </div>
            {inMotion && (
              <JointMotionPanel
                target={motionOn}
                joints={joints}
                selectedId={selectedId}
                askFirst={motionOn.askFirst}
                refused={motionRefused}
                onShow={showMotion}
                onTarget={(target) => setMotionOn({ ...target, area, askFirst: false })}
                onClose={closeMotion}
              />
            )}
            {/* Touch only: the free-rotate switch. Mouse gestures are described in the canvas's aria-label. */}
            <div className="hidden flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-rule px-4 py-3 text-xs leading-5 text-slate pointer-coarse:flex">
              <p className="hidden pointer-coarse:block">
                {freeRotate
                  ? "Đang xoay tự do: vuốt trên mô hình không cuộn trang."
                  : "Kéo ngang để xoay · Vuốt dọc để cuộn trang · Chụm để thu phóng"}
              </p>
              <button
                type="button"
                aria-pressed={freeRotate}
                onClick={() => setFreeRotate((on) => !on)}
                className="button-secondary hidden pointer-coarse:inline-flex"
              >
                {freeRotate ? "Tắt xoay tự do" : "Xoay tự do"}
              </button>
            </div>
          </div>
        </div>

        <AtlasLearningInspector
          key={`${area}-${learning.step}`}
          defaultTab={selectedId ? "knowledge" : searchTargetIds.size ? "structures" : "overview"}
          selectedId={selectedId}
          overview={
            <RegionLearningOverview
              area={area}
              areaLabel={areaLabel}
            />
          }
          structures={searchPanel}
          knowledge={knowledgePanel}
          sources={
            <RegionLearningSources
              area={area}
              areaLabel={areaLabel}
              selectedId={selectedId}
              selectedEnglish={selected?.english ?? null}
            />
          }
        />
      </div>
      {area === "hip" && (
        <details className="panel overflow-hidden">
          <summary className="min-h-12 cursor-pointer px-4 py-3 text-xs font-semibold text-slate">
            Vật liệu mô phỏng & mẫu quan sát cận cảnh
          </summary>
          <div className="p-3">
            <HipMaterialStudyControls
              enabled={materialStudy}
              status={studyStatus}
              onEnabled={setMaterialStudy}
              onSample={openStudySample}
              onRetry={() => setStudyRetry((value) => value + 1)}
              showLabels={showSurfaceLabels}
              onLabels={setShowSurfaceLabels}
            />
          </div>
        </details>
      )}
    </section>
  );
}
