# Whole-body motion, round 1 (elbow + knee) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bend the elbow and the knee on the Atlas model itself, with everything past the joint moving along.

**Architecture:** Blender scripts write one file per joint (`version: 2`): bone segments, how far each point goes with them, and a correction per stored angle. `AtlasStage` matches those points by place to the meshes it already shows and moves them. The solved elbow poses are reused; new muscles go through the same solver one at a time against the bones ("light" level).

**Tech Stack:** Blender 4.5.9 + numpy (`scripts/motion/`), three.js 0.186, three-mesh-bvh, React 19, `node --test`.

**Spec:** [design](../specs/2026-12-30-atlas-chuyen-dong-toan-than-design.md)

## Global Constraints

- Source `.blend` files and every `public/anatomy/3d/*.glb` stay byte-identical.
- Light level: ends ≤ 1 mm off the bone, volume ±5%, ≤ 3 mm deeper into bone than in the source, no point jumping > 4 mm between stored angles, right direction at every step. If a deep angle fails, stop the slider earlier; never relax a level.
- The solved elbow muscles keep their own checks and bounds in `scripts/check-elbow-motion.mjs`.
- File per joint ≤ 3 MB. Nothing is fetched before Chuyển động is pressed.
- Points match the loaded bundle within 0.1 mm, or the motion reports an error and does not run.
- One joint at a time. No degrees shown. `reviewedBy: null`. CC BY-SA 4.0 with Z-Anatomy / BodyParts3D.
- User-facing text is Vietnamese. The level label is exactly "Mức kỹ" or "Mức nhẹ", with "Mức nhẹ: cơ đi theo xương và phình ước lượng, chưa mô phỏng cơ trượt và tì lên nhau."
- Tests run on `http://thu.localhost:3000`; never answer a recall question on `localhost:3000`.
- Push or merge only when the user says so.

## Knee facts to build on (abstracts read 2026-12-30 through PubMed's data service)

