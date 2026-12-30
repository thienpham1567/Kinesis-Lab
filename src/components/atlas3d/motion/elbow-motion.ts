import type { TissueKind } from "@/lib/clinical/atlas-3d";

export type Vec3 = [number, number, number];
export type MotionRole = "flexor" | "extensor";
export type MotionDirection = "flex" | "extend";
export type MotionPart = {
  id: string;
  english: string;
  layer: "bone" | "muscle";
  /** A bone of the forearm or hand. */
  moves: boolean;
  role: MotionRole | null;
  vertices: number;
  groups: { kind: TissueKind; start: number; count: number }[];
  rest: Int16Array;
  index: Uint16Array | Uint32Array;
  /** 0 stays with the upper arm, 255 goes with the forearm. Muscles only. */
  weight: Uint8Array | null;
  /** One correction per stored angle. Muscles only. */
  deltas: Int16Array | null;
};
export type Motion = {
  angles: number[];
  axis: { point: Vec3; dir: Vec3 };
  quantum: number;
  parts: MotionPart[];
};

type StoredPart = Omit<MotionPart, "rest" | "index" | "weight" | "deltas"> & {
  offsets: { rest: number; index: number; weight?: number; deltas?: number };
};
type Stored = Omit<Motion, "parts"> & { version: number; parts: StoredPart[] };

/** Reads elbow-left.{json,bin}. Throws on another version or a download that was cut short. */
export function decodeMotion(info: unknown, bin: ArrayBuffer): Motion {
  const stored = info as Stored;
  if (stored?.version !== 1) throw new Error("Unknown motion file");
  const { angles, axis, quantum } = stored;
  let end = 0;
  const parts = stored.parts.map(({ offsets, ...part }): MotionPart => {
    const last = part.groups[part.groups.length - 1];
    // The constructors throw by themselves when the bytes run out.
    const Index = part.vertices < 65536 ? Uint16Array : Uint32Array;
    const views = {
      rest: new Int16Array(bin, offsets.rest, part.vertices * 3),
      index: new Index(bin, offsets.index, last.start + last.count),
      weight: offsets.weight === undefined ? null : new Uint8Array(bin, offsets.weight, part.vertices),
      deltas: offsets.deltas === undefined ? null : new Int16Array(bin, offsets.deltas, part.vertices * 3 * angles.length),
    };
    for (const view of Object.values(views)) if (view) end = Math.max(end, view.byteOffset + view.byteLength);
    return { ...part, ...views };
  });
  if (end !== bin.byteLength) throw new Error("Motion file does not match its description");
  return { angles, axis, quantum, parts };
}

const clamp = (t: number) => (t > 0 ? Math.min(1, t) : 0); // NaN counts as the start

/** Degrees of flexion at t: 0 is the straightest stored pose, 1 the most bent. */
export function angleAt(motion: Motion, t: number) {
  const { angles } = motion;
  return angles[0] + clamp(t) * (angles[angles.length - 1] - angles[0]);
}

