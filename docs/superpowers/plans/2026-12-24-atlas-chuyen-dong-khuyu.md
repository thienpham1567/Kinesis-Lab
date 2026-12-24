# Atlas: xem cơ làm việc ở khớp khuỷu — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người học kéo khuỷu gập, duỗi trên mô hình 3D của app và thấy từng cơ ngắn lại, phình ra, dài ra gần giống thật.

**Architecture:** Blender chạy ngoài web lấy cơ, xương và mảng bám từ mô hình gốc, mô phỏng mỗi cơ như khối mềm ở 14 góc, rồi ghi ra một file nhỏ. Web tải file đó khi người dùng bấm nút và trộn mượt giữa các góc. Task 4 là điểm dừng bắt buộc: người dùng xem phim rồi mới làm giao diện.

**Tech Stack:** Blender 4.5.9 (Python và NumPy đi kèm, không cài thêm gì), three.js 0.186 đang có, Next.js 16, React 19, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-24-atlas-chuyen-dong-khuyu-design.md`

## Global Constraints

- Khi phải chọn giữa làm nhanh và giống thật thì chọn giống thật.
- Không sửa file gốc trong `.data/z-anatomy/` và không sửa các GLB, `manifest.json` hiện có của Atlas.
- Blender luôn chạy với `--background --factory-startup --disable-autoexec`.
- Không hiện số độ, lực hay phần trăm kích hoạt. Không gọi đường kéo của mô phỏng là hướng sợi cơ.
- `reviewedBy: null`; không gắn nhãn "chờ chuyên gia duyệt". Theo `docs/medical-evidence-policy.md`.
- File chuyển động là bản phái sinh CC BY-SA 4.0, ghi Z-Anatomy / BodyParts3D.
- Không thêm thư viện. Không dùng hình, video, câu chữ của AnatoBase.
- Trước khi viết mã Next.js, đọc hướng dẫn liên quan trong `node_modules/next/dist/docs/`.
- Làm trên nhánh `atlas-motion`, commit cục bộ sau mỗi task; chỉ push khi người dùng yêu cầu. Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Test và thử trên trình duyệt dùng `http://thu.localhost:3000`, không trả lời câu hỏi ở `localhost:3000` (ở đó có mã thật của chủ trang).

## Review Focus

- Kéo thanh trượt khi đang tự chạy: dừng chạy, theo tay người dùng, không giật lại (Task 7).
- Mất mạng hoặc file hỏng giữa chừng: báo lỗi, "Thử lại" tải được, "Về Atlas" luôn dùng được (Task 7).
- Chọn cơ bên phải: cánh tay lật gương, mặt cơ không bị lộn trong ra ngoài (Task 5, 6).
- Câu "Đoán trước, xem sau" còn mở, hoặc mở câu ôn mới khi đang xem chuyển động: không lộ đáp án, phần chuyển động đóng lại (Task 7).
- Chuyển tab hoặc đóng khi đang chạy: không còn khung hình nào chạy ngầm, WebGL được trả lại (Task 6).

Dung lượng ước tính: khoảng 14.500 đỉnh cơ × 14 góc × 6 byte ≈ 1,2 MB, cộng xương và chỉ số, còn dưới mức 3 MB. Tám cơ và xương dùng lưới gốc, không giảm chi tiết.

## Cấu trúc file

| File | Việc |
|---|---|
| `scripts/motion/elbow_source.py` | Lấy lưới, loại mô, mảng bám; tìm trục khuỷu |
| `scripts/motion/soft_muscle.py` | Khối mềm: lưới tứ diện, co theo đường kéo, thể tích, va chạm |
| `scripts/motion/build_elbow.py` | Chạy 14 góc, ghi file và báo cáo số đo, dựng phim |
| `scripts/motion/check_soft_muscle.py` | Test khối mềm trên hình đơn giản |
| `public/anatomy/3d/motion/elbow-left.{json,bin}` | Kết quả cho web |
| `src/components/atlas3d/motion/elbow-motion.ts` | Đọc file, tính tư thế, chiều co giãn; không dính three.js hay React |
| `src/components/atlas3d/motion/motion-stage.ts` | Cảnh three.js |
| `src/components/atlas3d/motion/ElbowMotion.tsx` | Giao diện |
| `scripts/check-elbow-motion.mjs` | Test file kết quả và phần web |

