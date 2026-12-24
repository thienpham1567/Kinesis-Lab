import type { RecallKind } from "@/lib/learning/recall";
import { RECALL_KINDS } from "@/lib/learning/recall";
import { ATLAS_AREAS, type AtlasArea, type AtlasLayer, type AtlasStructure } from "./atlas-3d";
import { MUSCLE_GROUP_ATLAS, type CompensationFix } from "./muscle-hypertrophy-atlas";
import { STRUCTURE_ANATOMY_FAMILIES, type StructureAnatomyEvidence } from "./structure-anatomy-evidence";

/**
 * The muscles Atlas asks about before showing them. What the answers say, and their sources, stay in
 * structure-anatomy-evidence.ts; here is only what a question needs. Marking stops at "which bone": the model has
 * no verified attachment sites.
 */
export type RecallItem = {
  /** Same id as the record in STRUCTURE_ANATOMY_FAMILIES. */
  id: string;
  /** Catalog names of the bones it inserts on; any one is a right answer. Empty: that question is not asked. */
  bones: readonly string[];
  /** Those bones in words, for the reply; may say more than one tap can. */
  answer: string;
  /** Can be tapped from outside with every layer showing. */
  findable: boolean;
  subdivisionIds: readonly string[];
  videoId: string | null;
};
export type RecallMuscle = RecallItem & { record: StructureAnatomyEvidence };
/** open: the learner picked the muscle. review: it came back when due. */
export type RecallMode = "open" | "review";
export type RecallQuestion = {
  item: RecallMuscle;
  kind: RecallKind;
  mode: RecallMode;
  /** answer: the "what does it do" answer is showing and waits for the learner's own mark. */
  phase: "ask" | "answer" | "result";
  /** Null until answered, and when skipped. */
  correct: boolean | null;
  pickedId: string | null;
};

