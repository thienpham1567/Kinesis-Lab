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

## Brachioradialis, second version (2026-12-30)

**Cause of the hugging, tested.** At 110° the straight line between its ends is 68% of the rest length, but the muscle ran along 84%.
The sideways hold ("sleeve") that keeps the biceps tendon in its groove also tied this muscle to the humerus and the forearm.
Alone, without the sleeve, its lever rose from 3.8 to 5.4 cm. Pulling 2.5 times harder or changing how evenly the belly shortens added
little, and a harder pull balled the belly up, so neither was kept. Only the brachioradialis now goes without the sleeve (`LOOSE`).

**One walk.** The poses were made in two separate runs before. Where a muscle rests depends a little on the way it came, so the halves
did not meet: without the sleeve the seam at 60–70° showed as a 10 mm jump. 70° to 110° now continue from 60°. After that 60° and 70°
were settled further, to 0.02 mm instead of 0.1 mm (`--angles 60,60 --resume … --tolerance 2e-5`).

| Quantity | First web version | Now | Published or level |
|---|---|---|---|
| Brachioradialis, peak lever | 3.5 cm | 5.7 cm | 7.7 cm (Murray 2000), level ±20% |
| Biceps long head, peak lever | about 3.6, one step 4.5 cm | 3.4–4.0, one step 4.3 cm | 4.7 cm (Murray 2000) |
| Worst abrupt point, any muscle | 11.0 mm | 8.3 mm | 4 mm |
| Brachioradialis points over 4 mm | at most 4.1% | 8–9% at 60° and 70° | 0 |
| Other muscles, points over 4 mm | at most 4.1% | at most 1.3% | 0 |
| More than 1 mm deeper into a neighbour | none | none | none |

Still not met: the brachioradialis lever (26% low), abrupt points, tendon length. The brachialis belly thins by 0.015 mm from 80° to
90°, less than one stored step; the check now ignores changes that small.

Tendon length depends on how it is read. Over the elements that are more than 90% tendon, at 110°: brachialis origin side 54% longer
as a weighted mean (56% before), 21% at most as a median (13% before); medial triceps origin side 20% (27% before); triceps insertion
side 9% (9% before). The earlier table's 11 to 14% matches the median and hid a few elements that stretch far. They sit deep in the crease, where the
brachialis now also looks wrinkled because the brachioradialis no longer covers it.

120° was tried again: the brachioradialis no longer buckles, but the brachialis, pressed by the biceps, did not come to rest, so the
motion still ends at 110°. No comparison with video of a real arm has been made. The owner saw the film and these figures and chose to
publish this version on 2026-12-30.

## Brachialis tendon, third version (2026-12-30)

**Cause of the crumpling.** The tendon was slack. The brachialis is fixed along a long patch of the humerus, and its pull started from
that whole patch, so it ran 38° (median) off the long axis and pressed the muscle against the bone. Started from the top quarter of the
patch it runs 10° off (`LENGTHWISE`). It also shortens harder now (`HARDER`, 3.5): twice was not enough to take up the slack, five and
seven times made the belly lump. Removing its sleeve, changing how evenly it shortens, or pulling harder in the old direction did not help.
The thicker brachialis pushed the brachioradialis towards the elbow (peak lever 4.4 cm), so that muscle pulls 1.5 times harder.
Both values are tuned for this model, not measured.

**Evening between angles.** 20° to 110° were made again in one walk from 10°. In the raw poses single points still jumped, more than in
the second version: 18 mm at worst (medial triceps at 70°), and half the brachioradialis points over 4 mm at 100°. The export now takes a
fifth of each correction from the angle before and a fifth from the angle after; 0° and both ends stay as settled. The lower jump figures
below come from this step, not from the simulation. Evening more put the long triceps 1.1 mm into its lateral head, evening less left
jumps of 8.8 mm.