---

### Task 1: Lấy dữ liệu gốc và trục khuỷu

**Files:** Create `scripts/motion/elbow_source.py`

**Interfaces — Produces:** `.data/motion/elbow-source.npz` và hàm
- `load_source(path) -> dict`: `parts: list[Part]`, `axis_point: (3,)`, `axis_dir: (3,)` (góc dương là gập).
- `Part`: `id` (`za-…` như trong manifest), `english`, `layer`, `v (n,3)`, `faces list[tuple]`, `kind (faces,)` (`muscle|tendon|bone|…` theo `classify_surface`), `origin (m,)`, `insertion (k,)` là chỉ số đỉnh bám (rỗng với xương), `moves: bool` (xương thuộc cẳng tay, bàn tay).
- `rotate(points, axis_point, axis_dir, degrees) -> points`.

Bản thử `.data/z-anatomy/elbow-spike.py` đã có cách tìm trục (Nelder–Mead, giữ khe khớp đều) và phép xoay; chuyển sang, đừng viết lại từ đầu.

- [ ] **Step 1: Viết phần tự kiểm tra `python … elbow_source.py --check`** với các khẳng định:

```python
muscles = {p.english for p in parts if p.layer == "muscle"}
assert {"Long head of biceps brachii", "Short head of biceps brachii", "Brachialis muscle", "Brachioradialis muscle",
        "Long head of triceps brachii", "Lateral head of triceps brachii", "Medial head of triceps brachii"} <= muscles
for p in muscle_parts:
    assert len(p.origin) and len(p.insertion)
    assert np.median(gap_to_bone(p, p.origin)) <= 0.003 and np.median(gap_to_bone(p, p.insertion)) <= 0.003  # mét
assert forearm_goes_forward(axis_dir)
for degrees in range(-10, 121, 10):
    assert deepest_bone_overlap(degrees) <= 0.001
```

- [ ] **Step 2: Chạy, thấy lỗi vì chưa có dữ liệu.** `hdiutil attach -readonly -nobrowse .data/z-anatomy/blender.dmg`, rồi `/Volumes/Blender/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec .data/z-anatomy/Startup.blend --python-exit-code 1 --python scripts/motion/elbow_source.py -- --check`
- [ ] **Step 3: Viết phần lấy dữ liệu.** Lưới bên trái bị lật gương: đảo thứ tự mặt để pháp tuyến hướng ra ngoài. `Short head of biceps brachii.ol` thực ra nằm bên phải: lấy đối xứng qua x. Đầu ngoài cơ tam đầu cách `Triceps brachii muscle.el` khoảng 10 mm: nối vào gân chung bằng các đỉnh gần nhất của đầu dài và đầu trong. Cơ khuỷu nhỏ (`Anconeus muscle`) được lấy cùng cách.
- [ ] **Step 4: Chạy lại, mọi khẳng định đạt.** Nếu góc −10° hoặc 120° vượt 1 mm thì thu tầm gập lại tới góc đạt, ghi lại lý do; không nới mức.
- [ ] **Step 5: Commit** `Motion: source meshes, attachments and elbow axis`

### Task 2: Khối mềm giữ thể tích

**Files:** Create `scripts/motion/soft_muscle.py`, `scripts/motion/check_soft_muscle.py`

**Interfaces — Produces:**
- `SoftBody(v, faces, tendon_mask, origin, insertion, cell=0.003)`; thuộc tính `x`, `surface() -> (n,3)`, `volume() -> float`.
- `solve(bodies: list[SoftBody], targets: list[(origin_xyz, insertion_xyz)], colliders: list[BVHTree], *, max_iterations=4000) -> Report` với `Report.converged: bool`, `Report.iterations: int`.