| Source | States | Use |
|---|---|---|
| [Iwaki 2000](https://pubmed.ncbi.nlm.nih.gov/11132285/), 6 unloaded cadaver knees | The medial condyle does not move front to back up to 110°; the lateral one rolls back; the tibia turns inward about 20° by 110°, about 5° of it in the first 10°, little from there to at least 45° | Shape of the tibial turn: 0→0°, 10→5°, 45→5°, 110→20°, eased, about an axis through the medial condyle |
| [Victor 2010](https://pubmed.ncbi.nlm.nih.gov/19890990/), 6 cadaver limbs | Passive inward turn averages 16° (12–20); loading reduces or reverses it | States the limit: this is an unloaded knee |
| [DeFrate 2007](https://pubmed.ncbi.nlm.nih.gov/17070815/), weight-bearing | Patellar tendon length unchanged from 30° to 110°; it leans forward below 60° and backward beyond | Patella placed by constant tendon length; the lean is a check |
| [Hosseinzadeh 2020](https://pubmed.ncbi.nlm.nih.gov/33088867/) | Patellar tendon lever 42.6, 39.9, 37.7, 36.2 mm at 0, 20, 40, 60° | Compare, report the difference, do not tune to it |

No figure was found for how much the patella tips against the femur, so its tip is fitted to an even gap with the groove and the page says it is estimated.

Popliteus, plantaris and sartorius bend the knee: [UW Muscle Atlas](https://rad.uw.edu/muscle-atlas/popliteus) (one page each), read 2026-12-30; [OpenStax §11.6](https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs) says the same in plain words.

## Review Focus

- Changing region or structure while a motion is loading: nothing late appears, and the new region is at rest.
- Tapping a muscle right after a fast drag at full bend: the muscle under the finger is chosen, not the one that used to be there.
- Turning motion off after moving: every point returns exactly to where it was, so a second opening does not drift.
- A right-side structure: the right limb moves, and its normals are not inside out.
- Layers hidden, one structure isolated or muscles made see-through before or during motion: still respected.

## Files

| File | Job |
|---|---|
| `scripts/motion/joint_source.py` (new) | Reads any joint's structures and patches; sorts them into still, rigid, solved, carried |
| `scripts/motion/knee_motion.py` (new) | Knee and patella placement per angle |
| `scripts/motion/build_light.py` (new) | Runs each new muscle alone against the bones |
| `scripts/motion/export_joint.py` (new, replaces `export_elbow.py`) | Writes `elbow-left` and `knee-left`, version 2 |
| `scripts/lib/joint-shapes.mjs` (new), `scripts/check-joint-motion.mjs` (new) | Measure both files from their own bytes |
| `src/components/atlas3d/motion/joint-motion.ts` (new, replaces `elbow-motion.ts`) | Decode, blend, which structure belongs to which joint |
| `src/components/atlas3d/motion/atlas-motion.ts` (new) | Binds a motion to the stage's meshes, moves and restores them |
| `src/components/atlas3d/motion/JointMotionPanel.tsx`, `useJointMotion.ts` (new) | Controls, question, download, playing |
| `atlas-stage.ts`, `types.ts`, `Atlas3DExplorer.tsx` (change) | Wiring |

---

### Task 1: Version 2 file, with the elbow converted

**Files:** create `scripts/motion/export_joint.py`, `src/components/atlas3d/motion/joint-motion.ts`, `scripts/lib/joint-shapes.mjs`; test `scripts/check-joint-motion.mjs`. The live `elbow-left.*` stays until Task 7; write `elbow-left-v2.*` beside it.

**Interfaces – produces:**

```ts
export type JointId = "elbow" | "knee";
export type Segment = { name: string; centre: Vec3; turns: Quat[]; shifts: Vec3[] };   // one per angle: x' = turn·(x − centre) + centre + shift
export type JointPart = { id: string; level: "solved" | "light" | "carried" | "rigid"; role: "flexor" | "extensor" | null;
  segment: number; vertices: number; rest: Int16Array; weight: Uint8Array | null; deltas: Int16Array | null };
export type JointMotion = { joint: JointId; angles: number[]; quantum: number; segments: Segment[]; parts: JointPart[] };
export function decodeJoint(info: unknown, bin: ArrayBuffer): JointMotion;             // throws on another version or a short file
export function segmentPose(m: JointMotion, segment: number, t: number): { turn: Quat; centre: Vec3; shift: Vec3 };
export function poseJointPart(m: JointMotion, part: JointPart, t: number, out: Float32Array): void;
export function restT(m: JointMotion): number;                                       // t of angle 0
```

Angles need not be evenly spaced. Turns are blended by slerp, shifts and corrections by Catmull-Rom. `rest` stays for matching; no triangle index is stored, because the Atlas mesh has its own. Rigid parts store `rest` too.

- [ ] Write tests: `decodeJoint` refuses version 1, a cut file and a longer file; at each stored elbow angle every point of the 8 muscles is within 0.1 mm of version 1's `poseVertices`, and halfway between stored angles within 0.2 mm; at `restT` every part is within 0.1 mm of rest.
- [ ] Run `node --test scripts/check-joint-motion.mjs`; expect FAIL (no module).
- [ ] Implement, export with `.data/motion/blender.sh --python-exit-code 1 --python scripts/motion/export_joint.py -- elbow`, run again; expect PASS.
- [ ] Commit.

### Task 2: Move the Atlas model

**Files:** create `atlas-motion.ts`; change `atlas-stage.ts`, `types.ts`; test `scripts/check-atlas-motion.mjs`.

**Interfaces – consumes** Task 1. **Produces:**

```ts
export class AtlasMotion {
  constructor(motion: JointMotion, side: "left" | "right", meshes: ReadonlyMap<string, THREE.Mesh[]>);  // throws MotionMismatch
  seek(t: number): void;
  settle(mesh: THREE.Mesh): void;   // refits one mesh's search tree if it moved since
  restore(): void;                  // exact original positions, normals, matrices, trees
}
// AtlasCanvasProps
motion?: { data: JointMotion; side: "left" | "right"; t: number; direction: "flex" | "extend" | null } | null;
onMotionError?: () => void;
```

Matching: a grid over the part's rest points, nearest within 0.1 mm; the right side is the left mirrored in x. A right-side part whose mirror misses by more than that but ≤ 3 mm (the few small ligaments listed in the design) is moved by the nearest point's motion instead of its place; the test names them. Normals come from the part's joined points, so tissue seams stay smooth. Hit tests settle a mesh before asking it. `direction: null` keeps normal colours while the question is open. Thickness and material study are off while `motion` is set.

- [ ] Write tests with real bundle geometry (decoded once through Blender to a gitignored fixture, or the Draco decoder in Node if it loads): all 40 elbow parts bind in `full` and `upper`; one point moved 1 mm makes the constructor throw; at t = 1 the pointer hit on the biceps returns the biceps; `restore()` gives byte-equal positions after ten random seeks; a right-side bind mirrors the left within 0.1 mm and keeps triangle winding; hidden, isolated and opacity states survive `seek`.
- [ ] Run; expect FAIL. Implement. Run; expect PASS, and `npm run check:atlas-render`, `npm run check:atlas-search` and `npm run check:atlas-recall` still pass.
- [ ] Commit.

### Task 3: Everything that has to follow the elbow and the knee

**Files:** create `joint_source.py`; extend `export_joint.py`; extend `check-joint-motion.mjs`.

**Interfaces – produces:** `load_joint(name) -> dict(parts, segments, angles, still, rigid, solved, light, carried)`; `python … joint_source.py -- knee --list` prints every structure with its group, its patches and how each patch was found (`named`, `head shares patch`, `touches bone`).

- Rigid: every structure of the limb wholly past the joint. Carried: ligaments, capsules, menisci, fat pad, retinacula and the iliotibial tract: each point goes with the bone it is fixed to, eased between them. Light: every remaining muscle that crosses the joint (elbow: forearm muscles from the epicondyles, supinator, pronator teres; knee: quadriceps, hamstrings, sartorius, gracilis, popliteus, plantaris, both heads of gastrocnemius).
- [ ] Write tests: for each joint and side, every manifest structure of that limb whose lowest point is past the joint is in the file or in a short, commented list of still ones (femur, adductor magnus); no rigid part moves against its bone; carried points attached to a bone stay within 1 mm of it.
- [ ] Run; expect FAIL. Implement; export the elbow with carried and rigid parts only. Run; expect PASS for the elbow, knee tests skipped with the reason "no knee file yet".
- [ ] Commit.

### Task 4: Knee and patella placement

**Files:** create `knee_motion.py`; test `scripts/motion/check_knee_motion.py` (run through Blender).

**Interfaces – produces:** `knee_pose(degrees) -> dict(tibia=(turn, centre, shift), patella=(turn, centre, shift))`, zero at the source pose; angles `[0, 10, 20, 40, 60, 80, 100, 120]`, cut at the last one that passes.

- The flexion axis is fitted as in `find_axis`, starting from the knee centre of `Biomechanics.blend` ([0.081, 0.016, 0.455] in source axes), then the tibial turn from the table above is added about the medial condyle.
- [ ] Write asserts: femur–tibia and femur–patella overlap ≤ 1 mm more than in the source; medial condyle contact moves ≤ 3 mm front to back up to 110°; the lateral one moves back; inward turn at 110° is 20 ± 1° and never outward; patellar tendon length constant within 2%; it leans forward below 60° and backward at 100°; print its lever against Hosseinzadeh at 0/20/40/60°.
- [ ] Run; expect FAIL. Implement. Run; expect PASS. If the source geometry cannot satisfy both the turn and the overlap, reduce the turn, print by how much, and put it in the page's limits.
- [ ] Commit.

### Task 5: Light-level muscles

**Files:** create `build_light.py`; small change to `soft_muscle.py` (a third held group that follows the patella).

**Interfaces – consumes** Tasks 3–4. **Produces:** `.data/motion/light/<joint>/<structure>.pickle` with one surface per angle; `SoftBody(..., via=())` and `ends` of any length in `solve`.

- One setting for every muscle; no per-muscle constants. Bones push, muscles do not push each other. Muscles run in parallel processes, at most 5 at a time (10 cores). Time each one; if the knee takes over 15 minutes, use coarser cells.
- [ ] Extend `check_soft_muscle.py`: a bar held at both ends and in the middle follows all three; existing checks still pass.
- [ ] Extend `check-joint-motion.mjs` with the light bounds in Global Constraints, plus: knee flexors shorten and the quadriceps lengthens at every step; report (not fail) overlap between neighbouring muscles.
- [ ] Run; expect FAIL. Build the knee, then the elbow's forearm muscles; export both. Run; expect PASS, file sizes ≤ 3 MB.
- [ ] Film knee and elbow from four sides, whole body and close; look for flattening, twisting, bone showing through. Fix what the film shows before going on.
- [ ] Commit.

### Task 6: Controls in the Atlas

**Files:** create `JointMotionPanel.tsx`, `useJointMotion.ts`; change `Atlas3DExplorer.tsx`; test `scripts/check-joint-motion-ui.mjs` (extend the explorer harness).

**Interfaces – consumes** `JointMotion`, `AtlasCanvasProps.motion`. **Produces:** `jointsFor(structureId)`, `jointsIn(area)`; a joint is offered only when every one of its parts is in the loaded bundle.

- Toolbar button **Chuyển động**; joint list "Khuỷu", "Gối"; "Trái | Phải"; slider "Duỗi–Gập"; "Chạy / Dừng"; "0,5×"; legend "Ngắn lại / Dài ra" with names; level label; "Nguồn và giới hạn". From a muscle's card "Xem chuyển động" opens the same thing and asks "Khi gập gối, cơ này ngắn lại hay dài ra?" first.
- Limits text for the knee: unloaded knee, patella tip estimated, muscles do not press on each other, other joints still.
- [ ] Carry every behaviour in `check-elbow-motion-ui.mjs` over to the new panel, and add: motion cannot open while a recall question is open, and one that opens closes it; changing region, joint or side mid-download shows nothing late; leaving restores the view; nothing is fetched before the button; reduced motion does not play by itself.
- [ ] Run; expect FAIL. Implement. Run; expect PASS, with `npx tsc --noEmit`, `npx eslint src scripts`, `npm run check:ui`, `npm run design:check` (only the known `globals.css` finding).
- [ ] Commit.

### Task 7: Take the separate elbow frame out, check, show

**Files:** delete `ElbowMotion.tsx`, `motion-stage.ts`, `elbow-motion.ts`, `export_elbow.py`, `check-elbow-motion-ui.mjs`, version 1 of `elbow-left.*`; `elbow-left-v2.*` takes its name. `check-elbow-motion.mjs` reads version 2 with the same bounds. Update `package.json` scripts, `ATTRIBUTION.md`, `docs/medical-evidence-policy.md`; create `docs/superpowers/reviews/2026-12-30-joint-motion.md` with every figure, met or not.

- [ ] All checks and `npm run build` pass.
- [ ] Browser on `thu.localhost:3000`: mouse, touch, keyboard, phone size, light and dark, reduced motion, failed download, region change mid-motion, tap at full bend, `full`, `upper` and `lower`.
- [ ] Frame time while dragging the knee, phone size with 4× CPU slowdown: ≤ 33 ms. If over, first thin out the iliotibial tract's work.
- [ ] Commit. Send the film and the figures; ask the user to judge the light level and to try a phone. Do not merge or push before their yes.
