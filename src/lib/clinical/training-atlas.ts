import type { MuscleGroupId } from "./muscle-hypertrophy-atlas";
import type { AtlasStructure } from "./atlas-3d";
export function atlasGroupHref(id: MuscleGroupId) {
  const area =
    id === "glutes"
      ? "hip"
      : ["quads_adductors", "hamstrings", "calves"].includes(id)
        ? "lower"
        : ["abs_obliques", "lats_teres", "upper_back_traps"].includes(id)
          ? "trunk"
          : "upper";
  return `/atlas?${new URLSearchParams({ area, group: id })}`;
}
// Conservative, explicit memberships for teaching links. Legacy catalog regexes
// include thumb/toe adductors and unrelated lower-leg muscles; never trust them
// to select a thigh/calf teaching card. Pectineus and tibialis anterior belong to
// the named teaching cards, with different functions from other members.
// These are app groupings, not activity maps or claims that every member is active.
const GROUP_MEMBERS: Array<[MuscleGroupId, RegExp]> = [
  ["chest", /\bpectoralis major\b|\bserratus anterior\b/i],
  ["lats_teres", /\blatissimus dorsi\b|\bteres major\b/i],
  [
    "upper_back_traps",
    /\btrapezius\b|\brhomboid\b|\biliocostalis\b|\blongissimus\b|\bspinalis\b/i,
  ],
  ["deltoids", /\bdeltoid\b/i],
  ["biceps_forearm", /\bbiceps brachii\b|\bbrachialis\b|\bbrachioradialis\b/i],
  ["triceps", /\btriceps brachii\b/i],
  [
    "abs_obliques",
    /\brectus abdominis\b|\btransversus abdominis\b|\b(?:external|internal)(?: abdominal)? oblique\b/i,
  ],
  ["glutes", /\bgluteus (?:maximus|medius|minimus)\b/i],
  [
    "quads_adductors",
    /\brectus femoris\b|\bvastus (?:intermedius|lateralis|medialis)\b|\badductor (?:brevis|longus|magnus|minimus)\b|\bgracilis\b|\bpectineus\b/i,
  ],
  ["hamstrings", /\bbiceps femoris\b|\bsemimembranosus\b|\bsemitendinosus\b/i],
  ["calves", /\bgastrocnemius\b|\bsoleus\b|\btibialis anterior\b/i],
];
export function trainingGroupForStructure(
  structure: Pick<AtlasStructure, "english" | "layer">,
): MuscleGroupId | null {
  return structure.layer === "muscle"
    ? (GROUP_MEMBERS.find(([, pattern]) =>
        pattern.test(structure.english),
      )?.[0] ?? null)
    : null;
}
export function matchingGroupStructures<
  T extends Pick<AtlasStructure, "english" | "layer">,
>(structures: T[], group: string) {
  return structures.filter((s) => trainingGroupForStructure(s) === group);
}