Cách tính, đã chốt: lưới ô vuông 3 mm phủ kín cơ, mỗi ô 5 tứ diện, đỉnh mặt cơ gắn theo toạ độ trọng tâm; giải bằng XPBD với bốn ràng buộc: giữ dáng (corotational), giữ thể tích từng tứ diện, giữ chiều dài gân, và co phần bụng cơ dọc đường kéo. Đường kéo là gradient của trường điều hoà từ nguyên ủy (0) tới bám tận (1). Va chạm với xương và với cơ khác dùng `mathutils.bvhtree`, cho phép phần đã lấn sẵn ở mô hình gốc. Khởi đầu mỗi góc từ lời giải của góc trước.

- [ ] **Step 1: Viết test** trên một khối trụ thuôn (dài 200 mm, bụng dày 40 mm, hai đầu gân mỗi đầu 40 mm):

```python
def test_rest_pose_stays_put():        assert max_move(body) < 1e-4
def test_shorter_muscle_bulges():      # hai đầu lại gần 30 mm
    assert abs(volume / rest_volume - 1) < 0.03
    assert mid_thickness > 1.05 * rest_mid_thickness
    assert mid_thickness_gain > 2 * near_tendon_thickness_gain
def test_longer_muscle_thins():        assert mid_thickness < rest_mid_thickness   # hai đầu ra xa 20 mm
def test_tendon_keeps_length():        assert abs(tendon_length / rest_tendon_length - 1) < 0.03
def test_muscle_goes_around_bone():    assert deepest_overlap(body, sphere) < 0.001
def test_two_muscles_do_not_overlap(): assert deepest_overlap(a, b) < 0.001
def test_reports_when_it_cannot_settle(): assert not solve(bodies, targets, [], max_iterations=2).converged
```

- [ ] **Step 2: Chạy, thấy lỗi.** Cùng lệnh Blender, không mở file `.blend`: `--python scripts/motion/check_soft_muscle.py`
- [ ] **Step 3: Viết `SoftBody` và `solve`** bằng NumPy theo cách tính ở trên.
- [ ] **Step 4: Chạy lại, 7 test đạt.**
- [ ] **Step 5: Commit** `Motion: soft muscle solver that keeps volume`

### Task 3: Dựng 14 góc và kiểm tra số đo

**Files:** Create `scripts/motion/build_elbow.py`, `scripts/check-elbow-motion.mjs`, `public/anatomy/3d/motion/elbow-left.json`, `elbow-left.bin`; Modify `package.json` (`"check:elbow-motion": "node --test scripts/check-elbow-motion.mjs"`)

**Interfaces**
- Consumes: Task 1, Task 2.
- Produces: `elbow-left.json`:

```ts
{ version: 1, angles: number[],            // -10, 0, … 120
  axis: { point: Vec3, dir: Vec3 }, quantum: number,   // mét trên mỗi đơn vị Int16
  parts: { id: string; english: string; layer: "bone" | "muscle"; moves: boolean;
           role: "flexor" | "extensor" | null;
           vertices: number; groups: { kind: TissueKind; start: number; count: number }[];
           offsets: { rest: number; weight?: number; index: number; deltas?: number } }[],
  report: Report, license: "CC-BY-SA-4.0", source: { repository: string; commit: string },
  reviewedBy: null, sha256: string }
```

  `elbow-left.bin`, little-endian, trục y hướng lên như glTF: `rest` Int16×3, `weight` Uint8 (0 theo cánh tay, 255 theo cẳng tay), `index` Uint16 hoặc Uint32 khi trên 65.535 đỉnh, `deltas` Int16×3 cho từng góc. Vị trí = trộn `rest` và `rest` đã xoay theo `weight`, cộng `delta`. Mỗi đoạn bắt đầu ở bội số của 4.

- [ ] **Step 1: Viết test đọc thẳng file, tự tính lại hình học** (không tin `report`):

