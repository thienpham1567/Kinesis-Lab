# Atlas 3D: đoán trước, xem sau — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. (Hai skill này chưa cài trên máy; làm tuần tự từng task trong phiên cũng được.)

**Goal:** Chạm vào một cơ trong Atlas 3D thì được hỏi một câu trước khi thấy đáp án, và cơ đó quay lại đúng hạn trên mọi máy của người dùng.

**Architecture:** Logic thuần (lịch, câu hỏi, chấm, khung nhìn) nằm trong hai file không phụ thuộc React. Một hook giữ phiên hỏi và đồng bộ. `Atlas3DExplorer` chỉ nối dây: mọi lần chọn đi qua hook trước, và khung nhìn lúc hỏi là props **tính ra** từ câu hỏi, nên không phải lưu rồi khôi phục các lớp đang ẩn/hiện. Kiến thức mới là bản ghi thêm vào `STRUCTURE_ANATOMY_EVIDENCE`, nên thẻ "Giải phẫu theo tài liệu" và trợ lý học dùng được luôn.

**Tech Stack:** Next.js 16.5.1 (App Router), React 19, TypeScript, Tailwind 4, Supabase Storage, `node --test`. Không thêm thư viện.

**Spec:** `docs/superpowers/specs/2026-12-23-atlas-doan-truoc-xem-sau-design.md`

## Global Constraints

- Đọc hướng dẫn trong `node_modules/next/dist/docs/` trước khi viết route.
- Theo `docs/medical-evidence-policy.md`: nguồn cho từng ý, ngày và phạm vi **thật sự đã đọc**, `reviewedBy: null`, không tuyên bố kiểm chứng lâm sàng, diễn đạt lại chứ không chép nguyên văn nguồn.
- Chỉ chấm đến mức "đúng xương nào".
- Khoảng ôn: 1, 3, 7, 14, 30 ngày; sai thì ngày mai và bắt đầu lại.
- Tối đa ba cơ trong "Ôn lại hôm nay". Không điểm số, chuỗi ngày, tab mới.
- Giữ giao diện hiện có, sáng/tối, vùng chạm tối thiểu 44px.
- Không in, ghi hay gửi `VIETSUB_CODE` ra ngoài; test chỉ dùng mã giả.
- Commit cục bộ theo từng task, chỉ những file của task đó. **Không push** cho tới khi người dùng bảo. Mọi commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. **Xương đáp án không có trong vùng đang mở** (cơ lưng rộng chỉ thuộc vùng "trunk", xương cánh tay chỉ thuộc "upper"): không được hỏi câu không thể trả lời. → Task 2.
2. **Chạm đúp:** lần chạm thứ hai không được đóng kết quả vừa hiện. → Task 4.
3. **Máy cũ gửi muộn, kho trả bản cũ, hoặc đồng hồ máy chạy nhanh:** không mất câu trả lời mới hơn. → Task 1 và 3.
4. **Bộ nhớ trình duyệt bị chặn hoặc hỏng:** Atlas vẫn mở và tra cứu bình thường. → Task 4.
5. **Gõ tìm kiếm, đổi vùng, đổi bước học khi đang hỏi:** câu hỏi đóng, không ghi kết quả, mô hình không kẹt ở khung "chỉ xương". → Task 5.

## Các file

| File | Việc |
|---|---|
| Tạo `src/lib/learning/recall.ts` | Kết quả từng cơ: ghi, đến hạn, gộp, kiểm tra dữ liệu |
| Tạo `src/lib/clinical/atlas-recall.ts` | Danh sách cơ, chọn câu, chấm, khung nhìn, nội dung khi dạy |
| Tạo `src/lib/owner-code.ts` | Kiểm tra mã riêng, tách từ route Vietsub |
| Tạo `src/lib/owner-code-client.ts` | Khóa lưu mã và header, dùng chung với trang Vietsub |
| Tạo `src/app/api/atlas-recall/route.ts` | Nhận, gộp, lưu, trả lịch ôn |
| Tạo `src/components/atlas3d/useAtlasRecall.ts` | Phiên hỏi, lưu trên máy, đồng bộ |
| Tạo `src/components/atlas3d/AtlasRecall.tsx` | Dòng câu hỏi, dòng ôn lại, phần kết quả |
| Sửa `Atlas3DExplorer.tsx`, `atlas-stage.ts`, `types.ts`, `AnatomyEvidenceCard.tsx` (cùng thư mục) | Nối dây, tắt tên khi hỏi, dùng chung phần hiện nguồn |
| Sửa `src/lib/clinical/structure-anatomy-evidence.ts` | 23 bản ghi mới |
| Tạo `scripts/check-atlas-recall.mjs`, `scripts/lib/atlas-explorer-harness.mjs` | Test |

---

### Task 1: Lịch ôn và gộp hai máy

