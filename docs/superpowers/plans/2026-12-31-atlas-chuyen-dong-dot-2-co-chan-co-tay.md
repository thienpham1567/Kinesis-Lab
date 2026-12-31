# Whole-body motion, round 2 (ankle + wrist) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the ankle (gập mu – gập gan) and the wrist (duỗi – gập) on the Atlas model itself, and stop name tags from covering a joint that is being moved.

**Architecture:** Same file format and same viewer as round 1. New is how the long tendons are made: each one slides along its own path and is then carried round the joint, computed directly instead of settled by the soft-body solver. The bones follow published in vivo figures. The web side gains two joints, both starting from the middle of their slider.

**Tech Stack:** Blender 4.5.9 + numpy (`scripts/motion/`), three.js 0.186, React 19, `node --test`.

**Spec:** [design](../specs/2026-12-30-atlas-chuyen-dong-toan-than-design.md), round 2. Round 1: [plan](2026-12-30-atlas-chuyen-dong-toan-than-dot-1.md), [figures](../reviews/2026-12-30-joint-motion.md).

## Global Constraints

- Source `.blend` files, every `public/anatomy/3d/*.glb`, `elbow-left.*` and `knee-left.*` stay byte-identical.
- Light level: ends ≤ 1 mm off the bone, volume ±5%, ≤ 3 mm deeper into bone than in the source, no point jumping > 4 mm between stored angles, right direction at every step. If a deep angle fails, stop the slider earlier; never relax a level.
- File per joint ≤ 3 MB. Nothing is fetched before Chuyển động is pressed. Points match the loaded bundle within 0.1 mm or the motion does not run.
- One joint at a time. No degrees shown. `reviewedBy: null`. CC BY-SA 4.0 with Z-Anatomy / BodyParts3D.
- User-facing text is Vietnamese, with the app's own words: "Gập mu cổ chân", "Gập gan cổ chân" (`rom-norms.ts`).
- Fingers, toes, radial/ulnar deviation and inversion/eversion do not move. The page says so.
- Tests run on `http://thu.localhost:3000`; never answer a recall question on `localhost:3000`. Push or merge only when the user says so.

## Joint facts (read 2026-12-31; abstracts, except where "full text")