/** Where a muscle's points are at t: carried by the forearm by their weight, plus a correction blended between stored poses. */
export function poseVertices(motion: Motion, part: MotionPart, t: number, out: Float32Array) {
  const { angles, axis, quantum } = motion;
  const { rest, weight, deltas } = part;
  const last = angles.length - 1, at = clamp(t) * last, step = Math.min(last - 1, Math.floor(at)), f = at - step;
  // Catmull-Rom weights; past either end the end pose is repeated.
  const mix = [
    (-f + 2 * f * f - f * f * f) / 2,
    (2 - 5 * f * f + 3 * f * f * f) / 2,
    (f + 4 * f * f - 3 * f * f * f) / 2,
    (-f * f + f * f * f) / 2,
  ];
  const size = part.vertices * 3;
  const from = [-1, 0, 1, 2].map((k) => Math.max(0, Math.min(last, step + k)) * size);
  const angle = (angleAt(motion, t) * Math.PI) / 180, cos = Math.cos(angle), sin = Math.sin(angle);
  const [px, py, pz] = axis.point, [dx, dy, dz] = axis.dir;
  for (let i = 0, v = 0; i < size; i += 3, v++) {
    const x = rest[i] * quantum, y = rest[i + 1] * quantum, z = rest[i + 2] * quantum;
    const w = weight ? weight[v] / 255 : 0;
    const rx = x - px, ry = y - py, rz = z - pz;
    const along = (dx * rx + dy * ry + dz * rz) * (1 - cos);
    out[i] = x + w * (px + rx * cos + (dy * rz - dz * ry) * sin + dx * along - x);
    out[i + 1] = y + w * (py + ry * cos + (dz * rx - dx * rz) * sin + dy * along - y);
    out[i + 2] = z + w * (pz + rz * cos + (dx * ry - dy * rx) * sin + dz * along - z);
    if (deltas)
      for (let k = 0; k < 3; k++)
        out[i + k] += quantum * (mix[0] * deltas[from[0] + i + k] + mix[1] * deltas[from[1] + i + k] + mix[2] * deltas[from[2] + i + k] + mix[3] * deltas[from[3] + i + k]);
  }
}

/** Left and right structure of each head, as in structure-anatomy-evidence.ts. The file holds the left arm. */
const MUSCLES: { name: string; role: MotionRole; heads: [left: string, right: string][] }[] = [
  { name: "Cơ nhị đầu cánh tay", role: "flexor", heads: [["za-e51b14c43b3f", "za-9c0235353a40"], ["za-9324b86ccce8", "za-b13d4b0e56fa"]] },
  { name: "Cơ cánh tay", role: "flexor", heads: [["za-51cf66ea75e4", "za-96ab3ac3accf"]] },
  { name: "Cơ cánh tay quay", role: "flexor", heads: [["za-507137502558", "za-2d3c7dfd5f1b"]] },
  {
    name: "Cơ tam đầu cánh tay",
    role: "extensor",
    heads: [["za-13175c41cad9", "za-2b9227516bdc"], ["za-71505881f936", "za-8969933cb597"], ["za-f0a2b9e97a61", "za-57697192a9ea"]],
  },
];

export type MotionMuscle = {
  name: string;
  role: MotionRole;
  side: "left" | "right";
  /** The left-arm ids of all its heads, which is what the file knows. */
  partIds: string[];
};
export function motionMuscle(structureId: string): MotionMuscle | null {
  for (const { name, role, heads } of MUSCLES) {
    const pair = heads.find((ids) => ids.includes(structureId));
    if (pair) return { name, role, side: pair[0] === structureId ? "left" : "right", partIds: heads.map(([left]) => left) };
  }
  return null;
}
/** The structure on the given side for a part of the file; null for bones and the anconeus, which have no card. */
export function structureFor(partId: string, side: "left" | "right"): string | null {
  const pair = MUSCLES.flatMap((muscle) => muscle.heads).find(([left]) => left === partId);
  return pair ? pair[side === "left" ? 0 : 1] : null;
}

export function changeOf(role: MotionRole, direction: MotionDirection): "shorter" | "longer" {
  return (role === "flexor") === (direction === "flex") ? "shorter" : "longer";
}

const PERIOD = 4;
/** Bent and straight again in four seconds, easing at both ends. */
export function cycle(seconds: number, speed: 1 | 0.5): number {
  return (1 - Math.cos((2 * Math.PI * seconds * speed) / PERIOD)) / 2;
}
/** The seconds at which `cycle` passes t in that direction, so that playing starts from where the arm is. */
export function cycleTime(t: number, direction: MotionDirection, speed: 1 | 0.5): number {
  const half = (Math.acos(1 - 2 * clamp(t)) / (2 * Math.PI)) * PERIOD;
  return (direction === "flex" ? half : PERIOD - half) / speed;
}
