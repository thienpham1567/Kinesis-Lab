import type { AtlasArea } from "@/lib/clinical/atlas-3d";

export type Vec3 = [number, number, number];
export type Quat = [x: number, y: number, z: number, w: number];
export type JointId = "elbow" | "wrist" | "knee" | "ankle";
export type MotionDirection = "flex" | "extend";
export type MotionRole = "flexor" | "extensor";
/** A bone, or bones that move as one. One placement per stored angle: x' = turn · (x − centre) + centre + shift. */
export type Segment = { name: string; centre: Vec3; turns: Quat[]; shifts: Vec3[] };
export type JointPart = {
  /** The structure on either side; null where the model has it on one side only. Shapes are those of the left limb. */
  ids: [left: string | null, right: string | null];
  level: "solved" | "light" | "carried" | "rigid";
  /** What it does at this joint, where a source says so. */
  role: MotionRole | null;
  segment: number;
  /** Rigid parts keep only two points, the lowest and highest corner of their box: enough to tell the model is the same. */
  vertices: number;
  rest: Int16Array;
  /** 0 stays still, 255 goes with the segment. Null: all of it goes along. */
  weight: Uint8Array | null;
  /** The first points, which their weight alone does not place. The others have no correction. */
  bent?: number;
  /** One correction per bent point and stored angle. */
  deltas: Int16Array | null;
};
export type JointMotion = { joint: JointId; angles: number[]; quantum: number; segments: Segment[]; parts: JointPart[] };

type StoredPart = Omit<JointPart, "rest" | "weight" | "deltas"> & { offsets: { rest: number; weight?: number; deltas?: number } };
type Stored = Omit<JointMotion, "parts"> & { version: number; parts: StoredPart[] };

/** Reads motion/<joint>-left.{json,bin}. Throws on another version or a download that was cut short. */
export function decodeJoint(info: unknown, bin: ArrayBuffer): JointMotion {
  const stored = info as Stored;
  if (stored?.version !== 2) throw new Error("Unknown motion file");
  const { joint, angles, quantum, segments } = stored;
  let end = 0;
  const parts = stored.parts.map(({ offsets, ...part }): JointPart => {
    const size = part.vertices * 3;
    // The constructors throw by themselves when the bytes run out.
    const views = {
      rest: new Int16Array(bin, offsets.rest, size),
      weight: offsets.weight === undefined ? null : new Uint8Array(bin, offsets.weight, part.vertices),
      deltas: offsets.deltas === undefined ? null : new Int16Array(bin, offsets.deltas, (part.bent ?? 0) * 3 * angles.length),
    };
    for (const view of Object.values(views)) if (view) end = Math.max(end, view.byteOffset + view.byteLength);
    return { ...part, ...views };
  });
  if (end !== bin.byteLength) throw new Error("Motion file does not match its description");
  return { joint, angles, quantum, segments, parts };
}

const clamp = (t: number) => (t > 0 ? Math.min(1, t) : 0); // NaN counts as the start

/** The four stored poses around t and how much each counts: a smooth curve through poses that need not be evenly spaced. */
function around({ angles }: JointMotion, t: number) {
  const last = angles.length - 1, angle = angles[0] + clamp(t) * (angles[last] - angles[0]);
  let step = 0;
  while (step < last - 1 && angle >= angles[step + 1]) step++;
  const gap = angles[step + 1] - angles[step], f = (angle - angles[step]) / gap;
  // Past either end the end pose is repeated, one gap further on.
  const before = gap / (gap + (step ? angles[step] - angles[step - 1] : gap));
  const after = gap / (gap + (step + 2 <= last ? angles[step + 2] - angles[step + 1] : gap));
  const leave = f * (1 - f) * (1 - f) * before, arrive = f * f * (f - 1) * after, far = f * f * (3 - 2 * f);
  return {
    step, f,
    at: [Math.max(0, step - 1), step, step + 1, Math.min(last, step + 2)],
    mix: [-leave, 1 - far - arrive, far + leave, arrive],
  };
}

/** The t of the source pose. */
export const restT = ({ angles }: JointMotion) => -angles[0] / (angles[angles.length - 1] - angles[0]);
/** As near to the source pose as one step of the slider can bring it. Name tags stay away from a joint that is anywhere else. */
export const atRest = (motion: JointMotion, t: number) => Math.abs(t - restT(motion)) <= 0.0051;