| Quantity | Second version | Now | Published or level |
|---|---|---|---|
| Tendon crumple at 60° / 90° / 110° (25.3° at rest) | 31.7 / 35.5 / 38.3° | 27.3 / 31.2 / 33.8° | none |
| Brachialis origin side tendon, mean stretch at 110° (raw poses) | 54% | 19% | 3% |
| Brachioradialis, peak lever | 5.7 cm | 5.3 cm | 7.7 cm (Murray 2000), level ±20% |
| Biceps long head, peak lever | 3.4–4.0, one step 4.3 cm | 3.8 cm | 4.7 cm (Murray 2000) |
| Worst abrupt point, any muscle | 8.3 mm | 7.2 mm | 4 mm |
| Brachioradialis points over 4 mm | 8–9% at 60° and 70° | at most 1.2%, at 100° | 0 |
| Other muscles, points over 4 mm | at most 1.3% | at most 0.4% | 0 |
| More than 1 mm deeper into a neighbour | none | none | none |

Crumple is the mean angle between neighbouring faces of the brachialis tendon in the exported file.

Still not met: the brachioradialis lever (31% low, a little worse than before), abrupt points, tendon length. From about 90° the tendon
still makes one fold in the crease. From 100° to 110° the middle of the brachialis thins by 0.13 mm (0.7%) under the biceps although it
shortens; the check allows this for that muscle and step only. The check on abrupt points was tightened to the new figures.

120° was tried again and the brachialis still did not come to rest, so the motion ends at 110°. No comparison with video of a real arm has
been made. The owner saw the film, old beside new, with these figures, and chose to publish this version on 2026-12-30.

## Brachialis tendon in deep flexion, fourth version (2026-12-30)

**Cause of the fold.** At 110° about 4.6 cm of free tendon had only about 2.5 cm of room between the insertion and the end of the belly.
The brachialis is fixed to the humerus down to 2.2–2.4 cm above the hinge, so the belly could not draw up and the tendon folded.
Releasing the lowest attachments removed the fold but let the origin drift 27–37 mm; pulling harder in the lower belly made lumps.
Now every attachment stays, and the tissue beside the lowest tenth of them is soft (`LOOSE`, 3% of the firmness, fading from 7 to 14 mm),
so the belly slides up past it. It keeps its volume: a first try that softened that as well collapsed into what looked like a torn flap.
This layer and its values are a modelling choice tuned by eye and by the figures below, not measured tissue.

**How it was made.** 20° to 110° in one walk from 10°, as before. 110° did not come to rest that way (the brachialis was caught in the
biceps), so it was walked again from 100° with `--step .625 --settle 32`. All angles made again settled within 0.05 mm. The evening between angles
is unchanged.

| Quantity | Third version | Now | Published or level |
|---|---|---|---|
| Sharpest turn of the tendon at 90° / 110° (raw poses) | 66 / 93° | 42 / 52° | none |
| Tendon crumple at 60° / 90° / 110° (25.3° at rest) | 27.3 / 31.2 / 33.8° | 27.1 / 29.8 / 31.4° | none |
| Brachialis origin side tendon, mean stretch at 90° / 110° (raw poses) | 19 / 19% | 55 / 22% | 3% |
| Worst abrupt point, any muscle | 7.2 mm | 4.2 mm (medial triceps, 100°) | 4 mm |
| Points over 4 mm, any muscle | at most 1.2% | at most 0.1% | 0 |
| Brachioradialis, peak lever | 5.3 cm | 5.0 cm | 7.7 cm (Murray 2000), level ±20% |
| Biceps long head, peak lever | 3.8 cm | 3.6 cm | 4.7 cm (Murray 2000) |
| Brachialis belly thickness from 100° to 110° | 0.7% thinner | thicker | thicker at every step |
| More than 1 mm deeper into a neighbour | none | none | none |

The check on belly thickness is strict again for every muscle and step, and the check on abrupt points was tightened to the new figures.

Still not met: the brachioradialis lever (35% low, a little worse than before), the biceps lever (about 23% low), tendon length, and by a
hair the abrupt points. The tendon stretch at 90° comes from a few elements: the median there is under 5%. From about 80° a small dark
patch shows at the lower inner edge of the brachialis, where the muscle is drawn thin over its lowest attachments. The motion still ends
at 110°; 120° was not tried with this version. No comparison with video of a real arm has been made. The owner saw the film, old beside
new, with the main figures (not the stretch at 90°, which was read afterwards), and chose to publish this version on 2026-12-30.
