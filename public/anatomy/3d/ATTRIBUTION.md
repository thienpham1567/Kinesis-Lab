# Kinesis Lab anatomy assets

## Source and attribution

- **Z-Anatomy — The libre 3D atlas of anatomy — CC BY-SA 4.0**.
  Source: https://github.com/Z-Anatomy/Models-of-human-anatomy
  Revision: `0dd2329622c42b4fdcaabbf5ff6ad234df49b659`.
  Original files: `Z-Anatomy.zip` (`Startup.blend`) and `TA2.csv`.
- **BodyParts3D — The Database Center for Life Science — CC BY-SA 2.1 Japan**.
  Original model database: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/
- The upstream credits and license notice are preserved in [SOURCE-LICENSE.txt](./SOURCE-LICENSE.txt).
- These adapted model bundles and anatomy metadata are distributed under **Creative Commons Attribution-ShareAlike 4.0 International**:
  https://creativecommons.org/licenses/by-sa/4.0/

## Changes by Kinesis Lab

Exported the source musculoskeletal meshes into glTF 2.0 GLB bundles, compressed with Draco; separated regional bundles; added stable structure IDs, selected Vietnamese display labels, search metadata, and mappings to the existing Kinesis Lab PT library. Source English and available Latin names are retained. Full physical mesh geometry is retained within each selected structure; regional bundles do not create artificial cut surfaces.

### Runtime catalog corrections (2026-10-28)

The distributed `manifest.json` and the upstream CSV comparison retain the original source strings. The browser resolves a separate correction catalog in `src/lib/clinical/atlas-corrections.json`: four Latin spelling/repetition corrections across eight structures, three restored side labels based on paired placement within the source model, six shoulder learning-region links, and seven named structures with separately sourced anatomical tissue labels. Each record retains its expected original values, sources, actual reading scope/date, basis and `reviewedBy: null`; resolved structures retain their original metadata. The interface distinguishes these catalog corrections from the separate Vietnamese terminology comparisons. Source placement comparison is not independent anatomical verification.

The filters “Hệ xương”, “Hệ cơ–gân” and “Khớp & dây chằng” describe source display groups. They are not histological classifications. The seven tissue-label comparisons apply only to their named structures; they do not verify every structure sharing a source material or display group. Source geometry, material assignments, bundle membership and derived thickness remain unchanged. The original CSV audit counts describe original strings, not the corrected runtime catalog or medical validation.

### Derivative CSV audit replay (2026-10-28)

The pinned `TA2.csv` SHA-256 is `0f9092a328b27dcd15d696d9f9a4087deb229a1aad21b75876657622de835974`. The corrected parser retains 7,298 populated rows, including 105 keys with suffixes (for example `1265*1`) and one populated row with no key. It preserves complete English/Latin names, including parentheses and synonym qualifiers, and normalizes only Unicode NFKC, case and whitespace. **1,023 of 1,031** original catalog English/Latin pairs match; **8** do not. Retaining the 105 suffixed CSV rows adds 139 matched catalog structures; these are distinct row and structure counts. This supersedes the numeric-only parser's 884/147 result, preserved with its original 2026-10-19 metadata in `catalog-evidence-history.json`.

`upstreamRowIds` are derivative CSV row keys. Neither numeric keys nor suffix removal establishes a canonical FIPAT ID. Separate `canonicalTa2Id` values exist only for the two original-FIPAT terminology comparisons already read on 2026-10-27: 2682 (flexor digiti minimi of foot) and 2474 (medial head of triceps brachii), covering four bilateral structures; other values remain null. Their original citations and reading dates are retained. The raw comparison still matches known source Latin errors; corrections remain a separate runtime layer. All 1,031 geometry records remain `source-only`. This local replay adds no medical source reading, translation approval, mesh-identity check or geometry/clinical validation.

Use `node scripts/audit-catalog-evidence.mjs --check` to recompute and compare without writing; the default is also read-only. `--apply` explicitly writes a report dated with the actual UTC replay date. The command rejects unknown or combined flags and checks the pinned CSV hash and manifest provenance before comparing.

Asset version 2 retains the source polygon assignments to seven simplified tissue families: bone, muscle, joint, cartilage, tendon, ligament and fat. Functional muscle colors and numbered bone materials are consolidated within their tissue family. Original material names and face counts are retained in manifest metadata. All 380 structures with multiple tissue families preserve their boundaries. These are source material regions, not independently segmented or validated tissue layers.

