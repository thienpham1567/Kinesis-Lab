"use client";

import { ClinicalEvidencePanel } from "./ClinicalEvidencePanel";
import { TriggerSourceAnatomy } from "./TriggerSourceAnatomy";
import { TriggerPainLocator } from "./TriggerPainLocator";
import { ContextualAnatomyViewer } from "./atlas3d/ContextualAnatomyViewer";
import { triggerPainRegion } from "@/lib/clinical/contextual-anatomy";
import { TRIGGER_POINT_EVIDENCE, TRIGGER_GENERAL_EVIDENCE } from "@/lib/clinical/evidence-trigger";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./WorkspaceUI";
import {
  CATEGORY_LABELS,
  PALPATION_FUNDAMENTALS,
  PAIN_SITE_CULPRIT_MAP,
  TRIGGER_POINT_MUSCLES,
  getPainSite,
  getTriggerPointMuscle,
  type PainSiteId,
  type TriggerPointCategory,
  type TriggerPointMuscle,
  type TriggerPointMuscleId,
  type UrgentSign,
} from "@/lib/clinical/trigger-point-atlas";
type LookupMode = "muscle_to_pain" | "pain_to_muscle" | "handbook";
const MUSCLE_SECTIONS = [["tp-stop", "Không ấn"], ["tp-anatomy", "Giải phẫu"], ["tp-talk", "Trao đổi"], ["tp-related", "Cơ liên quan"], ["tp-options", "Lựa chọn"], ["tp-gym", "Phòng tạ"]] as const;
const MUSCLE_CATEGORIES: TriggerPointCategory[] = [
  "neck_shoulder",
  "trunk",
  "hip_leg",
];