**Files:** Create `src/lib/learning/recall.ts`; Test `scripts/check-atlas-recall.mjs`; Modify `package.json` (`"check:atlas-recall": "node --test scripts/check-atlas-recall.mjs"`)

**Interfaces:**
- Consumes: `nextReviewAt(nowIso, streak, correct)` từ `./schedule`.
- Produces:

```ts
export const RECALL_KINDS = ["insertion", "action", "find"] as const;
export type RecallKind = (typeof RECALL_KINDS)[number];
/** streak: số lần đúng liên tiếp sau câu trả lời; next: loại câu sẽ thử trước ở lần sau. */
export type RecallEntry = { streak: number; at: string; next: RecallKind };
export type RecallProgress = Readonly<Record<string, RecallEntry>>;
export function recordAnswer(all: RecallProgress, id: string, kind: RecallKind, correct: boolean, now: Date): RecallProgress;
export function dueDate(entry: RecallEntry): Date; // 0 giờ của ngày đến hạn, giờ máy
export function isDue(entry: RecallEntry, now: Date): boolean;
export function dueIds(all: RecallProgress, now: Date): string[]; // quá hạn lâu nhất trước
export function mergeProgress(a: RecallProgress, b: RecallProgress): RecallProgress; // `at` mới hơn thắng
export function parseProgress(value: unknown): RecallProgress | null; // null nếu có bất kỳ mục nào sai
```

`parseProgress`: tối đa 100 mục; khóa khớp `/^[a-z-]{1,40}$/`; `streak` nguyên 0–1000; `at` đúng dạng `toISOString()`; `next` thuộc `RECALL_KINDS`; chỉ giữ ba trường này.

- [ ] **Step 1: Viết test (chưa qua)** dùng `createAppLoader`, `plain = v => JSON.parse(JSON.stringify(v))`:

```js
const day = (d, h = 9) => new Date(2026, 0, d, h);
test("đúng thì giãn 1, 3, 7, 14, 30, 30 ngày; sai thì về ngày mai", () => {
  let all = {}, now = day(1), gaps = [];
  for (let i = 0; i < 6; i++) {
    all = recordAnswer(all, "soleus", "action", true, now);
    const due = dueDate(all.soleus);
    gaps.push(Math.round((due - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5));
    now = new Date(due.getTime() + 9 * 36e5);
  }
  assert.deepEqual(gaps, [1, 3, 7, 14, 30, 30]);
  all = recordAnswer(all, "soleus", "action", false, day(1));
  assert.equal(all.soleus.streak, 0);
  assert.equal(+dueDate(all.soleus), +day(2, 0));
});
test("trả lời 22 giờ tối thì 7 giờ sáng hôm sau đã đến hạn, cùng ngày thì chưa", () => {
  const all = recordAnswer({}, "soleus", "insertion", true, day(1, 22));
  assert.equal(isDue(all.soleus, day(1, 23)), false);
  assert.equal(isDue(all.soleus, day(2, 7)), true);
  assert.equal(all.soleus.next, "action");
});
test("gộp giữ lần trả lời mới hơn, theo cả hai chiều", () => {
  const old = recordAnswer({}, "soleus", "action", true, day(1));
  const both = recordAnswer(recordAnswer(old, "soleus", "find", false, day(2)), "deltoid", "action", true, day(1));
  assert.deepEqual(plain(mergeProgress(old, both)), plain(both));
  assert.deepEqual(plain(mergeProgress(both, old)), plain(both));
});
test("dữ liệu hỏng bị từ chối", () => {
  const ok = { streak: 1, at: day(1).toISOString(), next: "find" };
  assert.deepEqual(plain(parseProgress({ soleus: { ...ok, extra: 1 } })), { soleus: ok });
  for (const bad of [null, [], "x", { "A b": ok }, { soleus: { ...ok, streak: -1 } }, { soleus: { ...ok, at: "hôm qua" } }, { soleus: { ...ok, next: "nerve" } },
    Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`k${"abcdefghij"[i % 10]}${"abcdefghijk"[Math.floor(i / 10)]}`, ok]))])
    assert.equal(parseProgress(bad), null);
});
```

  Thêm một assertion: `dueIds` trả hai cơ theo thứ tự hạn cũ trước, và bỏ cơ chưa đến hạn.
- [ ] **Step 2:** `npm run check:atlas-recall` → FAIL (chưa có file).
- [ ] **Step 3:** Viết `recall.ts`. `dueDate` = `nextReviewAt(entry.at, entry.streak - 1, entry.streak > 0)` làm tròn về 0 giờ theo giờ máy.
- [ ] **Step 4:** Chạy lại → PASS.
- [ ] **Step 5:** Commit `Atlas recall: review schedule and merge`.

---

### Task 2: Câu hỏi, chấm và khung nhìn (tám cơ đủ nguồn)

**Files:** Create `src/lib/clinical/atlas-recall.ts`; Test `scripts/check-atlas-recall.mjs`