The asset-version-2 subset excluded the Head collection, viscera, insertion overlays and source label meshes. Asset version 3 adds the bounded musculoskeletal head subset described below; viscera, insertion overlays and source label meshes remain outside it. The upstream notice includes separate credits and license terms for some components. The selection rule is documented in `scripts/z_anatomy_selection.py`; this is a provenance description, not independent anatomical or licensing certification of every upstream mesh.

## Web presentation refinement

Kinesis Lab renders the source meshes with tissue-specific PBR colors/roughness, studio environment lighting, soft shadows, and optional ambient occlusion. A subtle procedural surface grain is cosmetic; it is not a scan, measurement, or anatomical fiber map. Source shape is unchanged. Selected structures receive a subtle blue tint while retaining tissue differences. No additional anatomical accuracy or photorealistic tissue validation is claimed.

## Derived geometric thickness

Ten audited closed meshes (left/right acetabular labrum, femur, hip bone, gluteus maximus and gluteus medius) include custom scalar vertex attributes `_THICKNESS` and `_THICKNESS_VALID`. The method `inward-normal-cone-median-v1` casts five rays around each inward vertex normal, takes the median projected exit distance, and accepts at least three exits. Values use source world coordinates in metres (source scene scale length 1). Open/non-manifold meshes and coverage below 95% are rejected. Invalid vertices carry zero value plus zero validity; they are not filled. Metadata statistics exclude invalid samples. Coverage is 99.94–100% for these ten meshes.

The optional heatmap uses a fixed qualitative 0–100+ mm scale, with invalid/interpolated invalid areas shown gray. This estimates distance across the whole mesh, not cortical bone thickness or individual cartilage/tendon layer thickness. It is neither measured tissue data nor optical/clinical calibration. The optional simulated hip material study uses this estimate for an artistic backlighting approximation, not calibrated optical subsurface scattering. The method is sensitive to mesh shape, normals and concavity. No photographic tissue maps are added. Implementation and synthetic checks are in `scripts/z_anatomy_surfaces.py` and `scripts/check_thickness_bake.py`.

## Scope and limitations

This is an educational musculoskeletal subset, not a complete body atlas or a diagnostic tool. Vietnamese names cover selected common structures; other structures retain their source English names. Regional and muscle-group mappings are navigation aids. The source model and translations have not been clinically validated by Kinesis Lab. Existing PT notes are regional context, not newly authored claims about each mesh.

No Z-Anatomy Blender add-on code is executed or included in the web app. Mesh and metadata licensing is described above; it is separate from the application's source code.

## Runtime dependencies

- Three.js: MIT, notice in [draco/THREE-LICENSE.txt](./draco/THREE-LICENSE.txt).
- Draco decoder: Apache License 2.0, notice in [draco/DRACO-LICENSE.txt](./draco/DRACO-LICENSE.txt).
  Decoder files are copied from the installed Three.js package, not loaded from a CDN.

## Reproduction

Use Blender 4.5.9 with the source revision above. Put `Startup.blend`, `TA2.csv`, and `source.json` containing repository and commit fields in ignored `.data/z-anatomy/`, then run from the project root:

```sh
blender --background --factory-startup --disable-autoexec .data/z-anatomy/Startup.blend --python-exit-code 1 --python scripts/export_z_anatomy.py
```

Copy the upstream license to `SOURCE-LICENSE.txt` and the decoder files from `node_modules/three/examples/jsm/libs/draco/gltf/` to `draco/`, preserving the notices. The source `.blend` is not needed by the browser.

## Simulated hip material study (2026-10-16)

Eight eligible bilateral structures (gluteus medius, femur, hip bone and acetabular labrum) have an optional Original/Simulated material comparison. Both use the same studio lights, background and camera. The study preserves geometry and source tissue assignments.

`textures/muscle-simulated-v1.webp` is an AI-generated, unlit illustrative albedo tile, not a human tissue photograph. It was generated for Kinesis Lab and optimized to 1024×1024 WebP (217,952 bytes). Origin, prompt, hash and processing are recorded in [textures/PROVENANCE.json](./textures/PROVENANCE.json). Included illustrative asset distribution: CC BY-SA 4.0; this is not a claim of exclusive copyright in an AI-generated image. No third-party meat/food asset was incorporated. Triplanar color sampling uses a nominal 30 mm art scale. A periodic four-offset crossfade, explicit texture gradients and mip filtering soften mismatched illustration edges. Apparent fine striations are cosmetic and do not represent validated muscle fiber directions. The illustration supplies color only; it no longer supplies bump or roughness.

