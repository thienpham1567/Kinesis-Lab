# Rà soát nội dung 03: chức năng cơ, khoa học phì đại, chọn bài và hướng dẫn bài tập

Ngày rà soát: 2026-12-14. Người rà soát: tác tử AI kiểm tra dữ liệu (không phải chuyên gia y khoa; không có `reviewedBy`). Tôi chỉ đọc mã nguồn, không sửa file nào.

Phạm vi đã đọc: `src/lib/clinical/muscle-hypertrophy-atlas.ts`, `src/lib/clinical/evidence-muscle.ts`, `src/lib/clinical/exercise-instructions.ts`, `src/lib/clinical/exercise-instruction-types.ts`, `src/lib/training/coaching.ts`, `src/lib/training/sources.ts`, `src/lib/training/progress.ts`, `src/lib/training/proposal.ts` (prompt và các rào chắn), cùng `program.ts:128-167` (đoạn kiểm tra tên bài do AI tạo). Tài liệu bối cảnh: `docs/medical-evidence-policy.md`, `GLOSSARY.md`, `AGENTS.md`, `docs/research/2026-11-12-exercise-instruction-scope.md`, `docs/research/2026-10-28-atlas-individual-muscles.md`.

Cách kiểm: tôi lấy metadata PubMed qua NCBI E-utilities (esummary và efetch abstract) cho cả 16 PMID. Tôi đọc toàn văn Chaves 2020 (PMC7449336), Plotkin 2023 và Larsen 2026 (bản trên Frontiers), ACSM 2026 (PMC12965823, phần Results và Discussion). Tôi cũng đọc bảng giải phẫu TTUHSC và kiểm metadata StatPearls (PMID 30725741).

## Tóm tắt

- Tôi kiểm khoảng 120 nhận định: điểm bám, chức năng, vai trò cơ trong bài tập, kết quả nghiên cứu, liều tập, câu hướng dẫn kỹ thuật và an toàn, metadata nguồn.
- Có 16 nguồn PubMed và 1 nguồn trên Frontiers. Cả 17 đều tồn tại, và tiêu đề, tác giả, năm, tạp chí đều khớp. Mọi thông số nghiên cứu ghi trong trường `access` (n, số tuần, tần suất, phương pháp đo, kết quả) đều khớp abstract hoặc toàn văn.
- Không thấy lỗi giải phẫu đại thể hay lỗi trích dẫn mức nghiêm trọng.
- **Mức Cao: 0. Trung bình: 1. Thấp: 8. Cần xem lại: 3.**
- Không có bằng chứng về metadata người duyệt bị bịa: mọi bản ghi giữ `reviewedBy: null`. Đề xuất AI cũng không được trình bày như đã được xác nhận.
- Code không có quy tắc tiến tải và không có khuyến nghị số hiệp mỗi tuần. Các giới hạn số trong prompt AI được ghi rõ là "giới hạn lưu trữ", nên không có số liều tập nào để đối chiếu với các meta-analysis về khối lượng.

## Bảng lỗi