export function segmentPose(motion: JointMotion, segment: number, t: number): { turn: Quat; centre: Vec3; shift: Vec3 } {
  const { centre, turns, shifts } = motion.segments[segment];
  const { step, f, at, mix } = around(motion, t);
  const a = turns[step], b = turns[step + 1];
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const between = Math.acos(Math.min(1, Math.abs(dot)));
  const small = between < 1e-6;
  const ka = small ? 1 - f : Math.sin((1 - f) * between) / Math.sin(between);
  const kb = (small ? f : Math.sin(f * between) / Math.sin(between)) * (dot < 0 ? -1 : 1);
  return {
    turn: a.map((x, i) => ka * x + kb * b[i]) as Quat,
    centre,
    shift: [0, 1, 2].map((k) => at.reduce((sum, pose, i) => sum + mix[i] * shifts[pose][k], 0)) as Vec3,
  };
}

/** Where a part's points are at t: carried by its segment by their weight, plus a correction blended between stored poses. */
export function poseJointPart(motion: JointMotion, part: JointPart, t: number, out: Float32Array) {
  const { quantum } = motion;
  const { rest, weight, deltas } = part;
  const { at, mix } = around(motion, t);
  const { turn: [x, y, z, w], centre: [cx, cy, cz], shift: [sx, sy, sz] } = segmentPose(motion, part.segment, t);
  // The turn as a matrix, less the identity: what is left is how far a point goes.
  const xx = -2 * (y * y + z * z), xy = 2 * (x * y - w * z), xz = 2 * (x * z + w * y);
  const yx = 2 * (x * y + w * z), yy = -2 * (x * x + z * z), yz = 2 * (y * z - w * x);
  const zx = 2 * (x * z - w * y), zy = 2 * (y * z + w * x), zz = -2 * (x * x + y * y);
  const size = part.vertices * 3;
  const bent = deltas ? (part.bent ?? 0) * 3 : 0;
  const [a, b, c, d] = at.map((pose) => pose * bent), [ka, kb, kc, kd] = mix.map((k) => k * quantum);
  for (let i = 0, v = 0; i < size; i += 3, v++) {
    const px = rest[i] * quantum, py = rest[i + 1] * quantum, pz = rest[i + 2] * quantum;
    const share = weight ? weight[v] / 255 : 1;
    const rx = px - cx, ry = py - cy, rz = pz - cz;
    out[i] = px + share * (xx * rx + xy * ry + xz * rz + sx);
    out[i + 1] = py + share * (yx * rx + yy * ry + yz * rz + sy);
    out[i + 2] = pz + share * (zx * rx + zy * ry + zz * rz + sz);
    if (deltas && i < bent)
      for (let k = i; k < i + 3; k++) out[k] += ka * deltas[a + k] + kb * deltas[b + k] + kc * deltas[c + k] + kd * deltas[d + k];
  }
}

export function changeOf(role: MotionRole, direction: MotionDirection): "shorter" | "longer" {
  return (role === "flexor") === (direction === "flex") ? "shorter" : "longer";
}

const PERIOD = 4;
/** Bent and straight again in four seconds, easing at both ends. */
export function cycle(seconds: number, speed: 1 | 0.5): number {
  return (1 - Math.cos((2 * Math.PI * seconds * speed) / PERIOD)) / 2;
}
/** The seconds at which `cycle` passes t in that direction, so that playing starts from where the limb is. */
export function cycleTime(t: number, direction: MotionDirection, speed: 1 | 0.5): number {
  const half = (Math.acos(1 - 2 * clamp(t)) / (2 * Math.PI)) * PERIOD;
  return (direction === "flex" ? half : PERIOD - half) / speed;
}

