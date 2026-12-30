# Elbow motion, part 1: poses, measurements and film

Date: 2026-12-24. Plan: `../plans/2026-12-24-atlas-chuyen-dong-khuyu.md`, tasks 1–4. Nothing on the website has changed.
`reviewedBy: null`. This is a soft-tissue simulation for illustration, not measured or clinically validated deformation.

## Result against the acceptance levels

Measured by `scripts/check-elbow-motion.mjs` from the exported file, independently of the builder. 14 angles, −10° to 120°.

| Level | Result | Met |
|---|---|---|
| Volume within 3% | 97.2–100.3% | yes |
| Attachments within 1 mm | at most 0.72 mm (builder) | yes |
| Flexors shorten, extensors lengthen at every step | all eight | yes |
| Biceps shortens more mid-belly than near the elbow | long head 35.6% against 12.9% at 120° | yes |
| File at most 3 MB | 1.9 MB | yes |
| Belly thickness follows length | all but the anconeus from 110° to 120° (+0.05 mm) | no |
| At most 1 mm deeper into a neighbour than the source | one point at 120°, 1.0 mm, lateral triceps in anconeus | no |
| No point bends its path by more than 4 mm | met by all muscles to 50°; isolated points from 60°; 1,469 brachioradialis and 181 biceps points at 110° | no |
| Tendon length within 3% | biceps, brachioradialis, anconeus yes; triceps +4 to +9.5%, brachialis origin side +11 to +14% | no |
| Moment arm within 20% of measurement | see below | no |

The tendon row is measured in the simulation (`stretch` along the pull) and has no test on the exported file yet.

## Against published measurements

| Quantity | Published | Here |
|---|---|---|
| Biceps long head, peak moment arm | 4.7 cm (Murray 2000) | about 3.6, one step 4.5 cm |
| Triceps long head | 2.3 cm (Murray 2000) | 2.1 cm |
| Brachioradialis, peak | 7.7 cm (Murray 2000) | 3.5 cm |
| Biceps mid-belly shortening | 26–28% (Pappas 2002) | 25% at 60°, 32% at 90° (long head) |
| Biceps near the distal tendon | 4–7% (Pappas 2002) | 4% at 60°, 9% at 90° (long head); short head 17–24% |

Read as PubMed abstracts only; full texts could not be opened on 2026-12-24. Pappas used low loads and a different range, so the
angles are not matched. The brachioradialis is the largest gap: the model lets it hug the elbow, while a longer lever needs it to
stand off the joint. The cause has not been tested.

## What looks wrong on the film

- 110° to 120°: the brachioradialis buckles suddenly and the biceps shifts. This range is not natural yet.
- Up to 110° no jump, crossing or broken tendon was seen in the frames looked at (three views).
- No comparison with a video of a real arm has been made yet, although the plan asks for one.

## Changes from the plan

- Projective dynamics instead of XPBD.
- "Settled" means that in 40 iterations 99% of nodes move under 0.1 mm and none over 1 mm. The first rule looked at single
  iterations and passed poses that were still millimetres away.
- The inside test is confirmed with a winding number: vertex normals reported 12–19 mm overlaps that were about 1 mm.
- In a curl only the flexors pull; triceps and anconeus are passive. The solver tests use the same rule.
- A light sideways hold was added. Without it the long biceps tendon left its groove between 40° and 50°. Tissue over the groove
  holds this tendon ([StatPearls NBK537018](https://www.ncbi.nlm.nih.gov/books/NBK537018/); whether it is a separate ligament is
  debated), and fascia encloses the arm muscles ([Elsevier](https://www.elsevier.com/resources/anatomy/connective-tissue/fasciae/brachial-fascia/20441)).
  Both read as search summaries only. The strength is tuned for this model, not measured.

## Decision and web version (2026-12-30)

The owner chose to put the motion on the website up to 110° with the remaining differences stated there. The exported file holds
13 angles, −10° to 110° (1.8 MB). At this range thickness and overlap meet their levels. Not met: the 4 mm level for abrupt
points (at most 4.1% of a muscle's points per step from 60° on, 11.0 mm at worst), tendon length, and moment arms.
`scripts/check-elbow-motion.mjs` now holds the abrupt points at what they were that day instead of at 4 mm.
A comparison with video of a real arm has still not been made.