**Interfaces:**
- Consumes: Task 1; `STRUCTURE_ANATOMY_FAMILIES`; `trainingGroupForStructure`; `MUSCLE_GROUP_ATLAS`; `VIDEO_LIBRARY`; `ATLAS_AREAS`, `AtlasArea`, `AtlasLayer`, `AtlasStructure`.
- Produces:

```ts
export type RecallItem = {
  id: string;                       // trùng id bản ghi trong STRUCTURE_ANATOMY_FAMILIES
  bones: readonly string[];         // tên `english` của xương được chấp nhận; rỗng = không có câu 1
  findable: boolean;                // chạm được từ ngoài
  subdivisionIds: readonly string[];// mục nhỏ trong MUSCLE_GROUP_ATLAS để lấy ptCue
  videoId: string | null;
};
export type RecallMuscle = RecallItem & { name: string; structureIds: readonly string[]; claims: readonly StructureAnatomyClaim[] };
export type RecallMode = "open" | "review";
export type RecallPhase = "ask" | "answer" | "result";
export type RecallQuestion = { item: RecallMuscle; kind: RecallKind; mode: RecallMode; phase: RecallPhase; correct: boolean | null; pickedId: string | null };
export const RECALL_ITEMS: readonly RecallItem[];
export function recallMuscle(id: string): RecallMuscle | null;
export function recallMuscleFor(structureId: string): RecallMuscle | null;
export function availableKinds(item: RecallMuscle, structures: readonly AtlasStructure[], area: AtlasArea, mode: RecallMode): RecallKind[];
export function chooseKind(next: RecallKind | undefined, available: readonly RecallKind[]): RecallKind; // từ `next`, đi vòng tới loại dùng được
export function reviewArea(item: RecallMuscle, structures: readonly AtlasStructure[], current: AtlasArea): AtlasArea;
export function judgePick(q: RecallQuestion, structure: AtlasStructure): "correct" | "wrong" | "ignore" | "leave";
export function teachingNotes(item: RecallMuscle): { groupName: string; cues: string[]; fixes: CompensationFix[] } | null;
export type RecallView = { layers: Record<AtlasLayer, boolean>; hiddenIds: ReadonlySet<string>; isolatedId: string | null; selectedId: string | null; searchTargetIds: ReadonlySet<string>; muscleOpacity: number; hideNames: boolean };
export function recallView(q: RecallQuestion | null, base: RecallView, structures: readonly AtlasStructure[]): RecallView;
```

Quy tắc:
- `availableKinds`: `insertion` khi có ít nhất một xương trong `bones` thuộc `area` (hoặc `area === "full"`); `action` luôn có; `find` chỉ khi `mode === "review"` và `findable`.
- `reviewArea`: giữ `current` nếu ở đó có cả cơ và xương đáp án (cơ không có `bones` thì chỉ cần cơ); nếu không, vùng đầu tiên trong `ATLAS_AREAS` khác `full` đạt điều kiện; nếu không có, `full`.
- `judgePick`: `insertion`: xương trong `bones` → correct, xương khác → wrong. `find`: cơ thuộc item → correct, cơ khác → wrong. Chính cơ đang hỏi ở `insertion`/`action` → ignore. Còn lại → leave.
- `recallView`: câu 1 lúc hỏi: `bone` và `muscle` bật, `joint` tắt, ẩn mọi cơ ngoài item, không cô lập, độ đậm 1, không đích tìm kiếm. Câu 3 lúc hỏi: đủ ba lớp, không ẩn, không chọn gì. Câu 2: như `base`. Cả ba khi chưa có kết quả: `hideNames: true`. Kết quả câu 1: `base` với `searchTargetIds` = cơ đang chọn và xương đúng cùng bên (`side` trùng hoặc `null`). Kết quả khác hoặc không có câu hỏi: `base`.

Tám mục đầu (xương theo bản ghi có sẵn):

| id | bones | findable | subdivisionIds | videoId |
|---|---|---|---|---|
| supraspinatus, subscapularis, teres-minor | Humerus | không | – | RaIt79pPfgE |
| infraspinatus | Humerus | có | – | RaIt79pPfgE |
| external-oblique | Hip bone | có | obliques-transversus | vZQTtRrDFmY |
| internal-oblique, transversus-abdominis | – | không | obliques-transversus | vZQTtRrDFmY |
| gluteus-medius | Femur | có | glute-medius-minimus | RHJwCzzWqhE |

