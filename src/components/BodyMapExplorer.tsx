"use client";

import { ClinicalEvidencePanel } from "./ClinicalEvidencePanel";
import { MusclePlateCredit } from "./MusclePlateCredit";
import { ANATOMY_REGION_EVIDENCE } from "@/lib/clinical/evidence-anatomy";
import { useEffect, useRef, useState } from "react";
import {
  ANATOMY_REGIONS,
  REGION_FOUNDATIONS,
  matchClientIssuesToRegions,
  type AnatomyRegion,
  type AnatomyRegionId,
} from "@/lib/clinical/anatomy-atlas";
import type { Client } from "@/lib/types";
import { JointDiagramSvg } from "./JointDiagramSvg";
import { ContextualAnatomyViewer } from "./atlas3d/ContextualAnatomyViewer";
import { SectionNav, UrgentSignsBlock, replaceQuery, useRevealOnPick } from "./ClinicalPageParts";

const GROUP_LABELS: Record<AnatomyRegion["group"], string> = {
  spine_core: "Cột sống & cơ lõi",
  upper_limb: "Đai vai & chi trên",
  lower_limb: "Khung chậu & chi dưới",
};

const REGION_SECTIONS = [
  ["jr-stop", "Dừng tập"],
  ["jr-figure", "Hình minh họa"],
  ["jr-basics", "Kiến thức nền"],
  ["jr-structures", "Cấu trúc"],
  ["jr-conditions", "Tình trạng"],
  ["jr-observe", "Quan sát"],
  ["jr-modify", "Điều chỉnh"],
] as const;

// The plates are always drawn on white, so overlays keep the light palette in both themes.
const PLATE = { cobalt: "#716454", crimson: "#8a382e", caution: "#8c5e24", ink: "#554c41" };

interface InteractiveZone {
  id: string;
  regionId: AnatomyRegionId;
  vnLabel: string;
  latinLabel: string;
  shortTag: string;
  /** SVG path or rect in 900x1620 coordinate space */
  d: string;
  /** Pin coordinate for anatomical callout */
  pinX: number;
  pinY: number;
  /** Label anchor coordinate */
  labelX: number;
  labelY: number;
  align: "left" | "right" | "center";
}