| # | Mức | Vị trí | Nội dung hiện tại (trích ngắn) | Vấn đề | Bằng chứng | Đề xuất sửa |
|---|---|---|---|---|---|---|
| 1 | Trung bình | `src/lib/training/proposal.ts:88`; `src/lib/training/program.ts:144-154`; tên gộp trong `muscle-hypertrophy-atlas.ts:948, 1021, 1073, 1093, 1125, 1191, 1224` | "Seated Leg Curl / Romanian Deadlift"; "Standing / Seated Calf Raise" | AI phải dùng đúng nguyên tên Atlas, mà 7 mục trong danh mục gộp hai bài vào một ID. Vì vậy một dòng giáo án AI có thể ghi "Nâng Gót Đứng / Ngồi × 4 hiệp" mà không nói rõ là bài nào. Prompt cũng không yêu cầu ghi biến thể vào `notes`. Theo chính nguồn app trích dẫn, các cặp này **không tương đương** về cơ được tập. | Kinoshita 2023: tập nâng gót ngồi không làm bụng chân tăng có ý nghĩa (+0,6–1,7%), tập đứng thì +9–12% (PMID 38156065, https://pubmed.ncbi.nlm.nih.gov/38156065/). Maeo 2021: leg curl ngồi và nằm sấp cho kết quả khác nhau ở các cơ hai khớp (PMID 33009197). App cũng tự ghi rõ hai bài có cơ chế khác nhau (`atlas.ts:1130`). | Thêm vào prompt: "Với bài có tên dạng A / B, bắt buộc ghi biến thể đã chọn (A hoặc B) trong `notes`". Có thể thêm kiểm tra: `notes` không được rỗng với các ID gộp. Về lâu dài, tách các ID gộp thành bài riêng. |
| 2 | Thấp | `evidence-muscle.ts:176`, `:180`; `atlas.ts:181`, `:243` (trường `hypertrophyScience`) | "Nghiên cứu tăng kích thước cơ: [3] các biến thể kéo/row tạo khác biệt điện cơ" | Mục mang nhãn "nghiên cứu tăng kích thước cơ" của nhóm xô và nhóm thang/trám chỉ dẫn hai nghiên cứu EMG cắt ngang (Lehman 2004, Cools 2007), không có nghiên cứu phì đại nào. Câu chữ đã có lời rào, nhưng nhãn mục vẫn ngầm coi EMG như bằng chứng phì đại. | Vigotsky 2018: biên độ sEMG không dự báo được thích nghi dài hạn (PMID 29354060). Plotkin 2023: hip thrust có EMG cao hơn nhưng điều đó "did not consistently predict" phì đại (PMID 37877099). | Đổi nhãn hai dòng này thành "Nghiên cứu điện cơ (không đo phì đại):". Trong UI, ghi rõ chưa có thử nghiệm phì đại nào được đối chiếu cho nhóm này. |
| 3 | Thấp | `muscle-hypertrophy-atlas.ts:437` | Đầu ngắn nhị đầu, lengthened: "Preacher curl với tải phù hợp." | Đầu ngắn đi qua khớp vai (bám mỏm quạ) và gập vai, nên preacher (vai gập) đặt nhị đầu ở vị trí *ngắn hơn* tại khớp vai. Nguồn app trích dẫn thấy incline cho nhị đầu tăng nhiều hơn preacher; preacher lại có lợi hơn cho cơ cánh tay và cánh tay–quay. | Kobayashi 2026: nhị đầu +22,1% (incline) so với +18,9% (preacher) (PMID 42829982). TTUHSC/OpenStax: nhị đầu gập vai. | Đổi thành "Incline curl hoặc Bayesian cable curl" (vai duỗi), hoặc ghi "preacher: lực cản lớn ở đầu biên độ khuỷu, vai gập". Tránh nhãn "lengthened" đơn thuần. |
| 4 | Thấp | `muscle-hypertrophy-atlas.ts:775-776` | Đầu ngắn nhị đầu đùi, shortened: "Standing hoặc prone leg curl." | Đầu ngắn chỉ đi qua gối, nên góc háng (ngồi, nằm sấp hay đứng) không đổi chiều dài cơ này. Thử nghiệm được trích dẫn không thấy khác biệt ở đầu ngắn giữa ngồi và nằm sấp. Gọi prone là bài "vị trí ngắn" cho đầu ngắn là sai về mặt cơ học. | Maeo 2021: cơ một khớp +10% so với +9%, không khác biệt có ý nghĩa (PMID 33009197). Bảng TTUHSC: đầu ngắn đi từ xương đùi tới xương mác. | Ghi: "Chiều dài phụ thuộc góc gối; tư thế háng không thay đổi. Ngồi hay nằm sấp đều được." |
| 5 | Thấp | `muscle-hypertrophy-atlas.ts:447-448` | lengthened "Hammer curl", shortened "Reverse curl" | Cơ cánh tay bám mỏm vẹt xương trụ, chỉ đi qua khuỷu. Kiểu cầm (trung tính hay sấp) không làm đổi chiều dài cơ này. Cặp nhãn dài/ngắn ở đây không có cơ sở. | TTUHSC: cơ cánh tay bám "Coronoid process of ulna", chỉ gập cẳng tay (https://anatomy.ttuhscep.edu/anatomytables/muscles_alpha.html). OpenStax 11.5. | Ghi rõ "kiểu cầm, không phải chiều dài cơ". Hoặc dùng preacher hammer curl (biên độ khuỷu duỗi) cho ví dụ vị trí dài, phù hợp với Kobayashi 2026 (preacher ưu thế cho cơ cánh tay và cánh tay–quay). |
| 6 | Thấp | `evidence-muscle.ts:224` | "tập tới thất bại không ảnh hưởng nhất quán các kết quả" | Câu này đúng với ACSM 2026. Nhưng trong bản ghi bài tập, nó đứng một mình, không kèm khuyến nghị "nỗ lực cao" của chính ACSM, nên dễ bị hiểu là "gắng sức bao nhiêu cũng như nhau". Meta-regression 2024 thấy phì đại tăng khi hiệp tập gần thất bại hơn. | ACSM 2026, phần Discussion: khuyến nghị chính là tập "with high effort" (PMC12965823). Robinson 2024, Sports Med, doi 10.1007/s40279-024-02069-2: số lần dự trữ (RIR) ảnh hưởng tới phì đại. Refalo 2023 (PMID 36334240). | Bổ sung: "…nhưng nên tập với nỗ lực cao (gần thất bại); tới hẳn thất bại thì không bắt buộc." |
| 7 | Thấp | `muscle-hypertrophy-atlas.ts:799` | "Kassiano… kết quả không chứng minh dừng 2 giây loại bỏ tác dụng gân" | Câu tóm tắt bỏ mất kết quả chính của Kassiano. Người đọc chỉ thấy điều nghiên cứu *không* chứng minh. Bản ghi `evidence-muscle.ts:213` thì có nêu kết quả này. | Kassiano 2023: tập phần biên độ đầu (vị trí cơ dài) làm bụng chân trong tăng +15,2%, so với +6,7% khi tập toàn biên độ (PMID 37015016). | Thêm: "tập ở phần biên độ đầu (gót hạ) tăng độ dày bụng chân trong nhiều hơn tập toàn biên độ; đầu ngoài không khác có ý nghĩa." |
| 8 | Thấp | `muscle-hypertrophy-atlas.ts:333` | Tham chiếu Larsen 2025 (lateral raise) không có trường `pmid` | Metadata không đồng nhất: URL là trang PubMed nhưng thiếu `pmid`, trong khi các tham chiếu khác đều có. | esummary: PMID 40692697, doi 10.3389/fphys.2025.1611468. | Thêm `"pmid": "40692697"`. |
| 9 | Thấp (ngôn ngữ) | `muscle-hypertrophy-atlas.ts:941` | "Cơ thang trong phối hợp vận động bả vai" | Cụm "thang trong" dễ bị đọc thành tên một phần cơ ("cơ thang trong"), giống cách gọi "thang trên/giữa/dưới". Không có phần cơ nào tên như vậy. | Tên các phần cơ thang theo TTUHSC và Bộ Y tế: trên, giữa, dưới. | Đổi thành "Cơ thang (phối hợp vận động bả vai)". |

### Cần xem lại (chưa đủ hai nguồn để kết luận)

| Vị trí | Nội dung | Lý do nghi ngờ |
|---|---|---|
| `muscle-hypertrophy-atlas.ts:282` | Thang dưới, lengthened: "Prone Y raise với tải nhẹ." | Thang dưới xoay lên và hạ bả vai. Ở tư thế Y (tay nâng cao), bả vai đã xoay lên, nên thang dưới nhiều khả năng ở vị trí *ngắn*, không phải dài. Tôi chưa đọc được nguồn cơ sinh học trực tiếp. |
| `muscle-hypertrophy-atlas.ts:292` | Dựng sống, lengthened: "Hip hinge hoặc back extension" | Bản lề háng chuẩn giữ cột sống trung tính, nên cơ dựng sống chủ yếu co đẳng trường và không bị kéo dài. Gọi đây là "vị trí dài" cho cơ dựng sống là chưa chính xác. |
| `muscle-hypertrophy-atlas.ts:953` | "không kéo sau gáy" | Đây là lời hướng dẫn thận trọng, ở dạng ví dụ huấn luyện, không kèm lý do. Tôi không tìm nguồn để xác nhận hay bác bỏ. Không sai, nhưng cũng không có nguồn. |

## Đã xác minh đúng

**Trích dẫn (16 PMID và 1 bài trên Frontiers)**: tiêu đề, tác giả đầu, tạp chí, năm in/năm online, DOI đều khớp.
- Chaves 2020: IJES, 47 nam hoàn thành, máy Smith 0°/44°, siêu âm đo 30 người, khác biệt chỉ ở khoang liên sườn 2.
- Lehman 2004: Dyn Med, 4 bài, 2 đoạn giữ đẳng trường 10 giây, khác biệt nhỏ.
- Cools 2007: AJSM, 45 người khỏe, 12 bài.
- Larsen 2025 (lateral raise): 24 người đã tập, 8 tuần, 2 buổi/tuần, 5 hiệp tới thất bại, kết quả tương tự.
- Maeo 2023 (tam đầu): 21 người, 12 tuần; tập qua đầu tăng gấp 1,5 lần ở đầu dài và 1,4 lần ở đầu ngoài–trong.
- Plotkin 2023: 34 người chưa tập (18 HT, 16 SQ), 9 tuần, cân bằng số hiệp. Mông lớn tăng tương tự; mông nhỡ–bé "little to no growth"; EMG không dự báo phì đại.
- Kubo 2019: 17 nam, 10 tuần. Nhóm duỗi gối tăng, thẳng đùi và gân kheo không đổi.
- Pedrosa 2022: 45 nữ chưa tập, biên độ đầu 100–65°.
- Maeo 2021 (gân kheo): 20 người, ngồi > nằm sấp ở cơ hai khớp, cơ một khớp tương tự, bảo vệ trước tổn thương tương tự.
- Kinoshita 2023: 14 người chưa tập, đứng > ngồi cho bụng chân, cơ dép tương tự.
- Kassiano 2023: 42 nữ, leg press ngang, 3×15–20RM.
- Vigotsky 2018 (Front Physiol, in 2017, online 2018-01-04).
- ACSM 2026 (Currier và cs., MSSE, 2026-04, PMID 41843416).
- Attarieh 2025: 15 nam, 10 tuần, không khác biệt.
- Larsen 2026 (cable curl): 30 ngẫu nhiên hóa, 24 hoàn thành, nam chưa tập, siêu âm cả nhóm gập khuỷu, không tách đầu cơ.
- Kobayashi 2026: 21 người, MRI. Từng cơ có khác biệt, tổng nhóm gập khuỷu thì không (P = 0,134).
- Larsen 2025 (duỗi gối): 22 nam chưa tập; thẳng đùi tăng nhiều hơn ở 40°, cơ rộng ngoài không khác.

**ACSM 2026 (`TRAINING_GENERAL_GUIDANCE`, `evidence-muscle.ts:229`)**: toàn văn PMC xác nhận các ý "high effort", "at least twice weekly" và "all major muscle groups". Thời gian mỗi lần lặp (0,5 giây so với 8 giây) và việc tập tới thất bại không ảnh hưởng nhất quán tới phì đại. Lưu ý: ACSM 2026 ghi phì đại tăng khi khối lượng cao hơn (≥10 hiệp/tuần). App không nêu con số này; đây không phải lỗi.

**StatPearls Deltoid**: Elzanie & Varacallo, bản cập nhật 2024-01-30 (PMID 30725741), khớp với ghi chú "updated 2024".

**Giải phẫu đại thể** (đối chiếu với TTUHSC muscles_alpha và kiến thức giải phẫu chuẩn):
- Điểm bám: ngực lớn phần đòn và phần ức–sườn vào mào củ lớn; lưng rộng vào rãnh gian củ; tròn lớn từ góc dưới bả vai vào mào củ bé; trám từ C7–T5; thang trên, giữa, dưới; ba phần delta và chức năng từng phần; nhị đầu đầu dài (củ trên ổ chảo) và đầu ngắn (mỏm quạ) vào lồi củ quay; cơ cánh tay; cơ cánh tay–quay; tam đầu (đầu dài từ củ dưới ổ chảo).
- Cơ thẳng bụng từ xương mu tới mỏm mũi kiếm và sụn sườn 5–7. Hướng sợi chéo ngoài ("đút tay vào túi quần"), chéo trong và ngang bụng.
- Mông lớn, mông nhỡ, mông bé; thẳng đùi (gai chậu trước dưới); cơ khép (riêng phần ngồi–lồi cầu của cơ khép lớn duỗi háng); gân kheo hai khớp và đầu ngắn; bụng chân, cơ dép; chày trước (bám chêm trong và nền xương bàn I; gấp mu, nghiêng trong).
- Delta không thuộc chóp xoay. VMO không phải đầu cơ thứ năm.

**Thẻ hướng dẫn (`exercise-instructions.ts`)**: mọi dòng `sourced` chỉ dùng nguồn ghi trong tài liệu phạm vi 2026-11-12 và không vượt quá phạm vi đã đọc. Số liệu "8 tuần, 24 người đã tập" và "9 tuần, 34 người chưa tập, cân bằng số hiệp, mông nhỡ–bé thay đổi ít" đều đúng. Các câu hướng dẫn tiếng Việt (hạ chậm, giữ gót trước chạm sàn, không ưỡn lưng dưới ở đỉnh hip thrust, tựa lưng dưới xương bả vai, khuỷu hơi gập khi fly) không có lỗi nghĩa và không đưa ra nhận định y khoa vượt phạm vi.

**Chính sách**:
- `reviewedBy: null` ở mọi bản ghi, thẻ và `sources.ts`.
- `validateSourceContext` từ chối nguồn hoặc người duyệt do client tự tạo.
- Prompt AI cấm nhận định đã xác nhận lâm sàng hay đã chứng nhận, coi hồ sơ là dữ liệu không đáng tin, và ghi rõ các giới hạn số chỉ là giới hạn lưu trữ.
- Nguồn nào cũng có `checkedAt` và mô tả phạm vi đọc (`access`); nguồn `lat` giữ đúng ngày 2026-10-19.
- `coaching.ts` và `progress.ts` không chứa nhận định y khoa. Chỉ số khối lượng ngoài (tải × lần) chỉ là phép tính, không phải nhận định về phì đại.

## Không kiểm được

- Toàn văn StatPearls (Deltoid, Latissimus Dorsi): NCBI Bookshelf trả trang xác minh. Tôi chỉ kiểm được metadata.
- Nhận định "đường lực cáp được ghép" trong Attarieh 2025: abstract không nói rõ; tôi chưa đọc toàn văn.
- Mốc tìm kiếm tài liệu "tới tháng 10/2024" của ACSM 2026: tôi chỉ đọc 100.000 ký tự đầu của bài trên PMC.
- Các trang OpenStax 11.4, 11.5, 11.6 và bảng TTUHSC vùng ngực, hông, đùi: tôi không mở lại. Phần giải phẫu được đối chiếu qua bảng muscles_alpha và kiến thức giải phẫu chuẩn.
- `CLINICAL_PT_SYSTEM` và `safetyNotes` (các rào chắn về triệu chứng và thuốc mà `proposal.ts` gọi tới) nằm ngoài phạm vi file được giao, nên tôi không đọc.
- Không có nhận định nào về thời gian nghỉ, khoảng số lần lặp hay quy tắc tiến tải trong các file thuộc phạm vi, nên không có gì để đối chiếu với Schoenfeld, Pelland hay ACSM 2009 về các mục này. Kết quả AI sinh ra trong trường `progression` và `rationale` cũng không được kiểm.
