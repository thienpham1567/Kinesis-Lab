# Ankle and wrist motion on the Atlas model

Date: 2026-12-31. Plan: `../plans/2026-12-31-atlas-chuyen-dong-dot-2-co-chan-co-tay.md`. Local branch `atlas-motion-ankle-wrist`, not on the live site.
`reviewedBy: null`. An illustration with estimated gliding and bulging, not measured or clinically validated deformation.

## Levels, measured on the exported files

| Level | Ankle, 15 pieces | Wrist, 18 pieces | Met |
|---|---|---|---|
| Ends within 1 mm of the bone | passes | passes | yes |
| Volume within 5 % | 97.3–102.9 % | 99.0–101.6 % | yes |
| At most 3 mm deeper into a bone than the source | 0.8 mm | 2.4 mm | yes |
| No point more than 4 mm out of line between stored angles | 3.3 mm | 2.6 mm | yes |
| Right direction at every step, coloured muscles | 13 | 11 | yes |
| Strands past the joint within 1 mm of their own groove | passes | passes | yes |
| Bones at most this much deeper into each other | 0.4 mm | 0.6 mm | no limit set |
| File at most 3 MB | 1.3 MB | 1.1 MB | yes |

Ranges reached: ankle −15° to 40°, wrist −60° to 60°, as planned.

## Tendon distance from the axis near rest, mm

| | FCR | FCU | ECRL | ECRB | ECU | Achilles |
|---|---|---|---|---|---|---|
| Here | 12.6 | 8.3 | 8.3 | 10.5 | 7.2 | 38.0 |
| Measured | 12.2 ± 2.1 | 11.3 ± 2.1 | 6.6 ± 3.0 | 10.8 ± 2.8 | 4.0 ± 0.9 | 47.9 ± 4.5 |

FCU, ECU and the Achilles tendon are more than one standard deviation off. The page says so; nothing was tuned to the measurements. The
other coloured muscles were not compared with a measurement. The deep flexor of the big toe hardly shortens any more between 30° and 40°.

## Changes from the plan

- Plantaris and fibularis tertius have colour: UW Muscle Atlas gives both an action at the ankle.
- The pisiform turns with the hand, not with the triquetrum. That gives the direction Moojen 2001 describes; the amount is an estimate.
- Triquetrum, pisiform, scaphoid and lunate are shifted a little so that wrist bones do not run into each other (3.2 mm before, 0.6 after).
- Length in the tests is measured to the tip of the tendon and keeps thin slices. The old measure left out the bend round the wrist. The
  elbow's own test is unchanged.
- The right limb is matched within 5 mm instead of 3.5: one ligament (ulnolunate) differs by 4.8 mm between the sides of the source.

## Faults found while filming, and repaired

- Lone points that happen to lie near bone held the toe extensor back and made ledges. Only points in a cluster now count as an origin.
- The two heads of the ulnar wrist flexor slid against each other and came apart. Heads that share a tendon now slide as one.
- The Achilles tendon bent like a hook above the heel. It now leaves the bone at the upper edge and runs straight to the calf.

## Known differences from life

Foot in one piece; fixed ankle axis; fingers and toes still; no contact between muscles; retinacula only follow the bones, so the extensor
retinaculum of the ankle is drawn out 2.5 times at 40° and the flexor one shrinks. All but the figures are on the page.

## Browser

Dev server, built-in browser: `lower` and `full`, desktop dark and 375×812 light, both sides, both ends, keyboard, tap on a bent leg, two
buttons on the gastrocnemius card, knee to ankle mid-bend, failed download and retry, no sideways scroll. `upper` was only used for timing.
Name tags did not cover the fully bent elbow. Reduced motion was checked by test only. Not tested: a real phone, a screen reader.

## Frame time

Production build, 390×844 at 3×, CPU slowed 4 times, 150 frames, mean of the second run. A desktop stand-in. Limit 33 ms.

| Ankle on `lower` | Wrist on `upper` | Ankle on `full` |
|---|---|---|
| 15.9 | 13.3 | 20.7 |