const ANTERIOR_ZONES: InteractiveZone[] = [
  {
    id: "ant-cervical",
    regionId: "cervical",
    vnLabel: "Vùng cổ trước",
    latinLabel: "Cervical region · anterior",
    shortTag: "Cổ trước",
    d: "M 365 215 C 395 205, 505 205, 535 215 L 560 305 C 510 320, 390 320, 340 305 Z",
    pinX: 450,
    pinY: 265,
    labelX: 155,
    labelY: 235,
    align: "left",
  },
  {
    id: "ant-shoulder-l",
    regionId: "shoulder",
    vnLabel: "Vùng vai trước",
    latinLabel: "Shoulder region · anterior",
    shortTag: "Vai trước",
    d: "M 225 320 C 255 295, 315 300, 340 325 L 325 460 C 275 465, 220 440, 208 395 Z",
    pinX: 268,
    pinY: 380,
    labelX: 135,
    labelY: 355,
    align: "left",
  },
  {
    id: "ant-shoulder-r",
    regionId: "shoulder",
    vnLabel: "Vùng vai trước",
    latinLabel: "Shoulder region · anterior",
    shortTag: "Vai trước",
    d: "M 560 325 C 585 300, 645 295, 675 320 L 692 395 C 680 440, 625 465, 575 460 Z",
    pinX: 632,
    pinY: 380,
    labelX: 765,
    labelY: 355,
    align: "right",
  },
  {
    id: "ant-chest",
    regionId: "thoracic_core",
    vnLabel: "Vùng ngực trước",
    latinLabel: "Thoracic region · anterior",
    shortTag: "Ngực trước",
    d: "M 335 318 C 390 308, 510 308, 565 318 L 595 475 C 520 492, 380 492, 305 475 Z",
    pinX: 385,
    pinY: 405,
    labelX: 765,
    labelY: 445,
    align: "right",
  },
  {
    id: "ant-core",
    regionId: "thoracic_core",
    vnLabel: "Vùng thành bụng",
    latinLabel: "Abdominal region · anterior",
    shortTag: "Thành bụng",
    d: "M 310 480 L 590 480 L 598 720 C 525 745, 375 745, 302 720 Z",
    pinX: 450,
    pinY: 595,
    labelX: 145,
    labelY: 585,
    align: "left",
  },
  {
    id: "ant-hip-l",
    regionId: "hip_pelvis",
    vnLabel: "Vùng háng trước",
    latinLabel: "Hip region · anterior",
    shortTag: "Háng trước",
    d: "M 295 725 L 442 738 L 435 865 L 285 855 Z",
    pinX: 355,
    pinY: 795,
    labelX: 135,
    labelY: 790,
    align: "left",
  },
  {
    id: "ant-hip-r",
    regionId: "hip_pelvis",
    vnLabel: "Vùng háng trước",
    latinLabel: "Hip region · anterior",
    shortTag: "Háng trước",
    d: "M 458 738 L 605 725 L 615 855 L 465 865 Z",
    pinX: 545,
    pinY: 795,
    labelX: 765,
    labelY: 790,
    align: "right",
  },
  {
    id: "ant-thigh-l",
    regionId: "thigh_hamstring",
    vnLabel: "Vùng đùi trước và trong",
    latinLabel: "Thigh region · anterior / medial",
    shortTag: "Đùi trước / trong",
    d: "M 285 860 L 438 868 L 432 1095 L 325 1095 Z",
    pinX: 365,
    pinY: 975,
    labelX: 135,
    labelY: 975,
    align: "left",
  },
  {
    id: "ant-thigh-r",
    regionId: "thigh_hamstring",
    vnLabel: "Vùng đùi trước và trong",
    latinLabel: "Thigh region · anterior / medial",
    shortTag: "Đùi trước / trong",
    d: "M 462 868 L 615 860 L 575 1095 L 468 1095 Z",
    pinX: 535,
    pinY: 975,
    labelX: 765,
    labelY: 975,
    align: "right",
  },
  {
    id: "ant-knee-l",
    regionId: "knee",
    vnLabel: "Vùng gối trước",
    latinLabel: "Knee region · anterior",
    shortTag: "Gối trước",
    d: "M 328 1098 L 432 1098 L 428 1210 L 325 1210 Z",
    pinX: 380,
    pinY: 1152,
    labelX: 145,
    labelY: 1152,
    align: "left",
  },
  {
    id: "ant-knee-r",
    regionId: "knee",
    vnLabel: "Vùng gối trước",
    latinLabel: "Knee region · anterior",
    shortTag: "Gối trước",
    d: "M 468 1098 L 572 1098 L 575 1210 L 472 1210 Z",
    pinX: 520,
    pinY: 1152,
    labelX: 755,
    labelY: 1152,
    align: "right",
  },
  {
    id: "ant-ankle-l",
    regionId: "ankle_foot",
    vnLabel: "Vùng cẳng chân trước, cổ chân và bàn chân",
    latinLabel: "Leg, ankle and foot · anterior",
    shortTag: "Cổ chân / bàn chân",
    d: "M 320 1215 L 426 1215 L 420 1575 L 330 1575 Z",
    pinX: 375,
    pinY: 1385,
    labelX: 145,
    labelY: 1385,
    align: "left",
  },
  {
    id: "ant-ankle-r",
    regionId: "ankle_foot",
    vnLabel: "Vùng cẳng chân trước, cổ chân và bàn chân",
    latinLabel: "Leg, ankle and foot · anterior",
    shortTag: "Cổ chân / bàn chân",
    d: "M 474 1215 L 580 1215 L 570 1575 L 480 1575 Z",
    pinX: 525,
    pinY: 1385,
    labelX: 755,
    labelY: 1385,
    align: "right",
  },
];