/** Selection is carried by a check mark and border, not by colour alone. */
function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors pointer-coarse:min-h-11 ${
        selected
          ? "border-cobalt bg-cobalt-soft text-ink"
          : "border-rule bg-sheet text-slate hover:border-rule-strong hover:text-ink"
      }`}
    >
      {selected && <Icon name="check" className="size-3.5 shrink-0" />}
      {children}
    </button>
  );
}

export function TriggerPointExplorer({
  initialMode = "muscle_to_pain",
}: {
  initialMode?: LookupMode;
}) {
  const [lookupMode, setLookupMode] = useState<LookupMode>(initialMode);
  const [selectedMuscleId, setSelectedMuscleId] =
    useState<TriggerPointMuscleId>("infraspinatus");
  const [selectedPainSiteId, setSelectedPainSiteId] =
    useState<PainSiteId>("anterior_shoulder");
  const [bodySide, setBodySide] = useState<"both" | "anterior" | "posterior">(
    "both",
  );
  const [fromSite, setFromSite] = useState<PainSiteId | null>(null);
  const [revealTick, setRevealTick] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const activeMuscle = getTriggerPointMuscle(selectedMuscleId);

  // After a pick, bring the answer into view: below the map on phones, or back to its top.
  // The 3D viewer settles its height a few frames after a switch, so wait for the result to stop moving.
  useEffect(() => {
    if (!revealTick) return;
    let raf = 0;
    let frames = 0;
    let still = 0;
    let lastTop = Number.NaN;
    const step = () => {
      const node = resultRef.current;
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
  }, [revealTick]);

  function selectMuscle(id: TriggerPointMuscleId, from: PainSiteId | null = null) {
    setSelectedMuscleId(id);
    setLookupMode("muscle_to_pain");
    setFromSite(from);
    if (from) setRevealTick((t) => t + 1);
  }

  function selectPainSite(id: PainSiteId) {
    setSelectedPainSiteId(id);
    setBodySide(getPainSite(id).view);
    setRevealTick((t) => t + 1);
  }

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-end gap-3 px-4 py-3.5">
        <div role="group" aria-label="Cách tra cứu" className="tab-bar w-full flex-nowrap sm:w-auto">
          {(
            [
              { id: "muscle_to_pain", label: "Tra cứu theo cơ" },
              { id: "pain_to_muscle", label: "Tra cứu vùng đau" },
              { id: "handbook", label: "Cẩm nang sờ nắn" },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                setLookupMode(mode.id);
                setFromSite(null);
                // Phones show one face so the zones stay large enough to tap.
                setBodySide(
                  window.matchMedia("(max-width: 639px)").matches
                    ? getPainSite(selectedPainSiteId).view
                    : "both",
                );
              }}
              aria-pressed={lookupMode === mode.id}
              className="tab-button min-w-0 flex-1 basis-0 px-2 text-center leading-tight sm:flex-none sm:basis-auto sm:px-[15px]"
            >
              {mode.label}
            </button>
          ))}
        </div>

        {lookupMode === "muscle_to_pain" && (
          <label className="field-label w-full sm:w-80">
            Cơ đang tra cứu
            <select
              className="!mt-1"
              value={selectedMuscleId}
              onChange={(e) =>
                selectMuscle(e.target.value as TriggerPointMuscleId)
              }
            >
              {MUSCLE_CATEGORIES.map((cat) => (
                <optgroup key={cat} label={CATEGORY_LABELS[cat]}>
                  {TRIGGER_POINT_MUSCLES.filter((m) => m.category === cat).map(
                    (m) => (
                      <option key={m.id} value={m.id}>
                        {m.name.split(" — ")[0]}
                      </option>
                    ),
                  )}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>

      {lookupMode === "pain_to_muscle" && (
        <div role="group" aria-label="Chọn vùng đau" className="flex flex-wrap gap-1.5">
          {PAIN_SITE_CULPRIT_MAP.map((site, i) => (
            <Chip
              key={site.id}
              selected={site.id === selectedPainSiteId}
              onClick={() => selectPainSite(site.id)}
            >
              <span className="font-mono tabular-nums text-slate" aria-hidden="true">{i + 1}</span>
              {site.shortName}
            </Chip>
          ))}
        </div>
      )}

      {lookupMode === "handbook" ? (
        <HandbookPanel />
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(340px,420px)_minmax(0,1fr)]">
          <div className="min-w-0 rounded-lg border border-rule bg-sheet p-3.5 shadow-xs lg:sticky lg:top-[5.5rem] lg:self-start lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto">
            {lookupMode === "muscle_to_pain" ? (
              <div className="space-y-3">
                <ContextualAnatomyViewer
                  wholeBody
                  compactChrome
                  context={{ kind: "trigger", id: activeMuscle.id }}
                  title={activeMuscle.shortName}
                  onNavigate={(id) => {
                    const target = TRIGGER_POINT_MUSCLES.find((m) => m.id === id);
                    if (target) selectMuscle(target.id);
                  }}
                />
                <details className="rounded-lg border border-rule text-xs">
                  <summary className="min-h-11 cursor-pointer px-3 py-3 font-semibold text-ink">Đối chiếu hình giải phẫu có nguồn</summary>
                  <div className="px-3 pb-3"><TriggerSourceAnatomy muscle={activeMuscle} /></div>
                </details>
              </div>
            ) : (
              <div className="space-y-3">
                <TriggerPainLocator selectedId={selectedPainSiteId} side={bodySide} onSide={setBodySide} onSelect={selectPainSite}/>
                <ContextualAnatomyViewer
                  wholeBody
                  compactChrome
                  context={{ kind: "region", id: triggerPainRegion(selectedPainSiteId) ?? "" }}
                  title={`Giải phẫu vùng · ${getPainSite(selectedPainSiteId).shortName}`}
                />
                <p className="text-xs leading-5 text-slate">Mô hình chỉ giúp định hướng vùng đang tra cứu. Chọn cấu trúc không xác định nguồn đau hoặc chẩn đoán.</p>
              </div>
            )}
          </div>

          <div ref={resultRef} className="space-y-4 rounded-lg border border-rule bg-sheet p-4 shadow-xs sm:p-5">
            {lookupMode === "muscle_to_pain" && fromSite && (
              <button
                type="button"
                onClick={() => {
                  setLookupMode("pain_to_muscle");
                  setFromSite(null);
                  selectPainSite(fromSite);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-cobalt hover:underline"
              >
                <Icon name="arrow-left" className="size-4" />
                Quay lại vùng: {getPainSite(fromSite).name}
              </button>
            )}
            {lookupMode === "muscle_to_pain" ? (
              <MuscleClinicalPanel
                muscle={activeMuscle}
                onJumpToPainSite={(id) => {
                  selectPainSite(id);
                  setLookupMode("pain_to_muscle");
                }}
              />
            ) : (
              <PainSitePanel
                siteId={selectedPainSiteId}
                onSelectMuscle={(id) => selectMuscle(id, selectedPainSiteId)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MuscleClinicalPanel({
  muscle,
  onJumpToPainSite,
}: {
  muscle: TriggerPointMuscle;
  onJumpToPainSite: (id: PainSiteId) => void;
}) {
  const relatedSites = PAIN_SITE_CULPRIT_MAP.filter((site) =>
    site.culprits.some((c) => c.muscleId === muscle.id),
  );

  return (
    <>
      <ClinicalEvidencePanel evidence={TRIGGER_POINT_EVIDENCE[muscle.id]} />
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule pb-4">
        <div className="min-w-0 flex-1">
          <span className="rounded bg-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-ink">
            {muscle.latinName}
          </span>
          <h2 tabIndex={-1} className="mt-1.5 font-display text-xl font-bold tracking-tight text-ink outline-none sm:text-2xl">
            {muscle.name}
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate">
            {muscle.summary}
          </p>
        </div>
      </div>

      <nav
        aria-label="Các phần của trang cơ"
        className="sticky top-0 z-10 -mx-4 flex gap-1 overflow-x-auto border-b border-rule bg-sheet px-3 py-1 [scrollbar-width:none] sm:-mx-5 sm:px-4"
      >
        {MUSCLE_SECTIONS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-11 shrink-0 items-center rounded-md px-2.5 text-xs font-semibold text-slate hover:bg-cobalt-soft hover:text-cobalt"
          >
            {label}
          </a>
        ))}
      </nav>

      <UrgentSignsBlock
        id="tp-stop"
        title="Không ấn và chuyển khám khi"
        signs={muscle.contraindications.map((signs) => ({ signs }))}
      />

      <div className="space-y-2.5 rounded-md border border-rule bg-canvas/60 p-3.5 text-xs leading-6 text-ink">
        <div>
          <span className="font-display font-bold text-ink">
            Giả thuyết và giới hạn cơ chế:{" "}
          </span>
          {muscle.mechanism}
        </div>
      </div>

      <section id="tp-anatomy" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          Thành phần, lớp giải phẫu và phạm vi nghiên cứu
        </h3>
        <div className="grid gap-2 md:grid-cols-2">
          {muscle.components.map((c) => (
            <div key={c.latin} className="rounded-md border border-rule bg-canvas/60 p-3 text-xs leading-5">
              <p className="font-display font-bold text-ink">
                {c.name} <span className="font-mono text-[11px] font-normal text-slate">{c.latin}</span>
              </p>
              <p className="mt-1 text-ink">
                <strong>Lớp/vị trí: </strong>
                {c.layer}
              </p>
              <p className="mt-1 text-slate">
                <strong>Nghiên cứu trigger point: </strong>
                {c.trpStudy}
              </p>
            </div>
          ))}
        </div>

      </section>

      {relatedSites.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="self-center text-xs font-semibold text-slate">
            Vùng đau liên quan để tra cứu:
          </span>
          {relatedSites.map((site) => (
            <button
              key={site.id}
              type="button"
              onClick={() => onJumpToPainSite(site.id)}
              className="rounded-full border border-rule bg-sheet px-2.5 py-1 text-xs font-semibold text-ink hover:border-rule-strong"
            >
              {site.shortName} →
            </button>
          ))}
        </div>
      )}

      <section id="tp-talk" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          1. Trao đổi triệu chứng &amp; giới hạn tiếp xúc
        </h3>
        <div className="grid gap-2 text-xs md:grid-cols-3">
          <PalpationCard label="Tư thế quan sát" value={muscle.palpation.clientPosition} />
          <PalpationCard label="Vùng giải phẫu định hướng (không phải tọa độ ấn)" value={muscle.palpation.bonyLandmarks} />
          <PalpationCard
            label="Giới hạn tiếp xúc"
            value={muscle.palpation.underFingerFeel}
          />
        </div>
        <div className="rounded-md border border-rule bg-canvas/70 px-3 py-2.5 text-xs leading-6 text-ink">
          <strong>Ghi nhận phản ứng: </strong>
          {muscle.palpation.clientResponse}
        </div>
      </section>

      <section id="tp-related" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          2. Cơ liên quan &amp; cấu trúc lân cận cần phân biệt
        </h3>
        <div className="rounded-lg border border-rule bg-canvas/60 p-4 text-xs leading-6">
          <p>
            <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs font-bold text-ink">
              {muscle.chain.overloadedState}
            </span>
          </p>
          <p className="mt-2 text-slate">{muscle.chain.biomechanicalReason}</p>
          <div className="mt-3 grid gap-2.5 md:grid-cols-2">
            <div className="rounded border border-cleared/30 bg-cleared-soft/50 p-2.5">
              <span className="inline-block rounded bg-cleared px-1.5 py-1 font-mono text-xs font-bold text-on-cleared">
                Vận động/bài tập có thể cân nhắc sau đánh giá
              </span>
              <p className="mt-1.5 font-display font-bold text-ink">
                {muscle.chain.antagonistOrInhibited.muscles}
              </p>
              <p className="mt-1 text-slate">
                {muscle.chain.antagonistOrInhibited.whyRelated}
              </p>
              <p className="mt-1.5 text-ink">
                <strong>Ví dụ nếu phù hợp: </strong>
                {muscle.chain.antagonistOrInhibited.activationExercise}
              </p>
            </div>
            <div className="rounded border border-rule bg-sheet p-2.5">
              <span className="text-xs font-semibold text-slate">
                Cấu trúc lân cận cần phân biệt
              </span>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-ink">
                {muscle.chain.satelliteTriggerPoints.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="tp-options" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          3. Các lựa chọn và giới hạn thực hành
        </h3>
        <p className="text-xs leading-6 text-slate">
          Các mục dưới là ví dụ thực hành do ứng dụng biên soạn để chọn theo triệu chứng và khả năng. Chúng không phải trình tự điều trị đã được nghiên cứu cho từng cơ; có thể bỏ qua mục mô mềm. Không có ngưỡng lực ấn, số giây hay quy trình Pin &amp; Stretch chuẩn hóa.
        </p>
        <p className="text-xs font-semibold leading-6 text-crimson">
          Dừng ngay nếu đau nhói, tê hoặc khó chịu tăng.
        </p>
        <ol className="grid gap-2.5">
          <ProtocolStep n={1} title="Tự chăm sóc: giới hạn và lựa chọn">
            <p>
              <strong>Dụng cụ / tiếp cận: </strong>
              {muscle.protocol.step1Release.tool}
            </p>
            <p>
              <strong>Vị trí cần tránh: </strong>
              {muscle.protocol.step1Release.placement}
            </p>
          </ProtocolStep>
          <ProtocolStep n={2} title="Vận động trong khả năng phù hợp">
            <p>{muscle.protocol.step2Mobility}</p>
          </ProtocolStep>
          <ProtocolStep n={3} title="Tập cơ theo đánh giá và mục tiêu">
            <p>{muscle.protocol.step3Activation}</p>
          </ProtocolStep>
          <ProtocolStep n={4} title="Tải lại &amp; chỉnh kỹ thuật nâng tạ">
            <p>{muscle.protocol.step4LoadCue}</p>
          </ProtocolStep>
        </ol>
      </section>

      <section id="tp-gym" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          4. Tình huống phòng tạ có thể làm triệu chứng tăng
        </h3>
        <ul className="max-w-3xl list-disc space-y-1 pl-5 text-sm leading-6 text-slate">
          {muscle.gymTriggers.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
        <p className="text-xs text-slate">Danh sách không ấn và dấu hiệu chuyển khám nằm ở đầu trang.</p>
      </section>
    </>
  );
}

function PainSitePanel({
  siteId,
  onSelectMuscle,
}: {
  siteId: PainSiteId;
  onSelectMuscle: (id: TriggerPointMuscleId) => void;
}) {
  const site = getPainSite(siteId);

  return (
    <>
      <ClinicalEvidencePanel evidence={TRIGGER_GENERAL_EVIDENCE} />
      <div className="border-b border-rule pb-4">
        <span className="rounded bg-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-ink">
          Đau có thể có nhiều nguyên nhân
        </span>
        <h2 tabIndex={-1} className="mt-1.5 font-display text-xl font-bold tracking-tight text-ink outline-none sm:text-2xl">
          {site.name}
        </h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate">
          {site.victimLabel}
        </p>
      </div>

      <UrgentSignsBlock title="Dừng tra cứu và đi khám khi có" signs={site.urgentSigns} />

      <div className="space-y-3">
        {site.culprits.map((c) => {
          const muscle = getTriggerPointMuscle(c.muscleId);
          return (
            <button
              key={c.muscleId}
              type="button"
              onClick={() => onSelectMuscle(c.muscleId)}
              className="w-full rounded-lg border border-rule bg-canvas/60 p-4 text-left text-xs transition-colors hover:border-cobalt"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-ink">
                  Nhóm cơ để tham khảo: {muscle.shortName}
                </h3>
                <span className="font-mono text-[11px] text-slate">
                  {muscle.latinName}
                </span>
              </div>
              <p className="mt-2 leading-6 text-slate">{c.whyDeceptive}</p>
              <p className="mt-2 font-semibold text-cobalt">
                Xem nội dung và giới hạn theo nhóm cơ →
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-md border border-rule bg-surface/70 p-3.5 text-xs leading-6 text-ink">
        <strong>Giới hạn tra cứu: </strong>
        Vùng chọn triệu chứng chỉ giúp điều hướng; chưa có nguồn ánh xạ các tọa độ trigger point hoặc vùng đau lan cũ. Đau tái hiện khi sờ không xác nhận một cơ là nguồn đau duy nhất; không dùng hình minh họa để tự ấn sâu hoặc loại trừ bệnh khớp, thần kinh, mạch máu hay nội tạng.
      </div>
    </>
  );
}

function HandbookPanel() {
  const f = PALPATION_FUNDAMENTALS;
  return (
    <div className="space-y-4 rounded-lg border border-rule bg-sheet p-4 shadow-xs sm:p-5">
      <ClinicalEvidencePanel evidence={TRIGGER_GENERAL_EVIDENCE} />
      <div className="border-b border-rule pb-4">
        <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
          {f.title}
        </h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate">
          {f.ptScope}
        </p>
      </div>

      <UrgentSignsBlock title="Dấu hiệu cần chuyển khám hoặc cấp cứu" signs={f.urgentSigns} />

      <div className="rounded-md border border-cobalt/25 bg-cobalt-soft/50 p-3.5 text-xs leading-6 text-ink">
        <span className="font-display font-bold text-cobalt">
          Giả thuyết tích hợp (Shah / Simons):{" "}
        </span>
        {f.hypothesis}
      </div>

      <section>
        <h3 className="font-display text-base font-bold text-ink">
          Tiêu chí đồng thuận và độ tin cậy sờ nắn
        </h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {f.diagnosticCriteria.map((c) => (
            <div
              key={c.code}
              className="rounded-md border border-rule bg-canvas/60 p-3 text-xs"
            >
              <p className="font-display font-bold text-ink">
                <span className="mr-1.5 font-mono text-cobalt">{c.code}.</span>
                {c.name}
              </p>
              <p className="mt-1 leading-5 text-slate">{c.feel}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-base font-bold text-ink">
          Thông tin về sờ nắn và giới hạn
        </h3>
        <div className="mt-2 grid gap-2 md:grid-cols-3">
          {f.techniques.map((t) => (
            <div
              key={t.name}
              className="rounded-md border border-rule bg-canvas/60 p-3 text-xs leading-5"
            >
              <p className="font-mono text-[11px] font-bold text-cobalt">
                {t.name}
              </p>
              <p className="mt-1.5 text-ink">
                <strong>Khi nào: </strong>
                {t.when}
              </p>
              <p className="mt-1 text-slate">
                <strong>Cách làm: </strong>
                {t.how}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-base font-bold text-ink">
          Giới hạn tiếp xúc và dấu hiệu cần dừng
        </h3>
        <div className="mt-2 grid gap-2 md:grid-cols-3">
          {f.pressureScale.map((p) => (
            <div
              key={p.level}
              className={`rounded-md border p-3 text-xs ${
                /^Dừng/.test(p.level) ? "border-crimson/40 bg-crimson-soft" : "border-rule bg-canvas/60"
              }`}
            >
              <p className={`font-display text-xs font-bold ${/^Dừng/.test(p.level) ? "text-crimson" : "text-ink"}`}>
                {p.level}
              </p>
              <p className="mt-1 leading-5 text-slate">{p.meaning}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-base font-bold text-ink">
          Phân biệt Active TrP · Latent TrP · DOMS
        </h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {f.differentials.map((d) => (
            <div
              key={d.name}
              className="rounded-md border border-rule bg-canvas/60 p-3 text-xs"
            >
              <p className="font-display font-bold text-ink">{d.name}</p>
              <p className="mt-1 leading-5 text-slate">{d.vs}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="rounded-md border border-cleared/30 bg-cleared-soft/50 p-3.5 text-xs leading-6 text-ink">
        <span className="font-display font-bold text-cleared">
          Foam roll: bằng chứng và giới hạn cơ chế:{" "}
        </span>
        {f.smrMechanism}
      </div>

    </div>
  );
}

/** Safety stops lead each page; crimson is kept for this block and emergency actions only. */
function UrgentSignsBlock({
  id,
  title,
  signs,
}: {
  id?: string;
  title: string;
  signs: (Partial<UrgentSign> & { signs: string })[];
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
            <span>{s.signs}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PalpationCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-rule bg-canvas/60 p-3">
      <p className="text-xs font-semibold text-slate">
        {label}
      </p>
      <p className="mt-1 leading-5 text-ink">{value}</p>
    </div>
  );
}

function ProtocolStep({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  // Steps are a sequence, not a risk scale: one neutral surface, numbered in the action colour.
  return (
    <li className="rounded-lg border border-rule bg-canvas/60 p-3.5 text-xs leading-6">
      <p className="font-display font-bold text-ink">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded bg-cobalt font-mono text-[11px] text-on-cobalt">
          {n}
        </span>
        {title}
      </p>
      <div className="mt-1.5 space-y-1 text-ink">{children}</div>
    </li>
  );
}
