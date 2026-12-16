"use client";

import { ClinicalEvidencePanel } from "./ClinicalEvidencePanel";
import { TriggerSourceAnatomy } from "./TriggerSourceAnatomy";
import { TriggerPainLocator } from "./TriggerPainLocator";
import { ContextualAnatomyViewer } from "./atlas3d/ContextualAnatomyViewer";
import { triggerPainRegion } from "@/lib/clinical/contextual-anatomy";
import { TRIGGER_POINT_EVIDENCE, TRIGGER_GENERAL_EVIDENCE } from "@/lib/clinical/evidence-trigger";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./WorkspaceUI";
import { SectionNav, UrgentSignsBlock, replaceQuery, useRevealOnPick } from "./ClinicalPageParts";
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

const MODE_PARAM: Record<LookupMode, string | null> = {
  muscle_to_pain: null,
  pain_to_muscle: "pain",
  handbook: "handbook",
};

export function TriggerPointExplorer({
  initialMode = "muscle_to_pain",
  initialMuscle = null,
  initialSite = null,
}: {
  initialMode?: LookupMode;
  initialMuscle?: string | null;
  initialSite?: string | null;
}) {
  const [lookupMode, setLookupMode] = useState<LookupMode>(initialMode);
  const [selectedMuscleId, setSelectedMuscleId] = useState<TriggerPointMuscleId>(
    TRIGGER_POINT_MUSCLES.find((m) => m.id === initialMuscle)?.id ?? "infraspinatus",
  );
  const [selectedPainSiteId, setSelectedPainSiteId] = useState<PainSiteId>(
    PAIN_SITE_CULPRIT_MAP.find((site) => site.id === initialSite)?.id ?? "anterior_shoulder",
  );
  const [bodySide, setBodySide] = useState<"both" | "anterior" | "posterior">(
    "both",
  );
  const [fromSite, setFromSite] = useState<PainSiteId | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const reveal = useRevealOnPick(resultRef);
  const activeMuscle = getTriggerPointMuscle(selectedMuscleId);

  useEffect(() => {
    replaceQuery({
      trp: MODE_PARAM[lookupMode],
      muscle: lookupMode === "muscle_to_pain" ? selectedMuscleId : null,
      site: lookupMode === "pain_to_muscle" ? selectedPainSiteId : null,
    });
  }, [lookupMode, selectedMuscleId, selectedPainSiteId]);

  function selectMuscle(
    id: TriggerPointMuscleId,
    from: PainSiteId | null = null,
    show = true,
  ) {
    setSelectedMuscleId(id);
    setLookupMode("muscle_to_pain");
    setFromSite(from);
    if (show) reveal();
  }

  function selectPainSite(id: PainSiteId) {
    setSelectedPainSiteId(id);
    setBodySide(getPainSite(id).view);
    reveal();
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
                    if (target) selectMuscle(target.id, null, false);
                  }}
                />
                <details className="border-t border-rule text-xs">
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

          <div ref={resultRef} className="@container space-y-4 rounded-lg border border-rule bg-sheet p-4 shadow-xs sm:p-5">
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
          <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-slate">
            {muscle.summary}
          </p>
        </div>
      </div>

      <SectionNav label="Các phần của trang cơ" sections={MUSCLE_SECTIONS} />

      <UrgentSignsBlock
        id="tp-stop"
        title="Không ấn và chuyển khám khi"
        signs={muscle.contraindications.map((signs) => ({ signs }))}
      />

      <p className="max-w-[60ch] text-sm leading-6 text-slate">
        <strong className="font-display text-ink">Giả thuyết và giới hạn cơ chế: </strong>
        {muscle.mechanism}
      </p>

      <section id="tp-anatomy" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          Thành phần, lớp giải phẫu và phạm vi nghiên cứu
        </h3>
        <div className="grid gap-2 @lg:grid-cols-2">
          {muscle.components.map((c) => (
            <div key={c.latin} className="border-t border-rule pt-3 text-sm leading-6">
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
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-rule bg-sheet px-3 text-xs font-semibold text-ink hover:border-rule-strong pointer-coarse:min-h-11"
            >
              {site.shortName}
              <Icon name="arrow-right" className="size-3.5" />
            </button>
          ))}
        </div>
      )}

      <section id="tp-talk" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          1. Trao đổi triệu chứng &amp; giới hạn tiếp xúc
        </h3>
        <div className="grid gap-x-4 gap-y-3 @2xl:grid-cols-3">
          <PalpationCard label="Tư thế quan sát" value={muscle.palpation.clientPosition} />
          <PalpationCard label="Vùng giải phẫu định hướng (không phải tọa độ ấn)" value={muscle.palpation.bonyLandmarks} />
          <PalpationCard
            label="Giới hạn tiếp xúc"
            value={muscle.palpation.underFingerFeel}
          />
        </div>
        <p className="max-w-[60ch] text-sm leading-6 text-ink">
          <strong>Ghi nhận phản ứng: </strong>
          {muscle.palpation.clientResponse}
        </p>
      </section>

      <section id="tp-related" className="scroll-mt-16 space-y-2">
        <h3 className="font-display text-base font-bold text-ink">
          2. Cơ liên quan &amp; cấu trúc lân cận cần phân biệt
        </h3>
        <div className="text-sm leading-6">
          <p className="font-semibold text-ink">{muscle.chain.overloadedState}</p>
          <p className="mt-1 max-w-[60ch] text-slate">{muscle.chain.biomechanicalReason}</p>
          <div className="mt-3 grid gap-x-4 gap-y-3 @lg:grid-cols-2">
            <div className="border-t border-rule pt-3">
              <span className="text-xs font-semibold text-slate">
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
            <div className="border-t border-rule pt-3">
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
        <p className="max-w-[60ch] text-sm leading-6 text-slate">
          Các mục dưới là ví dụ thực hành do ứng dụng biên soạn để chọn theo triệu chứng và khả năng. Chúng không phải trình tự điều trị đã được nghiên cứu cho từng cơ; có thể bỏ qua mục mô mềm. Không có ngưỡng lực ấn, số giây hay quy trình ấn giữ kết hợp kéo giãn (Pin &amp; Stretch) chuẩn hóa.
        </p>
        <p className="text-sm font-semibold leading-6 text-crimson">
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
        <p className="text-xs font-semibold text-slate">Đau có thể có nhiều nguyên nhân</p>
        <h2 tabIndex={-1} className="mt-1.5 font-display text-xl font-bold tracking-tight text-ink outline-none sm:text-2xl">
          {site.name}
        </h2>
        <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-slate">
          {site.victimLabel}
        </p>
      </div>

      <UrgentSignsBlock title="Dừng tra cứu và đi khám khi có" signs={site.urgentSigns} />

      <div className="space-y-4">
        {site.culprits.map((c) => {
          const muscle = getTriggerPointMuscle(c.muscleId);
          return (
            <article key={c.muscleId} className="border-t border-rule pt-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-bold text-ink">
                  Nhóm cơ để tham khảo: {muscle.shortName}
                </h3>
                <span className="font-mono text-[11px] text-slate">
                  {muscle.latinName}
                </span>
              </div>
              <p className="mt-1 max-w-[60ch] leading-6 text-slate">{c.whyDeceptive}</p>
              <button
                type="button"
                onClick={() => onSelectMuscle(c.muscleId)}
                aria-label={`Xem nội dung và giới hạn: ${muscle.shortName}`}
                className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-semibold text-cobalt hover:underline"
              >
                Xem nội dung và giới hạn
                <Icon name="arrow-right" className="size-4" />
              </button>
            </article>
          );
        })}
      </div>

      <p className="max-w-[60ch] text-sm leading-6 text-slate">
        <strong className="text-ink">Giới hạn tra cứu: </strong>
        Vùng chọn triệu chứng chỉ giúp điều hướng; chưa có nguồn ánh xạ các tọa độ trigger point hoặc vùng đau lan cũ. Đau tái hiện khi sờ không xác nhận một cơ là nguồn đau duy nhất; không dùng hình minh họa để tự ấn sâu hoặc loại trừ bệnh khớp, thần kinh, mạch máu hay nội tạng.
      </p>
    </>
  );
}