const POSTERIOR_ZONES: InteractiveZone[] = [
  {
    id: "post-cervical",
    regionId: "cervical",
    vnLabel: "Vùng cổ sau",
    latinLabel: "Cervical region · posterior",
    shortTag: "Cổ sau",
    d: "M 355 205 L 545 205 L 588 345 L 312 345 Z",
    pinX: 450,
    pinY: 278,
    labelX: 755,
    labelY: 255,
    align: "right",
  },
  {
    id: "post-shoulder-l",
    regionId: "shoulder",
    vnLabel: "Vùng vai và bả vai sau",
    latinLabel: "Shoulder region · posterior",
    shortTag: "Vai / bả vai",
    d: "M 225 335 L 372 345 L 362 505 L 218 485 Z",
    pinX: 295,
    pinY: 412,
    labelX: 140,
    labelY: 395,
    align: "left",
  },
  {
    id: "post-shoulder-r",
    regionId: "shoulder",
    vnLabel: "Vùng vai và bả vai sau",
    latinLabel: "Shoulder region · posterior",
    shortTag: "Vai / bả vai",
    d: "M 528 345 L 675 335 L 682 485 L 538 505 Z",
    pinX: 605,
    pinY: 412,
    labelX: 760,
    labelY: 395,
    align: "right",
  },
  {
    id: "post-thoracic",
    regionId: "thoracic_core",
    vnLabel: "Vùng lưng ngực",
    latinLabel: "Thoracic region · posterior",
    shortTag: "Lưng ngực",
    d: "M 365 348 L 535 348 L 568 558 L 332 558 Z",
    pinX: 450,
    pinY: 455,
    labelX: 140,
    labelY: 485,
    align: "left",
  },
  {
    id: "post-lumbar",
    regionId: "lumbar",
    vnLabel: "Vùng thắt lưng – cùng",
    latinLabel: "Lumbosacral region · posterior",
    shortTag: "Thắt lưng – cùng",
    d: "M 328 562 L 572 562 L 582 738 L 318 738 Z",
    pinX: 450,
    pinY: 648,
    labelX: 760,
    labelY: 648,
    align: "right",
  },
  {
    id: "post-glute",
    regionId: "hip_pelvis",
    vnLabel: "Vùng mông và khung chậu",
    latinLabel: "Gluteal / pelvic region · posterior",
    shortTag: "Mông / khung chậu",
    d: "M 305 742 L 595 742 L 592 918 L 308 918 Z",
    pinX: 515,
    pinY: 828,
    labelX: 760,
    labelY: 828,
    align: "right",
  },
  {
    id: "post-hamstring-l",
    regionId: "thigh_hamstring",
    vnLabel: "Vùng đùi sau",
    latinLabel: "Thigh region · posterior",
    shortTag: "Đùi sau",
    d: "M 312 922 L 438 922 L 432 1105 L 332 1105 Z",
    pinX: 378,
    pinY: 1012,
    labelX: 140,
    labelY: 1012,
    align: "left",
  },
  {
    id: "post-hamstring-r",
    regionId: "thigh_hamstring",
    vnLabel: "Vùng đùi sau",
    latinLabel: "Thigh region · posterior",
    shortTag: "Đùi sau",
    d: "M 462 922 L 588 922 L 568 1105 L 468 1105 Z",
    pinX: 522,
    pinY: 1012,
    labelX: 760,
    labelY: 1012,
    align: "right",
  },
  {
    id: "post-knee-l",
    regionId: "knee",
    vnLabel: "Vùng sau gối",
    latinLabel: "Knee region · posterior",
    shortTag: "Sau gối",
    d: "M 332 1108 L 432 1108 L 436 1198 L 330 1198 Z",
    pinX: 382,
    pinY: 1152,
    labelX: 140,
    labelY: 1152,
    align: "left",
  },
  {
    id: "post-knee-r",
    regionId: "knee",
    vnLabel: "Vùng sau gối",
    latinLabel: "Knee region · posterior",
    shortTag: "Sau gối",
    d: "M 468 1108 L 568 1108 L 570 1198 L 464 1198 Z",
    pinX: 518,
    pinY: 1152,
    labelX: 760,
    labelY: 1152,
    align: "right",
  },
  {
    id: "post-calf-l",
    regionId: "ankle_foot",
    vnLabel: "Vùng bắp chân và gân gót",
    latinLabel: "Calf / Achilles region · posterior",
    shortTag: "Bắp chân / gân gót",
    d: "M 326 1202 L 438 1202 L 432 1575 L 360 1575 Z",
    pinX: 386,
    pinY: 1365,
    labelX: 140,
    labelY: 1365,
    align: "left",
  },
  {
    id: "post-calf-r",
    regionId: "ankle_foot",
    vnLabel: "Vùng bắp chân và gân gót",
    latinLabel: "Calf / Achilles region · posterior",
    shortTag: "Bắp chân / gân gót",
    d: "M 462 1202 L 574 1202 L 540 1575 L 468 1575 Z",
    pinX: 514,
    pinY: 1365,
    labelX: 760,
    labelY: 1365,
    align: "right",
  },
];