export const RECALL_ITEMS: readonly RecallItem[] = [
  { id: "supraspinatus", bones: ["Humerus"], answer: "xương cánh tay", findable: false, subdivisionIds: [], videoId: "RaIt79pPfgE" },
  { id: "infraspinatus", bones: ["Humerus"], answer: "xương cánh tay", findable: true, subdivisionIds: [], videoId: "RaIt79pPfgE" },
  { id: "subscapularis", bones: ["Humerus"], answer: "xương cánh tay", findable: false, subdivisionIds: [], videoId: "RaIt79pPfgE" },
  { id: "teres-minor", bones: ["Humerus"], answer: "xương cánh tay", findable: false, subdivisionIds: [], videoId: "RaIt79pPfgE" },
  { id: "external-oblique", bones: ["Hip bone"], answer: "xương chậu", findable: true, subdivisionIds: ["obliques-transversus"], videoId: "vZQTtRrDFmY" },
  // These two end on several ribs or in an aponeurosis: no single bone to tap.
  { id: "internal-oblique", bones: [], answer: "", findable: false, subdivisionIds: ["obliques-transversus"], videoId: "vZQTtRrDFmY" },
  { id: "transversus-abdominis", bones: [], answer: "", findable: false, subdivisionIds: ["obliques-transversus"], videoId: "vZQTtRrDFmY" },
  { id: "gluteus-medius", bones: ["Femur"], answer: "xương đùi", findable: true, subdivisionIds: ["glute-medius-minimus"], videoId: "RHJwCzzWqhE" },
  { id: "pectoralis-major", bones: ["Humerus"], answer: "xương cánh tay", findable: true, subdivisionIds: ["pec-clavicular", "pec-sternal", "pec-costal"], videoId: "ITcd7YelCjI" },
  { id: "deltoid", bones: ["Humerus"], answer: "xương cánh tay", findable: true, subdivisionIds: ["delt-anterior", "delt-lateral", "delt-posterior"], videoId: "ITcd7YelCjI" },
  { id: "latissimus-dorsi", bones: ["Humerus"], answer: "xương cánh tay", findable: true, subdivisionIds: ["lat-thoracic-teres", "lat-iliac-lumbar"], videoId: "cqr7UcXX1Fo" },
  { id: "teres-major", bones: ["Humerus"], answer: "xương cánh tay", findable: true, subdivisionIds: ["lat-thoracic-teres"], videoId: "ITcd7YelCjI" },
  { id: "trapezius", bones: ["Clavicle", "Scapula"], answer: "xương đòn và xương vai", findable: true, subdivisionIds: ["trap-middle-rhomboid", "trap-lower"], videoId: "cqr7UcXX1Fo" },
  { id: "rhomboids", bones: ["Scapula"], answer: "xương vai", findable: false, subdivisionIds: ["trap-middle-rhomboid"], videoId: "cqr7UcXX1Fo" },
  // Ribs, vertebrae and skull, differing by column.
  { id: "erector-spinae", bones: [], answer: "", findable: false, subdivisionIds: ["erector-spinae"], videoId: "ng5ToMRptT0" },
  { id: "biceps-brachii", bones: ["Radius"], answer: "xương quay", findable: true, subdivisionIds: ["biceps-long-head", "biceps-short-head"], videoId: "Os2zuEuGCIw" },
  { id: "brachialis", bones: ["Ulna"], answer: "xương trụ", findable: true, subdivisionIds: ["brachialis-brachioradialis"], videoId: "Os2zuEuGCIw" },
  { id: "brachioradialis", bones: ["Radius"], answer: "xương quay", findable: true, subdivisionIds: ["brachialis-brachioradialis"], videoId: "7F4dHDwwvhQ" },
  { id: "triceps-brachii", bones: ["Ulna"], answer: "xương trụ", findable: true, subdivisionIds: ["triceps-long", "triceps-lateral-medial"], videoId: "Os2zuEuGCIw" },
  // Covered by the rectus sheath on the model.
  { id: "rectus-abdominis", bones: ["Xiphoid process", "Costal cartilage of fifth rib", "Costal cartilage of sixth rib", "Costal cartilage of seventh rib"], answer: "mỏm mũi kiếm xương ức và sụn sườn 5–7", findable: false, subdivisionIds: ["rectus-upper-lower"], videoId: "vZQTtRrDFmY" },
  { id: "gluteus-maximus", bones: ["Femur"], answer: "xương đùi; phần lớn cơ đi vào dải chậu–chày", findable: true, subdivisionIds: ["glute-maximus"], videoId: "RHJwCzzWqhE" },
  { id: "gluteus-minimus", bones: ["Femur"], answer: "xương đùi", findable: false, subdivisionIds: ["glute-medius-minimus"], videoId: "RHJwCzzWqhE" },
  { id: "rectus-femoris", bones: ["Patella", "Tibia"], answer: "xương bánh chè, tiếp nối tới xương chày", findable: true, subdivisionIds: ["quad-rectus-femoris"], videoId: "8trLEtQYDGw" },
  { id: "vasti", bones: ["Patella", "Tibia"], answer: "xương bánh chè, tiếp nối tới xương chày", findable: true, subdivisionIds: ["quad-vastus"], videoId: "8trLEtQYDGw" },
  { id: "hip-adductors", bones: ["Femur"], answer: "xương đùi", findable: true, subdivisionIds: ["adductors-inner-thigh"], videoId: "MjPAPTJdxa8" },
  { id: "gracilis", bones: ["Tibia"], answer: "xương chày", findable: true, subdivisionIds: ["adductors-inner-thigh"], videoId: "MjPAPTJdxa8" },
  { id: "medial-hamstrings", bones: ["Tibia"], answer: "xương chày", findable: true, subdivisionIds: ["hamstring-biarticular"], videoId: "PAMWumkerRA" },
  { id: "biceps-femoris", bones: ["Fibula", "Tibia"], answer: "xương mác, một phần tới xương chày", findable: true, subdivisionIds: ["hamstring-biarticular", "hamstring-short-head"], videoId: "PAMWumkerRA" },
  { id: "gastrocnemius", bones: ["Calcaneus"], answer: "xương gót", findable: true, subdivisionIds: ["gastrocnemius"], videoId: "F1J0HbV2n5s" },
  { id: "soleus", bones: ["Calcaneus"], answer: "xương gót", findable: true, subdivisionIds: ["soleus-tibialis"], videoId: "F1J0HbV2n5s" },
  { id: "tibialis-anterior", bones: ["Medial cuneiform bone", "First metatarsal bone"], answer: "xương chêm trong và xương đốt bàn chân I", findable: true, subdivisionIds: ["soleus-tibialis"], videoId: "83_ctEOFkhM" },
];

const muscles = new Map<string, RecallMuscle>();
const byStructure = new Map<string, RecallMuscle>();
for (const item of RECALL_ITEMS) {
  const record = STRUCTURE_ANATOMY_FAMILIES.find((family) => family.id === item.id);
  if (!record) continue;
  const muscle = { ...item, record };
  muscles.set(item.id, muscle);
  for (const id of record.structureIds) byStructure.set(id, muscle);
}
export const recallMuscle = (id: string): RecallMuscle | null => muscles.get(id) ?? null;
export const recallMuscleFor = (structureId: string): RecallMuscle | null => byStructure.get(structureId) ?? null;

const isAnswerBone = (item: RecallItem, structure: AtlasStructure) =>
  structure.layer === "bone" && item.bones.includes(structure.english);
const inArea = (structure: AtlasStructure, area: AtlasArea) => area === "full" || structure.areas.includes(area);

/** Each region loads its own model, so a muscle can be on screen without the bone it inserts on. */
export function availableKinds(
  item: RecallMuscle,
  structures: readonly AtlasStructure[],
  area: AtlasArea,
  mode: RecallMode,
): RecallKind[] {
  return RECALL_KINDS.filter((kind) =>
    kind === "insertion"
      ? structures.some((structure) => isAnswerBone(item, structure) && inArea(structure, area))
      : kind === "action" || (mode === "review" && item.findable),
  );
}

