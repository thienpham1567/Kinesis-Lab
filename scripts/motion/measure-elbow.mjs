// Prints the exported elbow beside published measurements: node scripts/motion/measure-elbow.mjs
import { angles, length, muscles, rest, shapes, thickness, thirds, volume } from "../lib/elbow-shapes.mjs";

const pad = (x, n = 7) => String(x).padStart(n);
for (const part of muscles) {
  const poses = shapes.get(part.english), sizes = poses.map(p => length(part, p)), wide = poses.map(p => thickness(part, p));
  const zero = angles.indexOf(0), red = volume(part, rest(part));
  console.log(`\n${part.english}`);
  console.log("angle    ", ...angles.map(a => pad(a)));
  console.log("length % ", ...sizes.map(x => pad((100 * x / sizes[zero]).toFixed(1))));
  console.log("width %  ", ...wide.map(x => pad((100 * x / wide[zero]).toFixed(1))));
  console.log("volume % ", ...poses.map(p => pad((100 * volume(part, p) / red).toFixed(1))));
  // Tendon-excursion method: moment arm = change of length per radian.
  console.log("arm cm   ", ...sizes.slice(1).map((x, i) => pad((100 * (sizes[i] - x) / ((angles[i + 1] - angles[i]) * Math.PI / 180)).toFixed(1))));
}
for (const name of ["Long head of biceps brachii", "Short head of biceps brachii"]) {
  const part = muscles.find(p => p.english === name);
  console.log(`\n${name}: shortening % of the belly by thirds, shoulder to elbow`);
  for (const a of [30, 60, 90, 120].filter(x => angles.includes(x))) console.log(pad(a), ...thirds(part, angles.indexOf(a)).map(x => pad((100 * x).toFixed(1))));
}