- [ ] **Step 1: Viết test (chưa qua)** với manifest thật, `one = (english, side = "left") => structures.find(...)`, `ask = (id, kind, mode = "open") => ({ item: recallMuscle(id), kind, mode, phase: "ask", correct: null, pickedId: null })`:
  - `"mỗi mục trỏ đúng dữ liệu có thật"`: mọi `structureIds` là cơ có trong manifest; mọi `bones` có trong lớp `bone`; `subdivisionIds` và `videoId` tồn tại; claims `insertion` và `action` có `sourceIds`; id không trùng; không cơ nào thuộc hai mục.
  - `"chấm theo xương, bên nào cũng được"`: mông nhỡ + Femur trái → correct, Femur phải → correct, Tibia → wrong, chính nó → ignore, Soleus → leave.
  - `"đâu là cơ này"`: infraspinatus + chính nó → correct, cơ delta → wrong, Humerus → leave.
  - `"không hỏi xương vắng mặt trong vùng"`: item giả `{...recallMuscle("infraspinatus"), structureIds: [one("Latissimus dorsi muscle").id]}`: vùng `trunk` không có `insertion`, vùng `full` có; `reviewArea(item, structures, "trunk") === "full"`.
  - `"mở bằng cách chạm thì không hỏi đâu là cơ này"`; `chooseKind("find", ["insertion","action"]) === "insertion"`; `chooseKind(undefined, ["action"]) === "action"`.
  - `"khung nhìn câu xương"`: chỉ còn cơ của item hiện trong lớp cơ, `hideNames === true`, `base` không bị sửa; kết quả thì `hiddenIds === base.hiddenIds` và `searchTargetIds` có đúng cơ trái + Femur trái.
  - `"chóp xoay không có phần khi dạy"`: `teachingNotes(recallMuscle("infraspinatus")) === null`; của gluteus-medius có đúng một cue và fixes của nhóm mông.
- [ ] **Step 2:** `npm run check:atlas-recall` → FAIL.
- [ ] **Step 3:** Viết `atlas-recall.ts`.
- [ ] **Step 4:** Chạy lại → PASS; `npx tsc --noEmit` → 0 lỗi.
- [ ] **Step 5:** Commit `Atlas recall: questions, marking and view for the eight sourced muscles`.

---

### Task 3: Đồng bộ bằng mã riêng

**Files:** Create `src/lib/owner-code.ts`, `src/app/api/atlas-recall/route.ts`; Modify `src/app/api/vietsub/route.ts`; Test `scripts/check-atlas-recall.mjs`

**Interfaces:**
- Consumes: `parseProgress`, `mergeProgress`.
- Produces:
  - `owner-code.ts`: `export const PRIVATE_HEADERS`, `export function fail(error: string, status: number): Response`, `export async function refuse(req: Request): Promise<Response | null>`: chuyển nguyên từ route Vietsub, không đổi hành vi.
  - `POST /api/atlas-recall`: header `x-vietsub-code` (percent-encoded), body là `RecallProgress`; trả 200 với bản đã gộp, 400 dữ liệu sai, 401 mã sai, 502 lỗi kho, 503 chưa bật.

- [ ] **Step 1: Viết test (chưa qua)**, fixture theo `vaultFixture` trong `check-youtube-subs.mjs`, bucket trong bộ nhớ:
  - máy A gửi `soleus` ngày 2, máy B gửi `soleus` ngày 1 và `deltoid` → B nhận `soleus` ngày 2 và `deltoid`; file lưu trùng bản trả về.
  - `at` ở năm 2099 → bản trả về có `at` không quá giờ máy chủ.
  - mã sai, mã trống, thiếu header → 401 và kho không đổi; body hỏng → 400 và kho không đổi.
  - tải file lỗi khác "not found" → 502 và **không ghi đè**; file trong kho bị hỏng → 502 và không ghi đè.
  - bản gộp trùng bản trong kho → không gọi `upload`.
- [ ] **Step 2:** `npm run check:atlas-recall` → FAIL.
- [ ] **Step 3:** Tách `owner-code.ts`, viết route. Lưu ở bucket `vietsub` đã có, tên `atlas-recall.json`, `upsert: true`, `cacheControl: "0"`. Danh sách Vietsub đã lọc theo id video nên không bị lẫn. Ghi chú `ponytail:` rằng đọc–gộp–ghi không khóa; hai máy gửi cùng lúc thì lần đồng bộ sau tự bù vì mỗi máy giữ bản đầy đủ của mình.
- [ ] **Step 4:** `npm run check:atlas-recall && npm run check:youtube-subs` → PASS cả hai.
- [ ] **Step 5:** Commit `Atlas recall: private sync between devices`.

---

### Task 4: Phiên hỏi (hook)

**Files:** Create `src/components/atlas3d/useAtlasRecall.ts`, `src/lib/owner-code-client.ts`, `scripts/lib/atlas-explorer-harness.mjs`; Modify `scripts/check-atlas-search-highlight.mjs`, `src/app/subtitles/page.tsx`; Test `scripts/check-atlas-recall.mjs`

**Interfaces:**
- Consumes: Task 1–3.
- Produces:

```ts
export function useAtlasRecall(input: {
  structures: readonly AtlasStructure[]; area: AtlasArea;
  /** Mở một cơ của lượt ôn; null khi câu hỏi là "đâu là cơ này". */
  onShow: (structureId: string | null, area: AtlasArea) => void;
}): {
  question: RecallQuestion | null;
  due: RecallMuscle[];        // tối đa ba; rỗng khi tắt, đã "Để sau" hoặc đang ôn
  hasNext: boolean;           // lượt ôn còn cơ
  nextDue: Date | null;       // hạn của cơ vừa trả lời
  enabled: boolean; needsCode: boolean;
  setEnabled(on: boolean): void;
  /** Gọi trước mọi lần chọn. "handled": explorer không làm gì thêm. */
  pick(structureId: string, asks: boolean): "handled" | "open";
  reveal(): void; grade(correct: boolean): void; skip(): void; cancel(): void;
  startReview(): void; next(): void; stop(): void; postpone(): void;
};
```

  - `src/lib/owner-code-client.ts` (tạo): `export const CODE_KEY = "vietsub-code"` và `export const codeHeader = (code: string) => ({ "x-vietsub-code": encodeURIComponent(code) })`; trang Vietsub dùng lại hai thứ này.
  - Harness: chuyển `nodes` và `hipExplorer` ra `atlas-explorer-harness.mjs` thành `atlasExplorer({ area = "hip", storage = {}, fetchRecall } = {})`, trả `{ location, render, storage }`. React giả thêm `useSyncExternalStore: (_s, get) => get()`; `localStorage` giả; nạp thật `useAtlasRecall.ts` và `atlas-recall.ts`.

Hành vi:
- Khóa lưu: `atlas-recall` (JSON của `RecallProgress`), `atlas-recall-ask` (`"off"` khi tắt). Mọi lần đọc/ghi `localStorage` đều bọc lỗi; đọc hỏng coi như chưa có gì.
- `pick(id, asks)`: đang hỏi thì theo `judgePick`; `leave` hủy câu hỏi rồi xử lý tiếp như lần chọn mới. Trong 400 ms sau khi có kết quả, mọi lần chọn trả `"handled"`. Không hỏi thì bắt đầu câu mới khi `asks`, đang bật, là cơ trong danh sách, chưa bỏ qua, và chưa có kết quả hoặc đã đến hạn; vẫn trả `"open"` để explorer chọn cơ đó.
- `skip()`: không ghi; nhớ cơ đó trong một `Set` ở mức module tới khi tải lại trang; ở lượt ôn thì chuyển sang `phase: "result"` với `correct: null`.
- `stop()` kết thúc lượt ôn và, như `postpone()`, ẩn dòng ôn lại tới khi tải lại trang.
- `find` có kết quả hoặc bị bỏ qua thì gọi `onShow` với cơ của item (cùng bên với cơ đã chạm nếu đúng, còn lại lấy bên trái).
- Đồng bộ khi mở và sau mỗi câu trả lời, chỉ khi có mã. Nhận về thì gộp với bản **hiện tại** trên máy rồi mới lưu. Mọi lỗi bỏ qua im lặng, không xóa mã.

- [ ] **Step 1:** Chuyển harness, chạy `npm run check:atlas-search` → vẫn PASS như trước.
- [ ] **Step 2: Viết test (chưa qua)** gọi hook qua React giả:
  - chạm mông nhỡ lần đầu → `question.kind === "insertion"`, `pick` trả `"open"`; `pick(Femur)` → `"handled"`, `correct === true`, lưu `streak: 1`; `pick` lần nữa ngay lập tức → `"handled"` và câu hỏi không đổi.
  - chạm lại cùng cơ sau 1 giây trong ngày → không hỏi. `asks: false` → không hỏi.
  - `skip()` → không lưu gì, chạm lại không hỏi.
  - `setEnabled(false)` → không hỏi và `due` rỗng.
  - `localStorage` ném lỗi, hoặc chứa `"{hỏng"` → `pick` trả `"open"`, không văng lỗi.
  - bốn cơ đến hạn → `due.length === 3`; `startReview()`, `next()` hai lần → `hasNext === false`.
  - có mã: `fetch` nhận header đã mã hóa, và phản hồi đến sau một câu trả lời mới không xóa câu đó; `fetch` lỗi hoặc 401 → tiến độ trên máy giữ nguyên, mã còn đó.