/** The first kind that can be asked, going round from the one that is up next. */
export function chooseKind(next: RecallKind | undefined, available: readonly RecallKind[]): RecallKind {
  const start = next ? RECALL_KINDS.indexOf(next) : 0;
  const order = [...RECALL_KINDS.slice(start), ...RECALL_KINDS.slice(0, start)];
  return order.find((kind) => available.includes(kind)) ?? "action";
}

/** Where a due muscle opens: the current region if it holds the muscle and an answer, else the one with most of it. */
export function reviewArea(item: RecallMuscle, structures: readonly AtlasStructure[], current: AtlasArea): AtlasArea {
  const parts = (area: AtlasArea) =>
    structures.filter((structure) => item.record.structureIds.includes(structure.id) && inArea(structure, area)).length;
  const fits = (area: AtlasArea) =>
    parts(area) > 0 &&
    (!item.bones.length || structures.some((structure) => isAnswerBone(item, structure) && inArea(structure, area)));
  if (fits(current)) return current;
  return ATLAS_AREAS.map((area) => area.id).filter((area) => area !== "full" && fits(area))
    .sort((a, b) => parts(b) - parts(a))[0] ?? "full";
}

/** The part to select: a region's model can hold only some of a long muscle. */
export const partIn = ({ record }: RecallMuscle, structures: readonly AtlasStructure[], area: AtlasArea): string =>
  record.structureIds.find((id) => structures.some((structure) => structure.id === id && inArea(structure, area))) ?? record.structureIds[0];

/** ignore: the muscle being asked about. leave: not an answer, so the learner has moved on. */
export function judgePick(
  { item, kind }: Pick<RecallQuestion, "item" | "kind">,
  structure: AtlasStructure,
): "correct" | "wrong" | "ignore" | "leave" {
  const own = item.record.structureIds.includes(structure.id);
  if (kind === "find") return structure.layer !== "muscle" ? "leave" : own ? "correct" : "wrong";
  if (own) return "ignore";
  if (kind === "action" || structure.layer !== "bone") return "leave";
  return isAnswerBone(item, structure) ? "correct" : "wrong";
}

/** The app's existing coaching text for the muscle's group; null when it has none. */
export function teachingNotes(item: RecallItem): { groupName: string; cues: string[]; fixes: readonly CompensationFix[] } | null {
  const group = MUSCLE_GROUP_ATLAS.find((entry) => entry.subdivisions.some((part) => item.subdivisionIds.includes(part.id)));
  if (!group) return null;
  return {
    groupName: group.name,
    cues: group.subdivisions.filter((part) => item.subdivisionIds.includes(part.id)).map((part) => part.ptCue),
    fixes: group.compensationFixes,
  };
}

export type RecallView = {
  layers: Record<AtlasLayer, boolean>;
  hiddenIds: ReadonlySet<string>;
  isolatedId: string | null;
  selectedId: string | null;
  searchTargetIds: ReadonlySet<string>;
  muscleOpacity: number;
  /** Names on the model would give the answer away. */
  hideNames: boolean;
};

/** What the model shows during a question. Derived, so the learner's own layers are untouched and simply return. */
export function recallView(
  question: RecallQuestion | null,
  base: RecallView,
  structures: readonly AtlasStructure[],
): RecallView {
  if (!question) return base;
  const { item, kind, phase, correct } = question;
  // Shown through whatever covers it: a muscle under review was not picked by eye.
  const marked = base.selectedId ? { ...base, searchTargetIds: new Set([base.selectedId]) } : base;
  if (phase === "result") {
    if (kind !== "insertion" || correct === null || !base.selectedId) return marked;
    const side = structures.find((structure) => structure.id === base.selectedId)?.side;
    const bones = structures.filter(
      (structure) => isAnswerBone(item, structure) && (!side || !structure.side || structure.side === side),
    );
    const ids = bones.map((bone) => bone.id);
    return {
      ...base,
      // The answer has to be seen, even with the bones switched off or the muscle isolated.
      layers: { ...base.layers, bone: true },
      isolatedId: null,
      hiddenIds: ids.some((id) => base.hiddenIds.has(id)) ? new Set([...base.hiddenIds].filter((id) => !ids.includes(id))) : base.hiddenIds,
      searchTargetIds: new Set([base.selectedId, ...ids]),
    };
  }
  if (kind === "action") return { ...marked, hideNames: true };
  const asked = new Set(item.record.structureIds);
  const open = { ...base, isolatedId: null, searchTargetIds: new Set<string>(), muscleOpacity: 1, hideNames: true };
  // Muscles normally cover the bones, so only the one in question stays.
  return kind === "insertion"
    ? {
        ...open,
        layers: { bone: true, muscle: true, joint: false },
        hiddenIds: new Set(structures.filter((s) => s.layer === "muscle" && !asked.has(s.id)).map((s) => s.id)),
      }
    : { ...open, layers: { bone: true, muscle: true, joint: true }, hiddenIds: new Set(), selectedId: null };
}