Four independent 256×256 packed data maps (`muscle-detail-v1.png`, `tendon-detail-v1.png`, `bone-detail-v1.png`, `cartilage-detail-v1.png`) supply simulated normal and roughness detail. They are generated from deterministic periodic mathematical fields in `scripts/tissue-detail-fields.mjs`, not photographs, tissue scans or measured material channels. Muscle and bone use smooth periodic noise to avoid a regular woven pattern; tendon has subtle illustrative striations and cartilage a restrained smooth profile. `R/G/A` encode normal X/Y/Z and `B` encodes linear roughness. Data maps are uploaded without vertical flipping or color conversion; alpha is a data channel, not opacity. Surface-gradient projection blends the three world-space projections. Mip filtering, footprint attenuation and mean-normal variance reduce distant shimmer. The four maps total 228,976 bytes; origin, parameters and hashes are recorded in [textures/DETAIL-MAPS.json](./textures/DETAIL-MAPS.json). Regenerate with `node scripts/build-tissue-detail-maps.mjs` (requires Sharp). These Kinesis Lab illustrative maps are distributed under CC BY-SA 4.0.

Nominal surface periods (6–12 mm), cosmetic height amplitudes (2–8 µm), roughness and orientation are art settings, not measured tissue properties. The maps load only when the study is requested, as one atomic five-image batch with the existing color illustration. A missing image keeps the original material and offers retry. Close-up camera controls target actual source triangles; they do not subdivide, displace or smooth the source geometry. Existing polygon silhouettes, tissue-region boundaries and geometry limitations remain visible when magnified.

Muscle-only backlighting follows the technique illustrated by the installed Three.js SubsurfaceScatteringShader (MIT), using the existing per-vertex thickness/validity. The 9 mm attenuation length, color, distortion and strength are art settings. Invalid/zero thickness and transparent muscle suppress this contribution. Heatmap output takes priority. This is a real-time translucency approximation; no measured optical coefficients or tissue-specific scattering validation is claimed. Tendon, cartilage and bone retain separate surface profiles without this muscle scattering term.

Gross-shape reference comparison: OpenStax Anatomy and Physiology 2e [11.6](https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs) and [9.6](https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints). Reference links do not certify the source mesh or synthetic texture; no OpenStax image is redistributed by this study.

## Source-region labels and anatomy evidence (2026-10-19)

Bilateral gluteus medius has optional “muscle belly” and “tendon region” labels. Each label is placed at a camera-facing ray hit in the corresponding source material region. It is hidden when occluded, outside the view or lacking enough display space; its text position is not moved onto another tissue to fit the viewport. These are navigation labels, not measured anatomical attachment landmarks.

The accompanying educational fact record links each statement to its source (UW Radiology Muscle Atlas, McGraw Hill Gross Anatomy table 35-1, StatPearls superior gluteal nerve, and anatomical studies PMID 23625344 and 30653048). The source comparison date is recorded separately from independent clinical/anatomical review, which has not occurred. No third-party illustration is included. A geometry-inferred fan field was investigated and withheld after the requirement for verified medical accuracy; no new fiber direction map is shipped. The existing synthetic material remains explicitly cosmetic.


## Joint motion: elbow and knee (2026-12-31)

`motion/elbow-left.{bin,json}` and `motion/knee-left.{bin,json}` move the published Atlas model itself. They hold how 126 and 150 left structures (bones, muscles, ligaments, capsule) of the pinned Z-Anatomy / BodyParts3D source above are carried and reshaped as the joint bends. They are a derivative work under CC BY-SA 4.0 with the attribution chain preserved; each JSON records repository, commit and hash. The right limb is the same data mirrored on screen; a few small right-hand structures of the source differ from the left ones by up to 3.1 mm and keep their own shape. The experimental cable-curl arm study of 2026-10-20 was removed; its records stay in `docs/`.

The poses are built offline by `scripts/motion/` and blended in the browser. Attachment areas are those marked in the source model. Shortening, bulging, sliding and contact come from a soft-tissue simulation made for illustration, lightly evened between neighbouring poses: they are not measurements, fibre directions, EMG, motion capture or a personal range of motion. Only the chosen joint moves.