- [ ] **Step 3:** Viết hook và `owner-code-client.ts`.
- [ ] **Step 4:** `npm run check:atlas-recall && npm run check:atlas-search && npm run check:youtube-subs && npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `Atlas recall: question session and local progress`.

---

### Task 5: Hỏi ngay trong Atlas

**Files:** Create `src/components/atlas3d/AtlasRecall.tsx`; Modify `Atlas3DExplorer.tsx`, `AnatomyEvidenceCard.tsx`, `atlas-stage.ts`, `types.ts` (đều trong `src/components/atlas3d/`); Test `scripts/check-atlas-recall.mjs`

**Interfaces:**
- Consumes: hook của Task 4, `recallView`, `teachingNotes`.
- Produces: `RecallPrompt`, `RecallDueBar`, `RecallResult` (nhận kết quả của hook làm prop `recall`); `ClaimText({ record, claim })` xuất từ `AnatomyEvidenceCard.tsx`; `AtlasCanvasProps.hideNames?: boolean`.

Nối dây:
- `selectStructure(id, origin)`: gọi `recall.pick(id, origin === "browse")` đầu tiên; `"handled"` thì dừng.
- Canvas nhận props từ `recallView(...)`; khi `question` chưa có kết quả thì `thicknessId = null`, `materialStudy = false`, `showSurfaceLabels = false`.
- `hideNames` trong `atlas-stage.ts`: tắt callout, nhãn bề mặt và `hoverLabel`; vẫn làm sáng cấu trúc dưới con trỏ.
- `onClear(false)` khi đang hỏi: không làm gì. `onClear(true)` (Esc): `recall.skip()`.
- Gọi `recall.cancel()` trong `changeArea`, `searchFor`, `focusSearchTargets`, `applyLearningStep`, `openStudySample`, `restoreVisibility` và khi áp dụng một route mới.
- `onShow`: đổi vùng nếu cần theo đúng cách `focusSearchTargets` cập nhật URL và `appliedRoute`, chọn cơ, rồi `focus`; `null` thì bỏ chọn và `reset`.
- `RecallPrompt` nằm trong `#atlas-3d-stage`, sát đáy, `role="status"`, nên dùng được khi toàn màn hình. `RecallDueBar` nằm trên lưới mô hình. Panel "Đã chọn" khi đang hỏi chỉ hiện "Trả lời câu hỏi trên mô hình, hoặc chọn Xem luôn."; có kết quả thì `RecallResult` đứng ngay sau tên cơ.
- Ô "Hỏi trước khi xem" nằm trong menu "Hiển thị", sau "Độ đậm cơ".

Chữ cố định:

| Chỗ | Chữ |
|---|---|
| Câu 1 | `{Tên} bám tận ở xương nào? Chạm vào xương đó.` |
| Câu 2 | `{Tên} làm động tác gì? Nhớ lại rồi xem đáp án.` · nút `Xem đáp án`, sau đó `Nhớ đúng`, `Chưa đúng` |
| Câu 3 | `Đâu là {tên}? Chạm vào cơ đó.` |
| Thoát | `Xem luôn` |
| Kết quả | `Đúng: {xương hoặc cơ}` · `Bạn chạm {tên}. Cơ này bám ở {các xương}.` · `Bạn chạm {tên}. {Tên cơ} đang được chọn trên mô hình.` |
| Lượt ôn | `Ôn lại hôm nay: A · B` · `Ôn ngay` · `Để sau` · `Tiếp` · `Dừng` |
| Panel | `Khi dạy (nội dung của cả nhóm {nhóm})` · `Video: {titleVi}` · `Gặp lại: ngày mai` hoặc `Gặp lại: {dd/mm}` |
| Chưa có mã | `Muốn khớp với máy khác? Nhập mã ở trang Vietsub.` (liên kết `/subtitles`, chỉ sau câu trả lời đầu tiên) |

- [ ] **Step 1: Viết test (chưa qua)** qua harness:
  - chạm mông nhỡ: Canvas có `hideNames`, mọi cơ khác nằm trong `hiddenIds`; cây render không chứa chữ "Mấu chuyển lớn".
  - chạm Femur: `hiddenIds` về như trước, `selectedId` vẫn là mông nhỡ, có `RecallResult`.
  - đang hỏi mà gõ tìm kiếm, đổi vùng, đổi bước học: không còn `RecallPrompt`, `hiddenIds` rỗng, `storage["atlas-recall"]` chưa có.
  - mở với `initialStructure` là mông nhỡ, và chọn từ gợi ý tìm kiếm: không có `RecallPrompt`.
  - "Ôn ngay" với một cơ đến hạn có `next: "find"`: `selectedId === null`; chạm đúng thì cơ được chọn.
- [ ] **Step 2:** `npm run check:atlas-recall` → FAIL.
- [ ] **Step 3:** Viết component và nối dây.
- [ ] **Step 4:** `npm run check:atlas-recall && npm run check:atlas-search && npm run check:atlas-learning && npm run check:atlas-labels && npm run check:atlas-render && npm run check:ui && npx tsc --noEmit && npx eslint src scripts` → PASS.
- [ ] **Step 5:** Mở dev server (trình duyệt thử chưa nhập mã, nên không đụng kho thật) ở cỡ 375×812 và 1280×800, đi hết ba loại câu với tám cơ đầu; câu hỏi và mô hình phải cùng nằm trong màn hình điện thoại. Chụp ảnh. `npm run design:check` không có phát hiện mới.
- [ ] **Step 6:** Commit `Atlas: guess first, then see`.

---

### Task 6: Nguồn cho 12 cơ thân trên