type Pair = [left: string, right: string];
export type JointMuscle = { name: string; role: MotionRole; heads: Pair[] };
export type Joint = {
  id: JointId;
  label: string;
  /** What the slider goes between, and what each way is called after "khi". */
  ends: [string, string];
  flexing: string;
  extending: string;
  /** Said once with the question, where the word alone may not be known. */
  hint?: string;
  file: string;
  level: "Mức kỹ" | "Mức nhẹ";
  levelText: string;
  /** Regions whose model holds every part that moves. */
  areas: AtlasArea[];
  muscles: JointMuscle[];
};
const SLIDING = "gân trượt theo đường đi của nó, cơ phình ước lượng; các cơ chưa tì lên nhau.";
/** Only joints that are finished. Roles as in structure-anatomy-evidence.ts and the sources named in the panel. */
export const JOINTS: Joint[] = [
  {
    id: "elbow",
    label: "Khuỷu",
    ends: ["Duỗi", "Gập"],
    flexing: "gập khuỷu",
    extending: "duỗi khuỷu",
    file: "/anatomy/3d/motion/elbow-left",
    level: "Mức kỹ",
    levelText: "mô phỏng cơ co, trượt và tì lên nhau quanh khuỷu. Các cơ cẳng tay ở mức nhẹ hơn: đi theo xương và phình ước lượng.",
    areas: ["full", "upper"],
    muscles: [
      { name: "Cơ nhị đầu cánh tay", role: "flexor", heads: [["za-e51b14c43b3f", "za-9c0235353a40"], ["za-9324b86ccce8", "za-b13d4b0e56fa"]] },
      { name: "Cơ cánh tay", role: "flexor", heads: [["za-51cf66ea75e4", "za-96ab3ac3accf"]] },
      { name: "Cơ cánh tay quay", role: "flexor", heads: [["za-507137502558", "za-2d3c7dfd5f1b"]] },
      {
        name: "Cơ tam đầu cánh tay",
        role: "extensor",
        heads: [["za-13175c41cad9", "za-2b9227516bdc"], ["za-71505881f936", "za-8969933cb597"], ["za-f0a2b9e97a61", "za-57697192a9ea"]],
      },
    ],
  },
  {
    id: "wrist",
    label: "Cổ tay",
    ends: ["Duỗi", "Gập"],
    flexing: "gập cổ tay",
    extending: "duỗi cổ tay",
    file: "/anatomy/3d/motion/wrist-left",
    level: "Mức nhẹ",
    levelText: SLIDING,
    areas: ["full", "upper"],
    muscles: [
      { name: "Cơ gấp cổ tay quay", role: "flexor", heads: [["za-8ef971f0d5b4", "za-05f25ab2d75f"]] },
      { name: "Cơ gan tay dài", role: "flexor", heads: [["za-d9c040c64900", "za-10ee0da80d3f"]] },
      { name: "Cơ gấp cổ tay trụ", role: "flexor", heads: [["za-10a13b233ee2", "za-ea1579125cb6"], ["za-03222d070917", "za-f33c67ca772f"]] },
      { name: "Cơ gấp các ngón nông", role: "flexor", heads: [["za-e4b54fa2c565", "za-843ee51e8267"], ["za-0e74de56f3d8", "za-3a4df4fff347"]] },
      { name: "Cơ duỗi cổ tay quay dài", role: "extensor", heads: [["za-0de3145162a4", "za-a1b0d0e77e9b"]] },
      { name: "Cơ duỗi cổ tay quay ngắn", role: "extensor", heads: [["za-47a2490791fe", "za-470f08670831"]] },
      { name: "Cơ duỗi các ngón tay", role: "extensor", heads: [["za-53d11d3111ff", "za-f4ebdfd665b7"]] },
      { name: "Cơ duỗi cổ tay trụ", role: "extensor", heads: [["za-8816e8e0bbcf", "za-9d478abefe45"], ["za-ae069275b5e3", "za-40b30c5dac9b"]] },
    ],
  },
  {
    id: "knee",
    label: "Gối",
    ends: ["Duỗi", "Gập"],
    flexing: "gập gối",
    extending: "duỗi gối",
    file: "/anatomy/3d/motion/knee-left",
    level: "Mức nhẹ",
    levelText: "cơ đi theo xương và phình ước lượng, chưa mô phỏng cơ trượt và tì lên nhau.",
    areas: ["full", "lower"],
    muscles: [
      { name: "Cơ thẳng đùi", role: "extensor", heads: [["za-1ad68c891597", "za-fc1ad71e9ef5"]] },
      { name: "Cơ rộng ngoài", role: "extensor", heads: [["za-02106c69e942", "za-5657d251c018"]] },
      { name: "Cơ rộng giữa", role: "extensor", heads: [["za-29c1c959ded6", "za-8459e75e32bc"]] },
      { name: "Cơ rộng trong", role: "extensor", heads: [["za-5af4352e248a", "za-c1d5b9fd34ee"]] },
      { name: "Cơ nhị đầu đùi", role: "flexor", heads: [["za-4c03c18e26d3", "za-abed6255478a"], ["za-8545551153bb", "za-584140037c07"]] },
      { name: "Cơ bán màng", role: "flexor", heads: [["za-f3b2f018a174", "za-5e4bf6073f87"]] },
      { name: "Cơ bán gân", role: "flexor", heads: [["za-bf84fa47e064", "za-f75c91427175"]] },
      { name: "Cơ thon", role: "flexor", heads: [["za-a88fde0fa128", "za-5c744deccf6d"]] },
      { name: "Cơ khoeo", role: "flexor", heads: [["za-c5563073511f", "za-c801457e1b47"]] },
      { name: "Cơ bụng chân", role: "flexor", heads: [["za-a5d8eb10a862", "za-870e0dfdb503"], ["za-653a39515c39", "za-086ab68959e8"]] },
      { name: "Cơ gan chân", role: "flexor", heads: [["za-ba512d65f830", "za-f70dc9dbfdab"]] },
    ],
  },
  {
    id: "ankle",
    label: "Cổ chân",
    ends: ["Gập mu", "Gập gan"],
    flexing: "gập gan cổ chân",
    extending: "gập mu cổ chân",
    hint: "mũi chân hướng xuống",
    file: "/anatomy/3d/motion/ankle-left",
    level: "Mức nhẹ",
    levelText: SLIDING,
    areas: ["full", "lower"],
    muscles: [
      { name: "Cơ bụng chân", role: "flexor", heads: [["za-a5d8eb10a862", "za-870e0dfdb503"], ["za-653a39515c39", "za-086ab68959e8"]] },
      { name: "Cơ dép", role: "flexor", heads: [["za-d82b0f2604b2", "za-b922e9cb9d40"]] },
      { name: "Cơ gan chân", role: "flexor", heads: [["za-ba512d65f830", "za-f70dc9dbfdab"]] },
      { name: "Cơ chày sau", role: "flexor", heads: [["za-4fd1616f1cb9", "za-ad8522696b35"]] },
      { name: "Cơ gấp các ngón chân dài", role: "flexor", heads: [["za-1ab22f1d0a4a", "za-c3355a103bdc"]] },
      { name: "Cơ gấp ngón cái dài", role: "flexor", heads: [["za-566b7fea224e", "za-d848095caad9"]] },
      { name: "Cơ mác dài", role: "flexor", heads: [["za-58f67cbfb252", "za-dd9e8918662d"]] },
      { name: "Cơ mác ngắn", role: "flexor", heads: [["za-5850ac09805e", "za-b9718ee796d5"]] },
      { name: "Cơ chày trước", role: "extensor", heads: [["za-46efa603e87c", "za-60d4548da007"]] },
      { name: "Cơ duỗi các ngón chân dài", role: "extensor", heads: [["za-b35f882e1ad3", "za-4f66a6e63c31"]] },
      { name: "Cơ duỗi ngón cái dài", role: "extensor", heads: [["za-f41079ad058d", "za-bcacc28f9a35"]] },
      { name: "Cơ mác ba", role: "extensor", heads: [["za-66bfbbc78442", "za-158b6e63a82b"]] },
    ],
  },
];
export const jointsIn = (area: AtlasArea) => JOINTS.filter(({ areas }) => areas.includes(area));

export type MuscleMotion = { joint: JointId; side: "left" | "right"; name: string; role: MotionRole };
/** The joints a muscle is shown moving, which side it is on and what it does at each. */
export const motionsOf = (structureId: string): MuscleMotion[] =>
  JOINTS.flatMap(({ id: joint, muscles }) =>
    muscles.flatMap(({ name, role, heads }) =>
      heads.filter((ids) => ids.includes(structureId)).map(([left]): MuscleMotion => ({ joint, side: structureId === left ? "left" : "right", name, role })),
    ),
  );