```js
test("bản tải nhỏ và đúng mã băm", () => { assert.ok(bin.length + json.length <= 3 * 1024 * 1024); assert.equal(sha256(bin), info.sha256); });
test("cơ giữ thể tích ở mọi góc", …   Math.abs(volume / rest - 1) <= 0.03
test("hai đầu cơ không rời nơi bám", …  lệch <= 0.001
test("cơ gập ngắn dần, cơ duỗi dài dần", …  mọi bước cùng một chiều
test("giữa bụng cơ dày lên khi ngắn lại, mỏng đi khi dài ra", … từng bước cùng chiều với độ dài
test("cơ nhị đầu co ở giữa nhiều hơn gần gân dưới", …  mid > 1.5 * distal
test("không điểm nào giật giữa hai góc", …  độ lệch bậc hai của mọi đỉnh <= 0.004
test("gân giữ chiều dài", …  Math.abs(length / rest - 1) <= 0.03
```

- [ ] **Step 2: Chạy `npm run check:elbow-motion`, thấy lỗi vì chưa có file.**
- [ ] **Step 3: Viết `build_elbow.py`.** Đi từ 0° lên 120° rồi từ 0° xuống −10°. Góc nào `converged` sai thì dừng với mã lỗi, không ghi file. Ngoài các mức trên, script tự kiểm tra trong Blender: cơ–xương ≤ 1 mm, cơ–cơ không sâu thêm quá 1 mm so với mô hình gốc.
- [ ] **Step 4: Ghi `report` so với số đo.** Cánh tay đòn lấy từ −ΔL/Δθ: đầu dài cơ nhị đầu 4,7 cm, đầu dài cơ tam đầu 2,3 cm, cơ cánh tay quay cao nhất 7,7 cm (Murray 2000); co theo vùng của cơ nhị đầu 26–28% ở giữa, 4–7% gần gân dưới, 21% mặt trước (Pappas 2002). Thử đọc toàn văn hai bài trước; ghi `accessScope` đúng phần đã đọc. Lệch trên 20% thì ghi nguyên nhân, không chỉnh hình cho khớp số.
- [ ] **Step 5: Chạy build rồi `npm run check:elbow-motion`, mọi test đạt.**
- [ ] **Step 6: Commit** `Motion: elbow poses checked against published measurements`

### Task 4: Phim và điểm dừng cho người dùng

**Files:** Modify `scripts/motion/build_elbow.py` (cờ `--film`); Create `docs/superpowers/reviews/2026-12-24-elbow-motion.md`

- [ ] **Step 1: Dựng phim** từ chính `elbow-left.bin`: ba góc nhìn trước, ngoài, sau, một chu kỳ 8 giây, 30 hình/giây, ghép bằng `/opt/homebrew/bin/ffmpeg` đang có trên máy, chỉ dùng khi dựng; kèm một tấm ảnh 14 góc.
- [ ] **Step 2: Tự soát từng góc**: nếp nhăn ở khuỷu, cơ xuyên cơ, gân bẻ gãy, phình đều như bóng. Mở một video gập khuỷu người thật có nguồn rõ ràng và so nhịp, hình cánh tay. Có lỗi thì quay lại Task 2 hoặc 3.
- [ ] **Step 3: Ghi báo cáo** gồm mức đạt, bảng so số đo, phần nguồn đã đọc, điều chưa giống thật.
- [ ] **Step 4: Commit, gửi phim và bảng cho người dùng, rồi DỪNG.** Chỉ sang Task 5 khi người dùng nói đã đủ giống thật.

### Task 5: Tính tư thế trên web

**Files:** Create `src/components/atlas3d/motion/elbow-motion.ts`; Modify `scripts/check-elbow-motion.mjs`

**Interfaces — Produces:**
- `decodeMotion(info: unknown, bin: ArrayBuffer): Motion`, ném lỗi khi sai phiên bản hoặc thiếu byte.
- `poseVertices(motion: Motion, part: MotionPart, t: number, mirror: boolean, out: Float32Array): void`, `t` từ 0 (duỗi) tới 1 (gập), nội suy Catmull–Rom, kẹp ở hai đầu.
- `motionMuscle(structureId: string): { role: "flexor" | "extensor"; side: "left" | "right"; name: string } | null` cho bốn cơ, cả hai bên; danh sách id lấy từ `structure-anatomy-evidence.ts`.
- `changeOf(role, direction: "flex" | "extend"): "shorter" | "longer"`.
- `cycle(seconds: number, speed: 1 | 0.5): number`, chu kỳ 4 giây ở tốc độ 1, đi và dừng êm.