function HandbookPanel() {
  const f = PALPATION_FUNDAMENTALS;
  return (
    <div className="@container space-y-4 rounded-lg border border-rule bg-sheet p-4 shadow-xs sm:p-5">
      <ClinicalEvidencePanel evidence={TRIGGER_GENERAL_EVIDENCE} />
      <div className="border-b border-rule pb-4">
        <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
          {f.title}
        </h2>
        <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-slate">
          {f.ptScope}
        </p>
      </div>

      <UrgentSignsBlock title="Dấu hiệu cần chuyển khám hoặc cấp cứu" signs={f.urgentSigns} />

      <p className="max-w-[60ch] text-sm leading-6 text-slate">
        <strong className="font-display text-ink">Giả thuyết tích hợp (Shah / Simons): </strong>
        {f.hypothesis}
      </p>

      <section>
        <h3 className="font-display text-base font-bold text-ink">
          Tiêu chí đồng thuận và độ tin cậy sờ nắn
        </h3>
        <div className="mt-2 grid gap-x-4 gap-y-3 @lg:grid-cols-2">
          {f.diagnosticCriteria.map((c) => (
            <div
              key={c.code}
              className="border-t border-rule pt-3 text-sm leading-6"
            >
              <p className="font-display font-bold text-ink">
                <span className="mr-1.5 font-mono text-cobalt">{c.code}.</span>
                {c.name}
              </p>
              <p className="mt-1 text-slate">{c.feel}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-base font-bold text-ink">
          Thông tin về sờ nắn và giới hạn
        </h3>
        <div className="mt-2 grid gap-x-4 gap-y-3 @2xl:grid-cols-3">
          {f.techniques.map((t) => (
            <div
              key={t.name}
              className="border-t border-rule pt-3 text-sm leading-6"
            >
              <p className="font-display font-bold text-ink">{t.name}</p>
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
        <div className="mt-2 grid gap-x-4 gap-y-3 @2xl:grid-cols-3">
          {f.pressureScale.map((p) => (
            <div
              key={p.level}
              className={`text-sm leading-6 ${
                /^Dừng/.test(p.level) ? "rounded-md border border-crimson/40 bg-crimson-soft p-3" : "border-t border-rule pt-3"
              }`}
            >
              <p className={`font-display font-bold ${/^Dừng/.test(p.level) ? "text-crimson" : "text-ink"}`}>
                {p.level}
              </p>
              <p className="mt-1 text-slate">{p.meaning}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-base font-bold text-ink">
          Phân biệt điểm đau hoạt động (active), tiềm ẩn (latent) và đau cơ sau tập (DOMS)
        </h3>
        <div className="mt-2 grid gap-x-4 gap-y-3 @lg:grid-cols-2">
          {f.differentials.map((d) => (
            <div
              key={d.name}
              className="border-t border-rule pt-3 text-sm leading-6"
            >
              <p className="font-display font-bold text-ink">{d.name}</p>
              <p className="mt-1 text-slate">{d.vs}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="max-w-[60ch] text-sm leading-6 text-slate">
        <strong className="font-display text-ink">Foam roll: bằng chứng và giới hạn cơ chế: </strong>
        {f.smrMechanism}
      </p>

    </div>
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
    <div className="border-t border-rule pt-3 text-sm">
      <p className="text-xs font-semibold text-slate">
        {label}
      </p>
      <p className="mt-1 leading-6 text-ink">{value}</p>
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
    <li className="border-t border-rule pt-3 text-sm leading-6">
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