| Joint | Source | States | Use |
|---|---|---|---|
| Ankle | [Sheehan 2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC2912255/), 25 ankles in vivo, full text | The talocrural joint can be modelled as a fixed hinge; the subtalar cannot | One hinge |
| Ankle | [Lundberg 1989](https://pubmed.ncbi.nlm.nih.gov/2915016/), 8 volunteers | The axis changes through the range; every axis lies close to the midpoint between the malleolar tips | Axis through both tips; the change is a stated limit |
| Ankle | [Lundberg 1989](https://pubmed.ncbi.nlm.nih.gov/2731829/); [Behling 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11755030/) | Arch joints give 10–41% of the movement from 30° plantarflexion to neutral; the subtalar joint about 20% in gait | Stated limit: here the foot moves as one piece |
| Ankle | [Wolfram 2018](https://pubmed.ncbi.nlm.nih.gov/29410839/), 11 people, MRI | Achilles lever 47.9 ± 4.5 mm | Compare, report, do not tune |
| Wrist | [Wolfe 2000](https://pubmed.ncbi.nlm.nih.gov/11040301/), 20 wrists in vivo | Share of the capitate's turn: scaphoid 73% and lunate 46% in flexion, 99% and 68% in extension, linear | Turn of each bone |
| Wrist | [Salvia 2000](https://pubmed.ncbi.nlm.nih.gov/10627326/) | The pivot lies in the head of the capitate, not at one fixed spot | Axis through the capitate head |
| Wrist | [Moritomo 2006](https://pubmed.ncbi.nlm.nih.gov/16510829/) | Lunate and triquetrum together form one joint with the distal row | The triquetrum goes with the lunate |
| Wrist | [Moojen 2001](https://pubmed.ncbi.nlm.nih.gov/11561244/) | The pisiform glides on the triquetrum and leaves it a little in flexion; no share given | It goes with the triquetrum; stated as an estimate |
| Wrist | [Garland 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5793998/), 10 specimens, full text; [Horii 1993](https://pubmed.ncbi.nlm.nih.gov/8423325/) | Levers below; steady through the range | Compare; steady levers are what this method gives |

### Roles that get a colour

- Ankle, gan: soleus, tibialis posterior, flexor digitorum longus ([UW Muscle Atlas](https://rad.uw.edu/muscle-atlas/soleus), one page each); flexor hallucis longus, fibularis longus, fibularis brevis ([Klein 1996](https://pubmed.ncbi.nlm.nih.gov/8839014/)); both heads of gastrocnemius (triceps surae in Klein 1996).
- Ankle, mu: tibialis anterior, extensor hallucis longus, extensor digitorum longus ([OpenStax §11.6](https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs)).
- Wrist, gập: flexor carpi radialis, flexor carpi ulnaris (Garland 2018), palmaris longus, flexor digitorum superficialis (UW).
- Wrist, duỗi: extensor carpi radialis longus and brevis, extensor carpi ulnaris (Garland 2018), extensor digitorum (UW).
- Everything else moves in its normal colour. Plantaris and fibularis tertius: look for a source in Task 5, colour only if found. Abductor pollicis longus stays uncoloured: a flexor lever of 6.8 mm is measured, but on this model it is 0.5 mm.

## What a trial on the real model showed (2026-12-31, throwaway script, crude version)

- **Bones.** With the malleolar axis the talus goes at most 0.6 mm into the tibia or fibula at 20° mu, and stays clear up to 40° gan; at 40° mu it is 5.6 mm inside. With the wrist shares above, scaphoid and lunate never touch the radius from −60° to 60°.
- **Levers at rest, mm**

| | FCR | FCU | ECRL | ECRB | ECU | Achilles |
|---|---|---|---|---|---|---|
| Model | 13.7 | 11.9 | 8.9 | 10.9 | 8.2 | 36 |
| Measured | 12.2 ± 2.1 | 11.3 ± 2.1 | 6.6 ± 3.0 | 10.8 ± 2.8 | 4.0 ± 0.9 | 47.9 ± 4.5 |

  Four agree. The Achilles tendon lies closer to the axis than in living people, and the ulnar extensor further away. Both go on the page.
- **Sliding tendons.** Nine muscles, all angles, 2 seconds. Volume 97–105%, every muscle in the right direction (FDS 11.7 mm over 60°, 12 expected from its lever). Not yet good enough: 3.1 to 3.7 mm into bone at 40° gan for five muscles (limit 3), and 1 in 100 tendon edges stretched 1.1 to 2.1 times at the deepest angles, mostly where strands part. Task 2 must bring both down.

Ranges aimed for: ankle −15° (mu) to 40° (gan); wrist −60° to 60°. CDC passive means in the app for adults aged 20–69: mu 12–14°, gan 49–62°.

## Review Focus

- Opening the ankle or wrist: the slider stands at the model's own pose, in the middle, and nothing jumps.
- A muscle that crosses two joints (gastrocnemius, plantaris): the card must let the user say which joint, and the question must be about that one.
- Switching from knee to ankle on the same leg: the knee is straight again before the ankle moves.
- Tendons that part into four (toes, fingers) at both ends of the slider: no strand tears off, crosses its neighbour or leaves its finger.
- Name tags: gone while a joint is out of its rest pose or moving, back afterwards, and the user's own label switch is untouched.

## Files

| File | Job |
|---|---|
| `scripts/motion/tendon_slide.py` (new) | Path of a muscle and its tendons; sliding along it |
| `scripts/motion/ankle_wrist.py` (new) | Axes, placements of every moving bone, `--check` |
| `scripts/motion/joint_source.py` (change) | `JOINTS["ankle"]`, `JOINTS["wrist"]` with a `sliding` table |
| `scripts/motion/export_joint.py` (change) | `ankle()`, `wrist()`; any number of segments |
| `scripts/check-joint-motion.mjs`, `check-atlas-motion.mjs`, `check-joint-motion-ui.mjs`, `lib/joint-shapes.mjs` (change) | Same levels for the new joints |
| `src/components/atlas3d/motion/joint-motion.ts`, `JointMotionPanel.tsx`, `Atlas3DExplorer.tsx`, `atlas-stage.ts` (change) | Two joints, their words, name tags |

---

### Task 1: Name tags out of the way

Small and useful on its own for elbow and knee.

**Files:** change `atlas-stage.ts:239`; test `scripts/check-atlas-motion.mjs`.

- [ ] Test: with a motion set and `t` away from `restT`, the callouts are asked to hide; at `restT` or with `motion` null they follow `showStructureLabels` as before; `showStructureLabels` itself is never changed.
- [ ] Run `node --test scripts/check-atlas-motion.mjs`; expect FAIL. Implement: one condition beside the existing `this.resting === null`. Run; expect PASS.
- [ ] Look at the elbow at phone size, fully bent: the arm is uncovered. Commit.

### Task 2: Bones and sliding tendons

**Files:** create `tendon_slide.py`, `ankle_wrist.py`; test `scripts/motion/check_tendon_slide.py` (through Blender).

**Interfaces – produces:**

```python
# tendon_slide.py
def skeleton(v, faces, muscle, far) -> Path        # muscle: per triangle; far: vertices known to lie beyond the joint. Sections 5 mm apart; stray branches joined to the nearest real one
def slide(path, carry) -> np.ndarray               # carry(points) -> points at this angle. Tendon keeps its length, the belly takes the change, its girth goes with 1/sqrt(length)
# ankle_wrist.py
ANGLES = {"ankle": [-15, -7.5, 0, 10, 20, 30, 40], "wrist": [-60, -40, -20, 0, 20, 40, 60]}   # cut at the last one that passes; positive is gan / gập
def placements(joint, pieces) -> dict              # degrees -> segment name -> (turn, centre, shift)
```

Segments: ankle `foot`; wrist `hand`, `scaphoid`, `lunate` (with triquetrum and pisiform). The Achilles tendon has no sheath: its path runs straight from the heel to the end of the soleus. All other tendons follow the bend, as the retinacula hold them.

- [ ] Asserts on a made-up strap and on a strap that parts into two: tendon length kept within 2%, volume within 3%, held ends exact, zero angle gives the source back exactly, both strands stay joined.
- [ ] Asserts on bones: talus ≤ 1 mm deeper into tibia or fibula, carpal bones ≤ 1 mm deeper into the radius and into each other than in the source; bone turns equal Wolfe's shares; print the lever table above.
- [ ] Run; expect FAIL. Implement. Run; expect PASS.
- [ ] Bring the trial's two faults down: points pushed out of bone along the bone's own surface, eased over their neighbours; strand forks shared between branches. If 40° gan still fails, end at the last angle that passes and record why.
- [ ] Commit.

### Task 3: Everything that follows, and the files

**Files:** change `joint_source.py`, `export_joint.py`, `check-joint-motion.mjs`, `check-atlas-motion.mjs`, `lib/joint-shapes.mjs`.

**Interfaces – consumes** Task 2. **Produces:** `ankle-left.{json,bin}`, `wrist-left.{json,bin}`, version 2, unchanged format.

- Muscles that share a tendon are slid as one: soleus + both heads of gastrocnemius + calcaneal tendon; extensor digitorum longus + its tendon; both heads of flexor carpi ulnaris, of extensor carpi ulnaris, and of flexor digitorum superficialis.
- Stay still: tibia, fibula, interosseous membranes, tibiofibular ligaments, radius, ulna, distal radio-ulnar ligaments and disc, brachioradialis, pronator quadratus.
- Rigid: foot, hand and everything wholly inside them. Carried: retinacula, the ligaments and capsule across the joint.
- [ ] Extend the round 1 checks to both joints: every structure of the limb past the joint is in the file or in the commented list of still ones; the light levels; right direction for every coloured muscle; no strand of a finger or toe tendon more than 1 mm further from its bone than in the source; file sizes; both sides bind in `full` and `upper` / `lower`; restoring is exact; `elbow-left` and `knee-left` hashes unchanged.
- [ ] Run; expect FAIL. Implement and export. Run; expect PASS.
- [ ] Film both joints from four sides, whole body and close, forwards and back. Look for tears at the forks, tendons lifting off or sinking in, a kinked Achilles tendon. Fix before going on.
- [ ] Commit.

### Task 4: Controls

**Files:** change `joint-motion.ts`, `JointMotionPanel.tsx`, `Atlas3DExplorer.tsx`; test `check-joint-motion-ui.mjs`.

**Interfaces – produces:** `JointId = "elbow" | "knee" | "ankle" | "wrist"`; `motionsOf(structureId): MuscleMotion[]` in place of `motionOf`; on `Joint`: `ends: [string, string]` (slider ends), `flexing: string`, `extending: string`, `levelText: string`.

| | Elbow, knee | Ankle | Wrist |
|---|---|---|---|
| Button | Khuỷu, Gối | Cổ chân | Cổ tay |
| Slider ends | Duỗi – Gập | Gập mu – Gập gan | Duỗi – Gập |
| Question | Khi gập gối, … | Khi gập gan cổ chân (mũi chân hướng xuống), cơ này ngắn lại hay dài ra? | Khi gập cổ tay, … |

- Level text for the two new joints: "Mức nhẹ: gân trượt theo đường đi của nó, cơ phình ước lượng; các cơ chưa tì lên nhau."
- A muscle with one joint keeps "Xem chuyển động". One with two gets a button for each: "Xem chuyển động ở gối", "Xem chuyển động ở cổ chân".
- "Xem một lần" from a question starts at rest, goes to full gập or gập gan and returns to rest.
- [ ] Tests for each row of the table, the two-button card, the slider starting at rest with the right spoken value ("Tư thế gốc"), both directions of colour, and every round 1 behaviour for the new joints.
- [ ] Run; expect FAIL. Implement. Run; expect PASS, with `npx tsc --noEmit`, `npx eslint src scripts`, `npm run check:ui`, `npm run design:check` (only the known `globals.css` finding).
- [ ] Commit.

### Task 5: Sources on the page, checks, show

**Files:** `JointMotionPanel.tsx` (sources), `ATTRIBUTION.md`, `docs/medical-evidence-policy.md`; create `docs/superpowers/reviews/2026-12-31-ankle-wrist-motion.md` with every figure, met or not.

- Limits on the page. Ankle: foot in one piece, though arch and subtalar joint share the movement in life; one fixed axis; Achilles tendon closer to the axis than measured; toes still. Wrist: pisiform and triquetrum estimated; fingers still, though long finger tendons would pull on them; ulnar extensor further from the axis than measured. Both: stops before the end of the real range.
- [ ] Re-open each cited page before writing its sentence; say "đọc phần tóm tắt" where only the abstract was read.
- [ ] All checks and `npm run build` pass, run side by side where they do not depend on each other.
- [ ] Browser on `thu.localhost:3000`: mouse, touch, keyboard, phone size, light and dark, reduced motion, failed download, knee → ankle and elbow → wrist mid-motion, tap at both ends, `full`, `upper`, `lower`.
- [ ] Frame time at phone size with 4× CPU slowdown: ≤ 33 ms for each joint on its limb; whole body reported next to round 1's 34.7 ms.
- [ ] Commit. Send the film and the figures. Do not merge or push before the user's yes.
