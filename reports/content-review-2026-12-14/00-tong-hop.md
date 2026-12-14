# Rà soát nội dung & kiến thức — tổng hợp (2026-12-14)

7 phần được kiểm bởi 7 sub agent, đối chiếu nguồn uy tín (TA2/FIPAT, StatPearls, PubMed/PMC, ACSM 2026, NHS, GIRFT/BASS, CDC…). Chi tiết, bằng chứng và URL nằm trong từng báo cáo. Phần 8 (đáp án đề thi thử NCSF) bị dừng giữa chừng — **chưa rà soát**.

Đây là so sánh với nguồn, không phải thẩm định lâm sàng độc lập; `reviewedBy` vẫn giữ `null`.

| # | Phần | Cao | TB | Thấp | Báo cáo |
|---|------|-----|----|------|---------|
| 1 | Giải phẫu Atlas | 0 | 3 | 7 | [01](01-anatomy-atlas.md) |
| 2 | Thuật ngữ | 1 | 2 | 6 | [02](02-terminology.md) |
| 3 | Cơ, phì đại, bài tập | 0 | 1 | 8 | [03](03-muscle-exercise.md) |
| 4 | Trigger point | 2 | 2 | 5 | [04](04-trigger-points.md) |
| 5 | Sổ tay vận động (+ tài liệu nền) | 0 | 2 + 3 | 6 + 2 | [05](05-movement-handbook.md) |
| 6 | Tư thế & ROM (+ tài liệu nền) | 0 | 0 + 4 | 9 | [06](06-posture-rom.md) |
| 7 | An toàn & tư vấn | 1 | 6 | 7 | [07](07-safety-evidence.md) |
| 8 | Đáp án NCSF | — | — | — | chưa chạy |

## Ưu tiên 1 — an toàn (Cao)

1. `src/lib/ai/prompts/clinical-pt-system.ts:5` — chùm đuôi ngựa: "tiểu/đại tiện **kèm** tê yên ngựa" → phải là **bất kỳ** dấu hiệu nào; thêm rối loạn tình dục, đau thần kinh tọa hai bên, yếu/tê chân tiến triển; thêm ngất/hồi hộp khi tập, dấu hiệu đột quỵ, huyết khối, số 115. *(đã tự xác minh dòng code)*
2. `src/lib/clinical/trigger-point-atlas.ts:273, 378, 577, 684, 789` — đau ngực chỉ được coi là cấp cứu khi kèm khó thở/vã mồ hôi; NHS/AHA: đau ngực kéo dài hoặc lan tay/cổ/hàm/lưng tự nó là cấp cứu. Vùng trước vai và giữa hai bả vai (`:1338`, `:1378`) chưa nhắc nguyên nhân tim.
3. `trigger-point-atlas.ts:1382` — đau ngực/sườn kèm khó thở ghi "đánh giá khẩn" → "cấp cứu" (đang mâu thuẫn `evidence-trigger.ts:93`).
4. `public/anatomy/3d/manifest.json` (`za-4cd7ec615c84`, `za-898fb398bf6e`) — bao khớp bàn–ngón chân mang tên Latin khớp vai (`…glenohumerae`). *(đã tự xác minh)*

## Ưu tiên 2 — an toàn & logic (Trung bình)

- `src/lib/clinical/safety.ts:48` — regex `/huyết áp/` khớp cả "hạ huyết áp". *(đã xác minh)*
- `safety.ts:65` — `.find` chỉ lấy ghi chú đầu tiên → triệu chứng toàn thân (sụt cân, sốt) ghi trên hồ sơ thoát vị bị mất. *(đã xác minh)*
- `safety.ts:3-32` — bảng kiểm thiếu triệu chứng cảnh báo ACSM (khó thở khi nghỉ, hồi hộp, phù cổ chân, đau cách hồi, khó thở khi nằm); đau ngực chưa gồm cổ/hàm/tay; không có câu hỏi thai kỳ; không hỏi mức hoạt động hiện tại.
- `src/lib/training/proposal.ts:88` — AI vẫn tạo giáo án khi khách ở trạng thái "cần chuyển khám"; nên chặn ở server. Cùng chỗ: 7 mục Atlas gộp hai bài vào một ID (vd Standing/Seated Calf Raise) nên giáo án AI không rõ bài nào.
- Trigger point: danh sách cờ đỏ lưng/chân thiếu dấu hiệu chùm đuôi ngựa; mục TFL/rộng ngoài thiếu cảnh báo DVT.
- `src/lib/clinical/structure-anatomy-evidence.ts:223` — cơ chéo bụng ngoài thiếu chức năng gấp/nghiêng/xoay thân.
- Giấy phép OpenStax A&P 2e ghi CC BY 4.0, thực tế **CC BY-NC-SA 4.0** (`anatomy-atlas.ts:593`, 8 dòng trong `JointDiagramSvg.tsx`) — cần xem lại điều kiện sử dụng hình.
- Tên Latin catalog 3D: ~11 lỗi chính tả, sụn sườn/đốt ngón không theo TA2; `AtlasStructureName.tsx:43` hiển thị tên gốc chưa sửa ở các viewer Training/Contextual.
- `movement-handbook.ts:98-102` — "sức cơ hông không khác" chỉ dựa Hollman 2014; Crossley 2011 cho kết quả ngược → ghi "bằng chứng trái chiều".

## Ưu tiên 3 — tài liệu nền `reports/Bốn nền tảng đánh giá vận động.md` (không hiển thị trong app)

ICC FMS 0.843/0.869 là của Cuchna 2016, không phải Bonazza; external focus nhãn [Mạnh] cần hạ theo McKay 2024; Grindem "giảm 84%" không có ý nghĩa thống kê (p=0,075); Swain 2020 và Sepehri 2024 bị diễn giải quá mức; TUG >13,5 s thiếu cảnh báo độ nhạy thấp; số lumbar "AAOS" sai; trích dẫn Beighton trỏ sai bài.

## Ưu tiên 4 — Thấp

Diễn đạt tiếng Việt chưa nhất quán ("nghiêng trong"/"lật trong"), nhãn "nghiên cứu phì đại" trên nghiên cứu EMG, vài ghi chú dài/ngắn cơ sai (preacher curl, đầu ngắn nhị đầu đùi, hammer vs reverse curl), thiếu vế "tập gần thất bại", DOI không phân giải, nguồn NICE NG59 gắn sai claim, `MEDICATION_EVIDENCE` thiếu mục nguồn cho thuốc huyết áp, v.v. — xem từng báo cáo.

## Điểm tốt đã xác minh

- Toàn bộ 88 giá trị CDC và 6 giá trị JTSS trong `rom-norms.ts` khớp nguồn.
- Hầu hết PMID/DOI/PMCID ở mọi phần tồn tại và đúng tác giả/năm; `corpus.json` khớp hoàn toàn.
- `reviewedBy: null` và ngày kiểm tra tuân thủ policy ở mọi phần; không có dữ liệu mesh/AI được trình bày là giải phẫu đã xác minh.
- 216 tên cơ tiếng Việt không sai nghĩa.
- Trigger point không dùng bản đồ đau lan để chẩn đoán, nêu rõ độ tin cậy sờ nắn thấp.

## Chưa kiểm được

NCSF (bị dừng); NICE NG59/CKS chặn truy cập tự động (403); toàn văn StatPearls (CAPTCHA), IFOMPT 2020, ACOG 804; so sánh từng mục 391 tên xương/khớp với TA2 (mới quét theo mẫu).