- [ ] **Step 1: Viết test**

```js
assert.deepEqual(pose(t of angles[i]), storedPose(i));               // sai số <= 0.0001 m
assert.ok(largestJump(0, 1, 200) <= 0.006);                          // kéo mịn, không giật
assert.deepEqual(pose(-1), pose(0)); assert.deepEqual(pose(NaN), pose(0));
assert.equal(changeOf("flexor", "flex"), "shorter"); assert.equal(changeOf("extensor", "extend"), "shorter");
assert.equal(cycle(0, 1), 0); assert.equal(cycle(2, 1), 1); assert.equal(cycle(4, 1), 0); assert.equal(cycle(4, 0.5), 1);
assert.ok(cycle(0.1, 1) < 0.02);                                     // bắt đầu êm
assert.throws(() => decodeMotion(info, bin.slice(0, 100)));
assert.equal(motionMuscle(rightBiceps).side, "right"); assert.equal(motionMuscle(femur), null);
assert.ok(signedVolume(mirroredPose) > 0);                           // lật gương không lộn mặt
```

- [ ] **Step 2: Chạy, thấy lỗi. Step 3: Viết module. Step 4: Chạy lại, đạt. Step 5: Commit** `Atlas motion: read poses and blend between them`

### Task 6: Cảnh 3D

**Files:** Create `src/components/atlas3d/motion/motion-stage.ts`; Modify `scripts/check-elbow-motion.mjs`

**Interfaces**
- Consumes: Task 5; `StudioRenderer`, `createTissueMaterial`, `scrollFriendlyCanvas`, `resolveRenderQuality`. Không dùng `prepareSourceAcceleration`: lưới đổi hình liên tục nên khi chạm thì dò tia trực tiếp trên tư thế đang hiện.
- Produces: `class MotionStage { constructor(host: HTMLElement, options: { mirror: boolean; presentation: AtlasPresentation; onPick(id: string): void }); show(motion: Motion): void; seek(t: number): void; paint(selectedId: string, direction: "flex" | "extend"): void; setPresentation(p: AtlasPresentation): void; dispose(): void }`

Màu: ngắn lại `0xd9772e`, dài ra `0x3f7fbf`, gân và xương giữ màu Atlas; cơ đang chọn có viền sẵn của `StudioRenderer`. Khung hình ôm khuỷu và cánh tay ở mọi góc, nhìn từ trước-ngoài. Chỉ vẽ khi có thay đổi.

- [ ] **Step 1: Viết test với renderer giả:** `dispose()` gỡ hết listener, huỷ khung hình đang chờ, giải phóng mọi geometry và material; `seek` sau `dispose` không làm gì; tab bị ẩn thì không xin khung hình mới, hiện lại thì chạy tiếp từ chỗ cũ; `paint` đổi màu đúng nhóm khi đổi chiều.
- [ ] **Step 2: Chạy, thấy lỗi. Step 3: Viết lớp. Step 4: Chạy lại, đạt. Step 5: Commit** `Atlas motion: scene for the moving arm`

### Task 7: Giao diện trong Atlas

**Files:** Create `src/components/atlas3d/motion/ElbowMotion.tsx`; Modify `src/components/atlas3d/Atlas3DExplorer.tsx` (tab "Đã chọn" và khung 3D), `scripts/lib/atlas-explorer-harness.mjs`, `scripts/check-elbow-motion.mjs`

**Interfaces — Produces:** `ElbowMotion({ structureId, onSelect(id), onClose() })`, nạp bằng `next/dynamic` với `ssr: false`.

Chữ trên màn hình: `Xem chuyển động`, `Về Atlas`, `Khi gập khuỷu, cơ này ngắn lại hay dài ra?`, `Ngắn lại`, `Dài ra`, `Xem luôn`, `Duỗi`, `Gập`, `Chạy`, `Dừng`, `Minh hoạ · Nguồn và giới hạn`, `Không tải được chuyển động.`, `Thử lại`. Phần giới hạn: "Nơi bám theo mô hình Z-Anatomy. Chuyển động và độ phình là mô phỏng để minh hoạ, không phải số đo. Vai đứng yên nên không thể hiện thay đổi do khớp vai."