export function BodyMapExplorer({
  client,
  clients = [],
  onSelectClient,
  mode = "full",
  onAskRegion,
  showAnatomy3D = false,
  initialRegion = null,
}: {
  client?: Client | null;
  clients?: Client[];
  onSelectClient?: (clientId: string) => void;
  mode?: "full" | "client";
  onAskRegion?: (prompt: string, region: AnatomyRegion) => void;
  showAnatomy3D?: boolean;
  initialRegion?: string | null;
}) {
  const clientAlerts = matchClientIssuesToRegions(client);
  const firstAlertRegion =
    (Object.keys(clientAlerts)[0] as AnatomyRegionId | undefined) ?? "lumbar";

  const [selectedId, setSelectedId] = useState<AnatomyRegionId>(
    ANATOMY_REGIONS.find((r) => r.id === initialRegion)?.id ?? firstAlertRegion,
  );
  const [hoveredZone, setHoveredZone] = useState<InteractiveZone | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const reveal = useRevealOnPick(resultRef);
  const [bodySide, setBodySide] = useState<"both" | "anterior" | "posterior" | "openstax">("both");
  const [figureMode, setFigureMode] = useState<"3d" | "2d">("3d");
  const threeD = showAnatomy3D && figureMode === "3d";

  const activeRegion =
    ANATOMY_REGIONS.find((r) => r.id === selectedId) ?? ANATOMY_REGIONS[3];
  const activeAlert = clientAlerts[activeRegion.id];

  // The Atlas tab keeps its pick in the address bar; the client page has its own tabs.
  useEffect(() => {
    if (mode === "full") replaceQuery({ region: selectedId });
  }, [mode, selectedId]);

  function pickRegion(id: AnatomyRegionId) {
    setSelectedId(id);
    reveal();
  }

  function renderRegionPicker() {
    return (
      <div className={`space-y-2.5 ${threeD ? "mb-3" : ""}`} role="group" aria-label="Chọn vùng giải phẫu">
        {(Object.keys(GROUP_LABELS) as AnatomyRegion["group"][]).map((group) => (
          <div key={group} role="group" aria-label={GROUP_LABELS[group]}>
            <p className="mb-1 text-xs font-semibold text-slate">{GROUP_LABELS[group]}</p>
            <div className="grid grid-cols-2 gap-1.5">
        {ANATOMY_REGIONS.filter((r) => r.group === group).map((r) => {
          const alert = clientAlerts[r.id];
          const isSelected = r.id === selectedId;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => pickRegion(r.id)}
              aria-pressed={isSelected}
              className={`flex min-h-10 items-center justify-between rounded border px-2.5 py-2 text-left text-xs transition-colors pointer-coarse:min-h-11 ${
                isSelected
                  ? "border-cobalt bg-cobalt-soft font-semibold text-ink"
                  : alert
                    ? "border-caution/40 bg-caution-soft/60 font-medium text-ink"
                    : "border-rule bg-canvas/60 text-slate hover:text-ink"
              }`}
            >
              <span className="min-w-0 text-pretty">{r.name}</span>
              {alert && (
                <span
                  className={`ml-1.5 h-2 w-2 shrink-0 rounded-full ${alert.severity === "crimson" ? "bg-crimson" : "bg-caution"}`}
                />
              )}
            </button>
          );
        })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  function renderAnatomicalFigure(
    side: "anterior" | "posterior",
    zones: InteractiveZone[],
    title: string,
    imageSrc: string,
  ) {
    // Pick one representative zone per regionId for the pin badge so we don't duplicate left/right badges
    const seenRegions = new Set<AnatomyRegionId>();
    const badgeZones = zones.filter((z) => {
      if (seenRegions.has(z.regionId)) return false;
      seenRegions.add(z.regionId);
      return true;
    });

    return (
      <div className="flex flex-col items-center">
        <span className="mb-1.5 text-xs font-semibold text-slate">
          {title}
        </span>
        <div className="relative w-full overflow-hidden rounded-md border border-rule bg-white">
          <svg
            viewBox="0 0 900 1620"
            className="max-h-[450px] w-full select-none"
            role="img"
            aria-label={title}
          >
            {/* High-Resolution Medical Anatomical Muscle Illustration */}
            <image
              href={imageSrc}
              x="0"
              y="0"
              width="900"
              height="1620"
              preserveAspectRatio="xMidYMid meet"
            />

            {/* Interactive Muscle Group Zones */}
            {zones.map((z) => {
              const isSelected = selectedId === z.regionId;
              const isHovered = hoveredZone?.id === z.id || hoveredZone?.regionId === z.regionId;
              const alert = clientAlerts[z.regionId];

              const color = alert ? PLATE[alert.severity] : PLATE.cobalt;
              const lit = isSelected || isHovered;
              const fillOpacity = alert ? (lit ? 0.4 : 0.24) : isSelected ? (isHovered ? 0.4 : 0.3) : isHovered ? 0.2 : 0;
              const strokeWidth = alert || isSelected ? (isSelected ? 6 : 4) : isHovered ? 4 : 0;

              return (
                <path
                  key={`${side}-${z.id}`}
                  d={z.d}
                  fill={color}
                  fillOpacity={fillOpacity}
                  stroke={color}
                  strokeWidth={strokeWidth}
                  strokeLinejoin="round"
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredZone(z)}
                  onMouseLeave={() => setHoveredZone(null)}
                  onClick={() => pickRegion(z.regionId)}
                />
              );
            })}

            {/* Anatomical Pin Markers & Callout Lines */}
            {badgeZones.map((z) => {
              const isSelected = selectedId === z.regionId;
              const isHovered = hoveredZone?.regionId === z.regionId;
              const alert = clientAlerts[z.regionId];
              const pinColor = alert
                ? PLATE[alert.severity]
                : isSelected || isHovered
                  ? PLATE.cobalt
                  : PLATE.ink;

              return (
                <g
                  key={`pin-${side}-${z.id}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredZone(z)}
                  onMouseLeave={() => setHoveredZone(null)}
                  onClick={() => pickRegion(z.regionId)}
                >
                  {(isSelected || alert) && (
                    <circle
                      cx={z.pinX}
                      cy={z.pinY}
                      r={isSelected ? 34 : 26}
                      fill={pinColor}
                      fillOpacity="0.22"
                      stroke={pinColor}
                      strokeWidth="3"
                    />
                  )}
                  <circle
                    cx={z.pinX}
                    cy={z.pinY}
                    r={isSelected ? 17 : alert ? 14 : 11}
                    fill={pinColor}
                    stroke="#ffffff"
                    strokeWidth="3.5"
                  />
                  {alert && (
                    <text
                      x={z.pinX}
                      y={z.pinY + 6}
                      textAnchor="middle"
                      fontSize="18"
                      fontWeight="800"
                      fill="#ffffff"
                    >
                      !
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  }

  const viewSwitcher = (
    labels: readonly { id: typeof bodySide; label: string }[],
  ) => (
    <div role="group" aria-label="Mặt cơ thể" className="tab-bar !flex-nowrap !gap-0.5 !rounded-xl !p-0.5">
      {labels.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => setBodySide(v.id)}
          aria-pressed={bodySide === v.id}
          className="tab-button !min-h-[34px] whitespace-nowrap !rounded-[9px] !px-3 !py-1 text-xs pointer-coarse:!min-h-10"
        >
          {v.label}
        </button>
      ))}
    </div>
  );
  const showClientPicker = clients.length > 0 && onSelectClient;

  return (
    <div className="space-y-4">
      {mode === "full" && (showClientPicker || !threeD) && (
        <div className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          {showClientPicker && (
            <label className="flex w-full min-w-0 max-w-full flex-col gap-2 text-xs text-slate sm:w-auto sm:flex-row sm:items-center">
              <span>Áp bệnh án học viên:</span>
              <select
                aria-label="Áp bệnh án học viên lên bản đồ giải phẫu"
                value={client?.id ?? ""}
                onChange={(e) => {
                  onSelectClient(e.target.value);
                  const found = clients.find((c) => c.id === e.target.value);
                  const alerts = matchClientIssuesToRegions(found);
                  const first = Object.keys(alerts)[0] as AnatomyRegionId | undefined;
                  if (first) setSelectedId(first);
                }}
                className="min-h-11 w-full min-w-0 max-w-full px-2.5 py-1 text-xs font-medium text-ink sm:w-auto"
              >
                <option value="">Tra cứu kiến thức (không gắn học viên)</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.orthopedic_issues?.length ?? 0} điểm đau)
                  </option>
                ))}
              </select>
            </label>
          )}
          {!threeD &&
            viewSwitcher([
              { id: "both", label: "Hai mặt" },
              { id: "anterior", label: "Mặt trước" },
              { id: "posterior", label: "Mặt sau" },
              { id: "openstax", label: "Cơ nông/sâu" },
            ])}
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(340px,420px)_minmax(0,1fr)]">
        {/* Left column: Authentic Anatomical Muscular System Explorer */}
        <div className="min-w-0 rounded-lg border border-rule bg-sheet p-3.5 shadow-xs lg:sticky lg:top-[5.5rem] lg:self-start lg:max-h-[calc(100dvh-10.75rem)] lg:overflow-y-auto xl:max-h-[calc(100dvh-6.25rem)]">
          <div className="flex flex-col">
            {threeD && renderRegionPicker()}
            {showAnatomy3D && (
              <div className="tab-bar mb-3 !flex-nowrap !gap-0.5 !rounded-xl !p-0.5" role="group" aria-label="Cách xem giải phẫu vùng">
                {(
                  [
                    ["3d", "Mô hình 3D"],
                    ["2d", "Hình đối chiếu 2D"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={figureMode === id}
                    onClick={() => setFigureMode(id)}
                    className="tab-button !min-h-[34px] flex-1 whitespace-nowrap !rounded-[9px] !px-3 !py-1 text-xs pointer-coarse:!min-h-10"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {threeD ? (
              <ContextualAnatomyViewer
                compactChrome
                context={{ kind: "region", id: activeRegion.id }}
                title={activeRegion.name}
                onNavigate={(id) => {
                  const region = ANATOMY_REGIONS.find((r) => r.id === id);
                  if (region) setSelectedId(region.id);
                }}
              />
            ) : (<>
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <div>
                <h2 className="font-display text-sm font-bold text-ink">
                  Bản đồ cơ – gân – khớp
                </h2>
                <p className="text-xs text-slate">
                  Nhấn vào vùng trên hình để mở giải phẫu
                </p>
              </div>
              {client && (
                <span className="rounded bg-crimson-soft px-2 py-0.5 text-[11px] font-semibold text-crimson">
                  {Object.keys(clientAlerts).length} vùng lưu ý
                </span>
              )}
            </div>

            {mode === "client" && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate">
                  Chế độ xem hình:
                </span>
                {viewSwitcher([
                  { id: "both", label: "Hai mặt" },
                  { id: "anterior", label: "Trước" },
                  { id: "posterior", label: "Sau" },
                  { id: "openstax", label: "Nông/sâu" },
                ])}
              </div>
            )}

            {/* Live Hovered / Selected Muscle Readout */}
            <div className="mt-3 flex min-h-[48px] flex-col justify-center rounded-md border border-rule bg-surface/80 px-3 py-2 text-xs">
              {hoveredZone ? (
                <>
                  <span className="font-display font-bold text-cobalt">
                    {hoveredZone.vnLabel}
                  </span>
                  <span className="font-mono text-[11px] text-slate">
                    {hoveredZone.latinLabel}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-display font-bold text-ink">
                    Đang xem: {activeRegion.name}
                  </span>
                  <span className="font-mono text-[11px] text-cobalt">
                    {activeRegion.latinName}
                  </span>
                </>
              )}
            </div>

            {/* Real Medical Muscular System Illustration with Interactive Zones */}
            <div className="my-3 rounded-md border border-rule bg-canvas/60 p-3">
              {bodySide === "openstax" ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate">
                    <span className="font-semibold text-ink">
                      OpenStax: hình cơ toàn thân, có lớp nông và sâu
                    </span>
                    <a
                      href="/anatomy/full-body-muscles-openstax.jpg"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-cobalt underline"
                    >
                      Mở ảnh gốc phân giải cao ↗
                    </a>
                  </div>
                  <div className="max-h-[450px] overflow-y-auto rounded border border-rule bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/anatomy/full-body-muscles-openstax.jpg"
                      alt="OpenStax Figure 11.5 Anterior and Posterior Views of Muscles"
                      className="w-full object-contain"
                    />
                  </div>
                </div>
              ) : (
                <div
                  className={`grid gap-2.5 ${
                    bodySide === "both" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {(bodySide === "both" || bodySide === "anterior") &&
                    renderAnatomicalFigure(
                      "anterior",
                      ANTERIOR_ZONES,
                      "Mặt trước (anterior)",
                      "/anatomy/muscles-anterior.png",
                    )}

                  {(bodySide === "both" || bodySide === "posterior") &&
                    renderAnatomicalFigure(
                      "posterior",
                      POSTERIOR_ZONES,
                      "Mặt sau (posterior)",
                      "/anatomy/muscles-posterior.png",
                    )}
                </div>
              )}
              {bodySide !== "openstax" && (
                <MusclePlateCredit note="Vùng nhấn là vùng tra cứu do app vẽ; không biểu thị ranh giới cơ, cấu trúc sâu hoặc vị trí tổn thương." />
              )}

              {/* Color Legend */}
              {Object.keys(clientAlerts).length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 border-t border-rule pt-2 text-xs text-slate">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-cobalt" />
                    Đang xem giải phẫu
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-crimson" />
                    Ghi nhận trong hồ sơ
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-caution" />
                    Trùng từ khóa hồ sơ
                  </span>
                </div>
              )}
            </div>

            </>)}

            {!threeD && renderRegionPicker()}
          </div>
        </div>

        {/* Right column: Deep Anatomical & Biomechanical Card */}
        <div ref={resultRef} className="@container space-y-4 rounded-lg border border-rule bg-sheet p-4 shadow-xs sm:p-5">
          <ClinicalEvidencePanel evidence={ANATOMY_REGION_EVIDENCE[activeRegion.id]} />
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-cobalt-soft px-2.5 py-1 font-mono text-xs font-semibold text-ink">
                  {activeRegion.latinName}
                </span>
                {activeAlert && (
                  <span className="rounded bg-crimson-soft px-2.5 py-0.5 text-xs font-semibold text-crimson">
                    Vùng liên quan hồ sơ của {client?.name}
                  </span>
                )}
              </div>
              <h2 tabIndex={-1} className="mt-1.5 font-display text-xl font-bold tracking-tight text-ink outline-none sm:text-2xl">
                {activeRegion.name}
              </h2>
              <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-slate">
                {activeRegion.summary}
              </p>
            </div>

            {onAskRegion ? (
              <button
                type="button"
                onClick={() => onAskRegion(activeRegion.sampleAiPrompt, activeRegion)}
                className="rounded-md bg-cobalt px-4 py-2 font-display text-xs font-semibold text-on-cobalt hover:opacity-95"
              >
                Hỏi AI chuyên sâu vùng này
              </button>
            ) : null}
          </div>

          <SectionNav label="Các phần của trang vùng" sections={REGION_SECTIONS} />

          <UrgentSignsBlock
            id="jr-stop"
            title="Dừng tập và tìm trợ giúp y tế khi có"
            signs={activeRegion.redFlags.map((signs) => ({ signs }))}
          />

          {/* Client Specific Injury Overlay if present */}
          {activeAlert && (
            <div className="rounded-md border border-crimson/30 bg-crimson-soft/50 p-3.5 text-xs">
              <p className="font-display font-bold text-crimson">
                Hồ sơ của {client?.name} có từ khóa liên quan vùng này (không xác định vị trí tổn thương):
              </p>
              {activeAlert.matchedConditions.length > 0 && (
                <p className="mt-1 text-ink">
                  <span className="font-semibold">Bệnh lý trong hồ sơ:</span>{" "}
                  {activeAlert.matchedConditions.join(" • ")}
                </p>
              )}
              {activeAlert.matchedIssues.map((iss, idx) => (
                <div key={`${iss.region}-${idx}`} className="mt-1.5 grid gap-2 @lg:grid-cols-2">
                  <div className="rounded border border-crimson/20 bg-sheet p-2">
                    <span className="font-semibold text-crimson">Cử động gây đau:</span>
                    <p className="mt-0.5 text-ink">{iss.painTriggers || "Chưa ghi nhận"}</p>
                  </div>
                  <div className="rounded border border-rule bg-sheet p-2">
                    <span className="font-semibold text-slate">Biên độ & bài tập đã ghi trong hồ sơ:</span>
                    <p className="mt-0.5 text-ink">{iss.safeRom || "Chưa ghi nhận"}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div id="jr-figure" className="scroll-mt-16">
            <JointDiagramSvg key={activeRegion.id} regionId={activeRegion.id} />
          </div>

          <p className="max-w-[60ch] text-sm leading-6 text-slate">
            <strong className="font-display text-ink">Cơ sinh học & hướng dẫn liên quan: </strong>
            {activeRegion.biomechanicsKey}
          </p>

          <section id="jr-basics" className="scroll-mt-16 space-y-2">
            <h3 className="font-display text-base font-bold text-ink">Kiến thức nền</h3>
            <ul className="max-w-[60ch] list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate">
              {REGION_FOUNDATIONS[activeRegion.id].map((item) => (
                <li key={item.text}>
                  {item.text}{" "}
                  {item.sourceRefs.map((number) => {
                    const source =
                      ANATOMY_REGION_EVIDENCE[activeRegion.id].sources[number - 1];
                    return (
                      <a
                        key={number}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        title={`${source.title} · Đối chiếu ${source.checkedAt}`}
                        className="ml-1 font-mono text-cobalt underline underline-offset-2"
                        aria-label={`Nguồn ${number} cho kiến thức nền vùng ${activeRegion.name}`}
                      >
                        [{number}]
                      </a>
                    );
                  })}
                </li>
              ))}
            </ul>
          </section>

          <section id="jr-structures" className="scroll-mt-16 space-y-2">
            <h3 className="font-display text-base font-bold text-ink">
              Cấu trúc giải phẫu: nguyên ủy – bám tận – chức năng
            </h3>
            <div className="grid gap-x-4 gap-y-3 @2xl:grid-cols-3">
              {activeRegion.structures.map((st) => (
                <div key={st.name} className="border-t border-rule pt-3 text-sm leading-6">
                  <p className="font-display font-bold text-ink">{st.name}</p>
                  <p className="font-mono text-xs text-slate">{st.latin}</p>
                  <p className="mt-1.5 text-slate">
                    <strong className="text-ink">Vị trí / điểm bám:</strong> {st.originInsertion}
                  </p>
                  <p className="mt-1 text-slate">
                    <strong className="text-ink">Chức năng:</strong> {st.action}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section id="jr-conditions" className="scroll-mt-16 grid gap-x-4 gap-y-3 @lg:grid-cols-2">
            <div className="border-t border-rule pt-3 text-sm leading-6">
              <h3 className="font-display text-base font-bold text-ink">Tình trạng thường gặp</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate">
                {activeRegion.commonPathologies.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="border-t border-rule pt-3 text-sm leading-6">
              <h3 className="font-display text-base font-bold text-ink">
                Hoạt động thường liên quan triệu chứng
              </h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate">
                {activeRegion.painTriggers.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="mt-2 text-slate">
                Liên quan triệu chứng không tự cho biết mô tổn thương; đánh giá cần bệnh sử
                và thăm khám phù hợp.
              </p>
            </div>
          </section>

          <section id="jr-observe" className="scroll-mt-16 space-y-2">
            <h3 className="font-display text-base font-bold text-ink">
              Quan sát tại phòng tập & khi nào cần khám
            </h3>
            <ul className="grid gap-x-4 gap-y-3 text-sm leading-6 @lg:grid-cols-2">
              {activeRegion.screeningTests.map((t) => (
                <li key={t.name} className="border-t border-rule pt-3">
                  <p className="font-semibold text-ink">{t.name}</p>
                  <p className="mt-0.5 text-slate">{t.purpose}</p>
                </li>
              ))}
            </ul>
          </section>

          <section id="jr-modify" className="scroll-mt-16 space-y-2">
            <h3 className="font-display text-base font-bold text-ink">
              Điều chỉnh hoạt động: điều cần thận trọng & hướng thay thế
            </h3>
            <div className="grid gap-4">
              {activeRegion.protocols.map((p) => (
                <div
                  key={p.avoid}
                  className="grid gap-x-4 gap-y-3 border-t border-rule pt-3 text-sm leading-6 @lg:grid-cols-2"
                >
                  <div>
                    <span className="text-xs font-semibold text-caution">Cần thận trọng</span>
                    <p className="mt-0.5 font-display font-bold text-ink">{p.avoid}</p>
                    <p className="mt-1 text-slate">{p.whyAvoid}</p>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate">
                      Hướng thay thế · trao đổi với chuyên viên
                    </span>
                    <p className="mt-0.5 font-display font-bold text-ink">
                      {p.rehabAlternative}
                    </p>
                    <p className="mt-1 text-slate">{p.cuesAndTempo}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
