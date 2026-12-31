// Prints an exported joint muscle by muscle, in millimetres and percent: node scripts/motion/measure-joint.mjs knee-left
import { length, norm, readShapes, sub, sunk, thickness, volume } from "../lib/joint-shapes.mjs";

const { angles, quantum, parts, carried, still } = readShapes(process.argv[2] ?? "knee-left");
const bones = parts.filter(({ english }) => /^(Tibia|Fibula|Patella|Ulna|Radius)$/.test(english));
bones.push(still(bones.some(({ english }) => english === "Tibia") ? "Femur" : "Humerus"));
const row = (name, values, digits = 1) => console.log(`  ${name.padEnd(18)}`, ...values.map(x => x.toFixed(digits).padStart(6)));
row("angle", angles, 0);
for (const part of parts.filter(({ level }) => level === "light" || level === "solved")) {
  const { poses, rest, held, deltas } = part, n = part.bent * 3, zero = angles.indexOf(0);
  const sizes = poses.map(p => length(part, p)), wide = poses.map(p => thickness(part, p));
  console.log(`\n${part.english} (${part.level}, ${part.role ?? "no role"}, ${part.vertices} points)`);
  row("length %", sizes.map(x => (100 * x) / sizes[zero]));
  // Tendon-excursion method: lever = change of length per radian.
  row("lever mm", sizes.slice(1).map((x, i) => (1000 * (sizes[i] - x)) / (((angles[i + 1] - angles[i]) * Math.PI) / 180)));
  row("width %", wide.map(x => (100 * x) / wide[zero]));
  row("volume %", poses.map(p => (100 * volume(part, p)) / volume(part, rest)));
  for (const [side, points] of Object.entries(held)) {
    const at = points.map(k => rest[k]);
    row(`off ${side}`, poses.map((p, i) => {
      const goal = side === "still" ? at : carried(at, side === "patella" ? 1 : 0, i);
      return 1000 * Math.max(...points.map((k, j) => norm(sub(p[k], goal[j]))));
    }));
  }
  for (const bone of bones) row(`into ${bone.english}`, angles.map((_, i) => 1000 * Math.max(...sunk(part, i, bone))));
  const at = (i, k) => deltas[i * n + k] * quantum * 1000;
  row("jerk", angles.map((_, i) => {
    if (!i || i === angles.length - 1) return 0;
    const before = angles[i] - angles[i - 1], after = angles[i + 1] - angles[i];
    let worst = 0;
    for (let k = 0; k < n; k += 3) worst = Math.max(worst, 2 * norm([0, 1, 2].map(x => (at(i - 1, k + x) * after + at(i + 1, k + x) * before) / (before + after) - at(i, k + x))));
    return worst;
  }));
}