- [ ] **Step 1: Viết test qua harness**

```js
// chưa chọn cơ có chuyển động, hoặc câu hỏi còn mở: không có nút
assert.ok(!texts(panel(open(femur))).includes("Xem chuyển động"));
assert.ok(!texts(panel(questionOpen)).includes("Xem chuyển động"));
// trả lời hoặc bỏ qua xong: có nút; bấm thì mở, Atlas chỉ bị ẩn, không bị gỡ
assert.ok(has(tree, "ElbowMotion")); assert.ok(has(tree, "Atlas3DCanvas"));
// chọn cấu trúc khác ngoài bốn cơ, đổi vùng, hoặc mở câu ôn: đóng lại
// đoán đúng/sai không ghi gì vào "atlas-recall"
assert.equal(storage["atlas-recall"], before);
```

  và cho riêng `ElbowMotion`: kéo khi đang chạy thì dừng; lỗi tải hiện "Thử lại" và bấm lại thì tải lần nữa; `prefers-reduced-motion` không tự chạy.

- [ ] **Step 2: Chạy, thấy lỗi.**
- [ ] **Step 3: Viết giao diện.** Thanh trượt là `<input type="range">` với `aria-valuetext` dạng "Gập một nửa, cơ nhị đầu cánh tay ngắn lại". Tải có `withLoadDeadline` 30 giây. Khung Atlas ẩn bằng `hidden`, giữ nguyên góc nhìn.
- [ ] **Step 4: Câu về hạ tạ.** Đọc trực tiếp OpenStax Anatomy and Physiology 2e §10.4 về co cơ khi cơ dài ra. Có hỗ trợ thì thêm "Ngắn lại không đồng nghĩa với đang gắng sức: khi hạ tạ, cơ nhị đầu dài ra mà vẫn làm việc." kèm nguồn, ngày đọc; không có thì bỏ câu này.
- [ ] **Step 5: Chạy lại, đạt. Step 6: Commit** `Atlas: watch the elbow muscles work`

### Task 8: Dọn dẹp, giấy phép và kiểm tra cuối

**Files:** Delete `public/anatomy/3d/motion/cable-curl-left.{glb,json}`, `scripts/audit_curl_rig.py`, `scripts/export_curl_pilot.py`, `scripts/check-curl-asset.mjs`; Modify `public/anatomy/3d/ATTRIBUTION.md`, `docs/medical-evidence-policy.md`

- [ ] **Step 1: Tìm mọi chỗ dùng file cũ** bằng `git grep -n "cable-curl-left\|curl_pilot\|curl_rig\|check-curl-asset"`; chỉ xoá khi không còn mã chạy nào dùng. Tài liệu lịch sử trong `docs/` giữ nguyên.
- [ ] **Step 2: Ghi vào ATTRIBUTION và policy:** nguồn, commit, cách dựng, mảng bám là phân loại của mô hình gốc, mô phỏng không phải số đo, `reviewedBy: null`.
- [ ] **Step 3: Chạy song song** mọi `check:*` liên quan Atlas, `npx tsc --noEmit`, `npx eslint src scripts`, `npm run design:check` (chỉ còn cảnh báo cũ ở `globals.css` dòng 1131), rồi `npm run build`.
- [ ] **Step 4: Thử trên trình duyệt** ở `http://thu.localhost:3000/atlas`: bốn cơ, bên trái và phải; chuột, bàn phím, 375 px; sáng và tối; giảm chuyển động; chặn mạng rồi "Thử lại"; "Về Atlas" đúng góc cũ; tab mạng không tải `elbow-left.*` trước khi bấm nút. Đo thời gian mỗi khung hình khi đang chạy, mục tiêu trung vị dưới 16 ms ở 375 px; ghi rõ máy đo và nói chưa thử điện thoại thật nếu chưa thử.
- [ ] **Step 5: Commit** `Atlas motion: attribution, limits and cleanup`, rồi báo người dùng để quyết định push.