**Files:** Modify `src/lib/clinical/structure-anatomy-evidence.ts`, `src/lib/clinical/atlas-recall.ts`, `scripts/check-structure-anatomy-evidence.mjs`, `scripts/check-evidence-coverage.mjs`, `docs/medical-evidence-policy.md`; Create `docs/research/2026-12-23-atlas-recall-muscles.md`

**Interfaces:** Produces bản ghi `StructureAnatomyEvidence` và `RecallItem` cùng id. `createRecord` nhận thêm `checkedAt?: string`, mặc định `"2026-10-28"`, để bản ghi cũ giữ ngày cũ.

Bảng này là điểm xuất phát để đối chiếu, **không phải nguồn**. Tên cấu trúc là `english` trong manifest, lấy cả hai bên. Cột "find" là dự đoán, chốt ở Task 8.

| id | Cấu trúc | bones | find | subdivisionIds | videoId |
|---|---|---|---|---|---|
| pectoralis-major | ba phần Clavicular, Sternocostal, Abdominal | Humerus | có | pec-clavicular, pec-sternal, pec-costal | ITcd7YelCjI |
| deltoid | ba phần Clavicular, Acromial, Scapular spinal | Humerus | có | delt-anterior, delt-lateral, delt-posterior | ITcd7YelCjI |
| latissimus-dorsi | Latissimus dorsi muscle | Humerus | có | lat-thoracic-teres, lat-iliac-lumbar | cqr7UcXX1Fo |
| teres-major | Teres major muscle | Humerus | có | lat-thoracic-teres | ITcd7YelCjI |
| trapezius | ba phần Ascending, Transverse, Descending | Clavicle, Scapula | có | trap-middle-rhomboid, trap-lower | cqr7UcXX1Fo |
| rhomboids | Rhomboid major, Rhomboid minor | Scapula | không | trap-middle-rhomboid | cqr7UcXX1Fo |
| erector-spinae | Iliocostalis, Longissimus, Spinalis (mọi phần; Iliocostalis colli trái có `side: null`) | – | không | erector-spinae | ng5ToMRptT0 |
| biceps-brachii | Long head, Short head | Radius | có | biceps-long-head, biceps-short-head | Os2zuEuGCIw |
| brachialis | Brachialis muscle | Ulna | không | brachialis-brachioradialis | Os2zuEuGCIw |
| brachioradialis | Brachioradialis muscle | Radius | có | brachialis-brachioradialis | 7F4dHDwwvhQ |
| triceps-brachii | Long, Lateral, Medial head | Ulna | có | triceps-long, triceps-lateral-medial | Os2zuEuGCIw |
| rectus-abdominis | Rectus abdominis muscle | Xiphoid process, Costal cartilage of fifth / sixth / seventh rib | có | rectus-upper-lower | vZQTtRrDFmY |

- [ ] **Step 1:** Đọc dòng của từng cơ trong bảng TTUHSC (`https://anatomy.ttuhscep.edu/anatomytables/muscles_alpha.html`) và **một nguồn thứ hai** độc lập (trang Loyola LUMEN của cơ đó, hoặc OpenStax §11.3–11.5). Ghi vào file research: URL, ngày đọc, phần đã đọc, chỗ hai nguồn khác nhau, quyết định. Đã thấy trước: dòng TTUHSC của cơ thẳng bụng nêu điểm bám khác với app, nên cơ này phải dựa vào nguồn khác hoặc bỏ câu 1.
- [ ] **Step 2: Sửa test trước.** `check-structure-anatomy-evidence.mjs`: thêm danh sách mong đợi cho 12 id (id, latin, tên cấu trúc); mọi ID đúng hai bên theo manifest; đủ năm ý `position, origin, insertion, innervation, action`; `checkedAt` là ngày đọc thật; bảy bản ghi cũ giữ `2026-10-28`; cơ ngoài danh sách vẫn trả `null`. `check-evidence-coverage.mjs`: số bản ghi 8 → 20 và danh sách id. Chạy `npm run check:structure-anatomy` → FAIL.
- [ ] **Step 3:** Viết bản ghi. Ý nào hai nguồn mâu thuẫn mà không tách được phần chung thì bỏ khỏi câu hỏi: `bones: []` cho câu 1, hoặc bỏ cả mục khỏi `RECALL_ITEMS` nếu ý `action` không rõ. Ghi khác biệt vào `sourceDifferences`.
- [ ] **Step 4:** Đối chiếu video: đếm số lần tên cơ (Anh và Việt) xuất hiện trong bản dịch ở kho, bằng script tạm trong scratchpad, chỉ in số đếm. Bằng 0 và tiêu đề, mô tả cũng không nhắc tới → `videoId: null`.
- [ ] **Step 5:** Thêm một đoạn "Individual muscle knowledge update 2026-12-23" vào policy: số bản ghi, phạm vi đọc, giới hạn.
- [ ] **Step 6:** `npm run check:structure-anatomy && npm run check:atlas-recall && npm run check:chat && npm run check:study-chat && npm run check:atlas-evidence` → PASS. Nếu test trợ lý học đổi kết quả vì có thêm bản ghi, xem từng chỗ có đúng hơn không rồi mới sửa mong đợi.
- [ ] **Step 7:** Commit `Atlas: sourced anatomy for twelve upper-body muscles`.