Two levels are told apart on the page. The eight muscles around the elbow are solved together, pressing on each other and on the bones. The forearm muscles and every muscle at the knee are at the light level: each is held to its bones and kept out of them on its own, and shortens evenly; neighbours do not press on each other and can overlap.

Elbow: the hinge axis is fitted to the source joint surfaces. The model stops before full flexion because the brachialis did not come to rest in the deepest pose.

Knee: the tibia bends about the posterior condyles and turns inwards by about 20° up to 110°, after MRI of six unloaded cadaver knees ([PMID 11132285](https://pubmed.ncbi.nlm.nih.gov/11132285/)); loaded knees turn less or otherwise ([PMID 19890990](https://pubmed.ncbi.nlm.nih.gov/19890990/)). The kneecap is placed so that its tendon keeps its length within 2 %; in living knees no significant change was found from 30° to 110° ([PMID 17070815](https://pubmed.ncbi.nlm.nih.gov/17070815/)), with the source surfaces in contact. How far it tips is an estimate. The motion ends at 70°: between 70° and 80° the simulated vastus medialis slips off the edge of the groove, and past about 80° this model has no place for the kneecap that rests on the femur, clears the tibia and keeps the tendon's length and direction. The resulting lever of the patellar tendon is 2.5 to 6 mm longer than measured in vivo at 0 to 60° ([PMID 33088867](https://pubmed.ncbi.nlm.nih.gov/33088867/)); it was not tuned to them. Abstracts read 2026-12-30. Ligaments, capsule and the iliotibial tract only ride on the bones; the menisci go with the tibia.

Known differences at the elbow: the brachioradialis, and to a lesser degree the long head of the biceps, stay closer to the elbow axis than published moment arms indicate ([PMID 10828324](https://pubmed.ncbi.nlm.nih.gov/10828324/), abstract read 2026-12-24); the triceps tendon and the upper tendon region of the brachialis stretch more than the 3% set for the simulation; when the elbow is bent far, the brachialis tendon still bends sharply in the crease and the lower edge of that muscle is drawn thin where it is attached close to the joint. Figures are in `docs/superpowers/reviews/2026-12-24-elbow-motion.md` and `2026-12-30-joint-motion.md`. `reviewedBy` is null.

Which muscles flex and extend the elbow follows the sourced records in the app; for the anconeus, OpenStax Anatomy and Physiology 2e [§11.5](https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs), read 2026-12-30. For the knee, sartorius and gracilis follow OpenStax [§11.6](https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs), popliteus and plantaris the [UW Muscle Atlas](https://rad.uw.edu/muscle-atlas/popliteus), read 2026-12-30. That a muscle can lengthen while a weight is lowered under control follows [§10.4](https://openstax.org/books/anatomy-and-physiology-2e/pages/10-4-nervous-system-control-of-muscle-tension), read 2026-12-30.

## Geometry inventory and schematic pilots (2026-10-28)

[geometry-quality.json](geometry-quality.json) records the actual full-bundle SHA-256, manifest SHA-256, pinned source/version, and per-structure engineering counts and bounds. It covers 1,031 structures, 1,411 primitives and 2,368,785 triangles; 154 structures have at most ten triangles and 58 have exactly two. Its method records per-structure world-position grid welding at 1e-7 m across material seams, including exclusions for triangles collapsed by the weld. Boundary and nonmanifold edge counts describe that algorithm; an intentional open schematic surface is not automatically defective. Bounds, polygon count and closure do not establish anatomical accuracy or measured tissue dimensions.

The ten exact bilateral ATFL, CFL, acromioclavicular, sternoclavicular and distal radioulnar disc source objects retain their schematic open surfaces. Their knowledge cards caution against reading real tissue volume or thickness from them. This is a bounded annotation, not a classification of every low-polygon structure. No GLB or exporter was replaced.

The [source and candidate comparison](../../../docs/research/2026-10-28-atlas-geometry-candidates.md) records the recovered pinned archive/Blender hashes, actual Blender 5.2.2 modifier evaluation, sources accessed on 2026-10-28 and rejected candidates. Solidify/subdivision restore authored topology without demonstrating an anatomical improvement; no external replacement qualified. Original Z-Anatomy/BodyParts3D provenance and license remain applicable. These are source and engineering comparisons, with no independent professional review (`reviewedBy: null`). Geometry replacement remains unperformed.

## Additive head restoration — asset version 3

Source inspected 2026-11-05. The same pinned `Startup.blend` supplies 158 additional musculoskeletal head objects: 64 in the source bone display group, 80 in the muscle/tendon group and 14 in the joint/ligament group. These are source-object/display-group counts, not independent counts of anatomical bones or histological tissues. They include skull/facial bones, jaws/teeth, head muscles and TMJ-related objects. No AI geometry or invented cut surfaces were added.

`head.glb` is a dedicated 1,270,008-byte regional bundle. `full.glb` includes it additively; the 1,031 preexisting structure records, GLB nodes/meshes/accessors/buffer views/materials, and original binary prefix retain their exact hashes. Other regional bundles are unchanged. [head-addition.json](head-addition.json) records the source pin, exclusions, previous hashes/IDs, additive geometry declarations and resulting hash. `scripts/check-atlas-head.mjs` verifies that preservation independently from the source selection policy.

The current inventory is **1,189 structures, 1,599 primitives and 2,696,367 triangles**. The 2026-10-28 counts above remain the asset-version-2 baseline. The additive head accounts for 188 primitives / 327,582 triangles; original geometry totals are checked separately rather than discarded. The current derivative CSV replay matches 1,181 English/Latin pairs, with the same eight unmatched legacy pairs. Canonical source comparisons remain limited to the four previously recorded structures; head entries have no invented canonical verification. Catalog geometry status remains `source-only` throughout.

Six auditory ossicles (`Malleus`, `Incus`, `Stapes`, bilateral) are excluded: they belong to the upstream `Bonus collection`, while the upstream credits separately identify an inner-ear model under CC-BY-NC-SA. Per-object origin has not been established, so the general CC-BY-SA notice is not treated as overriding a component's separate terms. Brain, cranial nerves, vasculature, organs and skin are not added by this musculoskeletal restoration. This release does not claim a complete model of every head organ.

Supported Vietnamese labels are a separate 22-name / 37-object comparison, with actual reading dates and source limits in [the head terminology report](HEAD-TERMINOLOGY.md). Other names retain source-English fallbacks. The exact two raw `Bucinator` objects receive a guarded runtime spelling correction to `Buccinator`; raw metadata remains preserved. Neither labels nor source-object restoration validate geometry, fiber directions, tissue measurements or personal clinical use. `reviewedBy` remains null.

## Joint motion: ankle and wrist (2026-12-31)

`motion/ankle-left.{bin,json}` and `motion/wrist-left.{bin,json}` hold how 107 and 102 left structures of the pinned Z-Anatomy / BodyParts3D source move; the right limb is the mirror image. Adaptation, CC BY-SA 4.0. `reviewedBy: null`.

They are at the light level, made by `scripts/motion/ankle_wrist.py` and `tendon_slide.py`: every tendon slides along its own path in the model, the flesh takes up the change in length and keeps its volume. Origins and insertions are those marked in the source model, or where flesh lies on bone in the model. Bulging and gliding are estimates made for illustration, not measured tissue behaviour, and muscles do not press on each other.

Ankle: one fixed hinge ([PMC2912255](https://pmc.ncbi.nlm.nih.gov/articles/PMC2912255/)) through the tips of both malleoli ([PMID 2915016](https://pubmed.ncbi.nlm.nih.gov/2915016/)), from 15° dorsiflexion to 40° plantarflexion. The foot moves in one piece; in life the arch contributes ([PMID 2731829](https://pubmed.ncbi.nlm.nih.gov/2731829/)). The Achilles tendon runs 38 mm from the axis, against 47.9 ± 4.5 mm measured ([PMID 29410839](https://pubmed.ncbi.nlm.nih.gov/29410839/)).

Wrist: an axis through the head of the capitate ([PMID 10627326](https://pubmed.ncbi.nlm.nih.gov/10627326/)), 60° each way. Scaphoid and lunate take the measured share of the turn ([PMID 11040301](https://pubmed.ncbi.nlm.nih.gov/11040301/)); the triquetrum goes with the lunate ([PMID 16510829](https://pubmed.ncbi.nlm.nih.gov/16510829/)). The pisiform ([PMID 11561244](https://pubmed.ncbi.nlm.nih.gov/11561244/)) and small shifts that keep the wrist bones apart are estimates.

Fingers and toes do not move on their own. The roles of the muscles come from the sources named in the panel.