---

### Task 7: Nguồn cho 11 cơ thân dưới

**Files, Interfaces:** như Task 6 (thêm vào cùng file research và cùng đoạn policy; OpenStax §11.6 cho chi dưới).

| id | Cấu trúc | bones | find | subdivisionIds | videoId |
|---|---|---|---|---|---|
| gluteus-maximus | Gluteus maximus muscle | Femur | có | glute-maximus | RHJwCzzWqhE |
| gluteus-minimus | Gluteus minimus muscle | Femur | không | glute-medius-minimus | RHJwCzzWqhE |
| rectus-femoris | Rectus femoris muscle | Patella, Tibia | có | quad-rectus-femoris | 8trLEtQYDGw |
| vasti | Vastus lateralis, intermedius, medialis | Patella, Tibia | có | quad-vastus | 8trLEtQYDGw |
| hip-adductors | Adductor longus, brevis, magnus | Femur | có | adductors-inner-thigh | MjPAPTJdxa8 |
| gracilis | Gracilis muscle | Tibia | có | adductors-inner-thigh | MjPAPTJdxa8 |
| medial-hamstrings | Semitendinosus, Semimembranosus | Tibia | có | hamstring-biarticular | PAMWumkerRA |
| biceps-femoris | Long head, Short head | Fibula | có | hamstring-biarticular, hamstring-short-head | PAMWumkerRA |
| gastrocnemius | Lateral head, Medial head | Calcaneus | có | gastrocnemius | F1J0HbV2n5s |
| soleus | Soleus muscle | Calcaneus | có | soleus-tibialis | F1J0HbV2n5s |
| tibialis-anterior | Tibialis anterior muscle | Medial cuneiform bone, First metatarsal bone | có | soleus-tibialis | 83_ctEOFkhM |

Lưu ý: phần lớn cơ mông lớn đi vào dải chậu–chày, chỉ phần dưới bám xương đùi, nên đáp án phải nói cả hai. Với hai cơ mông, chọn giữa `RHJwCzzWqhE` và `cF0zy4ub1V4` theo kết quả đếm.

- [ ] **Step 1:** Đọc và ghi nguồn như Task 6 Step 1.
- [ ] **Step 2:** Sửa test: thêm 11 id, số bản ghi 20 → 31 (trừ mục đã bỏ). Chạy → FAIL.
- [ ] **Step 3:** Viết bản ghi, đối chiếu video, bổ sung policy.
- [ ] **Step 4:** Chạy các lệnh ở Task 6 Step 6 → PASS.
- [ ] **Step 5:** Commit `Atlas: sourced anatomy for eleven lower-body muscles`.

---

### Task 8: Kiểm tra trên màn hình thật

**Files:** Modify `src/lib/clinical/atlas-recall.ts` (cờ `findable`, nếu cần)

- [ ] **Step 1: Chạm được không.** Ở mỗi vùng, quét lưới con trỏ trên mô hình ở góc trước, sau, trái, phải và đọc `hoverLabel`. `findable: true` chỉ giữ cho cơ xuất hiện trong lần quét đủ lớp. Lặp lại với chỉ lớp xương: mọi xương trong `bones` phải xuất hiện.
- [ ] **Step 2: Đi hết.** Cỡ 375×812 (cảm ứng) và 1280×800, sáng và tối: mỗi cơ có câu 1 chạm được xương đúng từ khung nhìn mở ra (xoay hoặc thu phóng được phép); "Xem luôn", trả lời sai, tắt "Hỏi trước khi xem", toàn màn hình, chỉ dùng bàn phím với "Danh mục".
- [ ] **Step 3: Hai trình duyệt.** Chạy dev server với biến môi trường ghi đè: `VIETSUB_CODE` giả và địa chỉ Supabase trỏ tới một kho giả nhỏ trong scratchpad (nhận tải lên/tải xuống một file). Rồi: trả lời ở máy này, mở máy kia không bị hỏi lại; tắt mạng, trả lời, bật mạng, mở lại thì máy kia nhận được. Không ghi dữ liệu thử vào kho thật.
- [ ] **Step 4:** Chạy `npx tsc --noEmit`, `npx eslint src scripts`, mọi `check:atlas-*`, `check:structure-anatomy`, `check:ui`, `check:chat`, `check:study-chat`, `check:youtube-subs`, `design:check`, `npm run build` → PASS (chỉ còn phát hiện cũ ở `globals.css:1131`).
- [ ] **Step 5:** Commit nếu có sửa. Báo người dùng: số mục cuối cùng, mục nào bị bỏ và vì sao, điều gì chưa kiểm tra được trên thiết bị thật.
