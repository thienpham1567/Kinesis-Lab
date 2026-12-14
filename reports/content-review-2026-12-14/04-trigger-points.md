# Rà soát nội dung y khoa: Điểm kích hoạt cơ (trigger points)

Ngày rà soát: 2026-12-14. Người rà soát: tác tử kiểm chứng tự động (không phải chuyên gia lâm sàng; `reviewedBy` trong code vẫn phải giữ `null`).

Phạm vi:
- Dữ liệu: `src/lib/clinical/trigger-point-atlas.ts` (1.517 dòng) và `src/lib/clinical/evidence-trigger.ts` (142 dòng).
- Chỉ xem để hiểu bối cảnh giao diện: `src/components/TriggerPointExplorer.tsx` và `src/components/TriggerPainLocator.tsx`.
- Đối chiếu với `docs/medical-evidence-policy.md` và mục Medical accuracy trong `AGENTS.md`.

Cách kiểm:
- Toàn bộ 16 PMID được kiểm bằng PubMed E-utilities (esummary/efetch). Đã đọc abstract của 12 bài.
- PMC ID được chuyển sang PMID bằng PMC ID Converter.
- Đã tải PDF CPG Koc 2023 và tìm trong toàn văn.
- Đã đọc trực tiếp các trang NHS Chest pain, Shoulder pain, DVT, Back pain, Headaches, Stomach ache, cùng trang NBT về hội chứng chùm đuôi ngựa, NCCIH Massage và AHA Heart attack warning signs.
- Ngày truy cập của tất cả nguồn: 2026-12-14.

## Tóm tắt

Nhìn chung phần này **rất thận trọng** và phù hợp với bằng chứng.
- Ứng dụng không trình bày bản đồ đau lan như công cụ chẩn đoán. Tọa độ điểm và vùng đau lan cũ được giữ trong dữ liệu nhưng **không hiển thị**: `nodes` và `referredPain` không có nơi nào dùng ngoài file.
- Ứng dụng nói rõ độ tin cậy của sờ nắn còn thấp, và Delphi chỉ là đồng thuận, không phải nghiên cứu độ chính xác chẩn đoán.
- Ứng dụng không hướng dẫn ấn sâu và không đưa ra liều áp lực.
- Mọi nguồn đều có `checkedAt`, `access` và `reviewedBy: null`. Không thấy siêu dữ liệu người duyệt bịa đặt.

Vấn đề chính nằm ở **ngưỡng chuyển cấp cứu cho đau ngực**, đúng chỗ đau lan từ cơ dễ nhầm nhất với đau do tim:
- Ứng dụng chỉ coi là cấp cứu khi đau ngực *kèm* khó thở hoặc toát mồ hôi.
- NHS và AHA coi đau ngực không hết, hoặc đau lan tay/cổ/hàm/lưng, là cấp cứu ngay cả khi không khó thở.

| Mức | Số lỗi |
|---|---|
| Cao | 2 |
| Trung bình | 2 |
| Thấp | 5 |
| Cần xem lại | 5 mục |

Số trích dẫn đã kiểm: 16/16 PMID tồn tại, và tác giả, năm, tên bài khớp. 2/2 PMC ID khớp. Các khẳng định cụ thể đã kiểm đều được nguồn hỗ trợ (chi tiết ở mục "Đã xác minh đúng").

## Bảng lỗi

| # | Mức | File:dòng | Nội dung hiện tại (trích ngắn) | Vấn đề | Bằng chứng | Đề xuất sửa |
|---|---|---|---|---|---|---|
| 1 | **Cao** | `trigger-point-atlas.ts:273`, `:378`, `:577`, `:684`, `:789`; `:1338` (vùng trước vai), `:1378` (giữa hai bả vai) | "Đau ngực mới kèm khó thở/toát mồ hôi: cấp cứu." | Điều kiện cấp cứu viết theo kiểu *phải kèm* triệu chứng khác, nên hẹp hơn nguồn. Đau ngực không hết, đau kiểu bóp/đè, hoặc đau lan tay, cổ, hàm, bụng, lưng đều là tiêu chí gọi cấp cứu **riêng lẻ**. Các vùng "trước vai" và "giữa hai bả vai" (nơi đau tim hoặc động mạch chủ có thể lan tới) không nhắc nguyên nhân tim mạch. Module này hướng người dùng nghĩ đến nguồn đau ở cơ cho đúng các vùng đó, nên nguy cơ trì hoãn cấp cứu là thật. | NHS Chest pain, mục "Call 999 if": đau ngực đột ngột không hết; đau lan tay trái/phải, cổ, hàm, bụng, lưng; *hoặc* kèm vã mồ hôi, buồn nôn, choáng, khó thở. https://www.nhs.uk/symptoms/chest-pain/ — AHA: khó chịu ở một hoặc hai tay, lưng, cổ, hàm, bụng; khó thở "with or without chest discomfort". https://www.heart.org/en/health-topics/heart-attack/warning-signs-of-a-heart-attack — NHS Back pain: đau lưng kèm "chest pain" → gọi 999. https://www.nhs.uk/conditions/back-pain/ | Dùng một câu cảnh báo chung, đặt ở tất cả các dòng trên: "Đau/khó chịu ngực đột ngột không hết, cảm giác bóp/đè/nóng rát, **hoặc** lan tới tay, cổ, hàm, bụng, lưng, **hoặc** kèm vã mồ hôi/buồn nôn/choáng/khó thở: gọi cấp cứu ngay; không thử massage." Thêm câu này vào `victimLabel` ở `:1338` và `:1378`. Cập nhật `supportedClaims` ở `evidence-trigger.ts:93` và `:134` cho khớp. |
| 2 | **Cao** | `trigger-point-atlas.ts:1382` | "đau ngực/sườn kèm khó thở cần đánh giá khẩn." | "Khẩn" (urgent, tức khám trong ngày hoặc gọi 111) thấp hơn một bậc so với nguồn. Câu này cũng mâu thuẫn với `evidence-trigger.ts:93`, nơi viết "cần đánh giá cấp cứu". Đây là xếp loại thấp hơn mức cần thiết cho một tổ hợp triệu chứng mà nguồn xếp vào cấp cứu. | NHS Chest pain: đau ngực kèm khó thở → Call 999. AHA: khó thở là dấu hiệu cảnh báo nhồi máu. (URL như dòng 1) | Đổi thành "…kèm khó thở: **cấp cứu** (gọi 115)". Kiểm tra lại các chỗ khác dùng chữ "khẩn" cho tổ hợp triệu chứng cấp cứu. |
| 3 | Trung bình | `trigger-point-atlas.ts:273`, `:882`, `:990`, `:1103`–`:1104` | "Đau lưng kèm bí tiểu mới, thay đổi cảm giác yên ngựa…: cấp cứu." | Danh sách dấu hiệu cấp cứu cho đau lưng/đau lan chân còn thiếu ba nhóm: (a) đau/tê/yếu **cả hai chân**; (b) thay đổi chức năng tình dục; (c) đau lưng kèm đau ngực. Dòng `:1104` chỉ xếp "tê/yếu mới hoặc tăng" vào mức "đánh giá lâm sàng". Đây là khoảng trống đáng kể khi đau mông/đau lan chân có thể bị quy cho piriformis. | NHS Back pain, mục 999: "pain, tingling, weakness or numbness in both legs", thay đổi cảm giác tình dục, "chest pain". https://www.nhs.uk/conditions/back-pain/ — North Bristol NHS (CES): đau lưng và chân nặng hoặc tăng, có hoặc không yếu/tê; mất cảm giác/chức năng tình dục. https://www.nbt.nhs.uk/our-services/a-z-services/neurosurgery/neurosurgery-patient-information/same-day-emergency-clinic-sdec-cauda-equina-syndrome-sec | Thêm vào cả bốn chỗ: "tê/yếu/đau cả hai chân, hoặc thay đổi cảm giác/chức năng tình dục: cấp cứu". Ở `:1104`, tách "yếu tăng nhanh" thành mức khám khẩn. |
| 4 | Trung bình | `trigger-point-atlas.ts:1202`–`:1205` (TFL & rộng ngoài: `contraindications`); `:1189`–`:1191` (gợi ý lăn đùi) | Chỉ có dấu hiệu nặng ở gối: "Gối sưng nhiều, khóa/kẹt…" | Mục này gợi ý lăn mô đùi nhưng không cảnh báo DVT, dù huyết khối tĩnh mạch sâu thường gây đau ở bắp chân **hoặc đùi**. Mục bắp chân có cảnh báo DVT (`:1315`), mục đùi thì không. | NHS DVT: "throbbing pain in 1 leg… usually in the calf or thigh"; nghĩ tới DVT → khám khẩn; kèm khó thở/đau ngực → 999. https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/ — NCCIH: đã có báo cáo hiếm về cục máu đông liên quan massage. https://www.nccih.nih.gov/health/massage-therapy-what-you-need-to-know | Thêm vào `:1202`: "Đau/sưng một chân (đùi hoặc bắp chân) chưa rõ nguyên nhân: khám khẩn, không lăn/massage; kèm khó thở/đau ngực: cấp cứu. [NHS DVT]". Thêm `S.dvt` vào `TRIGGER_POINT_EVIDENCE.tfl_vastus_lateralis` (`evidence-trigger.ts:112`). |
| 5 | Thấp | `trigger-point-atlas.ts:217`–`:219` | "Cảm giác lan hoặc tái hiện triệu chứng quen thuộc" | Tiêu chí thứ ba trong Delphi là **đau lan**, có thể gồm các cảm giác khác ngoài đau. "Tái hiện triệu chứng và nhận ra cơn đau quen thuộc" là tiêu chí **phân biệt điểm hoạt động (active) với tiềm ẩn (latent)**, không thuộc cụm tiêu chí chẩn đoán. Gộp hai ý này làm lệch định nghĩa. | Abstract Delphi 2018 (PMID 29025044): cụm 3 tiêu chí là taut band, hypersensitive spot, referred pain; khác biệt active/latent nằm ở việc tái hiện và nhận ra triệu chứng. https://pubmed.ncbi.nlm.nih.gov/29025044/ — Shah 2015 (PMC4508225) cũng mô tả active TrP qua việc tái hiện triệu chứng. | Đổi tên tiêu chí thành "Đau/cảm giác lan (referred sensation)". Chuyển ý "tái hiện triệu chứng quen thuộc" sang mục differentials "active" (đã có ở `:261`). |
| 6 | Thấp | `trigger-point-atlas.ts:204` (`hypothesis`); `evidence-trigger.ts:126`–`:139` | "Đây là mô hình nghiên cứu…" | Ứng dụng mô tả giả thuyết tích hợp là "mô hình nghiên cứu" nhưng không cho biết chính **khái niệm TrP và hội chứng đau cân cơ (MPS)** vẫn đang bị phản biện. Danh sách nguồn cũng không có các tổng quan độ tin cậy chủ chốt. Nội dung hiện tại đã thận trọng, nên chưa sai về thực chất. | Quintner, Bove & Cohen 2015, *Rheumatology* 54:392 (PMID 25477053): cho rằng thuyết MPS do TrP thiếu giá trị ngoài, dù không phủ nhận hiện tượng lâm sàng. https://pubmed.ncbi.nlm.nih.gov/25477053/ — Lucas et al. 2009, *Clin J Pain* 25:80 (PMID 19158550): khám thực thể chưa thể khuyến nghị như một test đáng tin cậy. https://pubmed.ncbi.nlm.nih.gov/19158550/ | Thêm một câu: "Khái niệm TrP còn tranh luận; có tác giả cho rằng thuyết MPS do TrP chưa có cơ sở vững [Quintner 2015]; độ tin cậy khám chưa được xác lập [Lucas 2009]." Thêm hai nguồn này với `checkedAt` và `access` thực tế. |
| 7 | Thấp | `trigger-point-atlas.ts:859` | "…nghiêng bên cột sống…[OpenStax §11.4; NICE NG59]" | Nguồn được gắn không khớp với khẳng định. NICE NG59 là hướng dẫn xử trí đau lưng, không mô tả chức năng cơ vuông thắt lưng (QL). Phạm vi đã đọc của OpenStax §11.4 (`evidence-trigger.ts:49`) chỉ có câu về thành bụng sau, không có chức năng nghiêng bên. | Ghi chú phạm vi đọc trong `evidence-trigger.ts:42` và `:49`. Trang khuyến nghị NICE NG59 (https://www.nice.org.uk/guidance/ng59/chapter/Recommendations) chỉ nói về đánh giá và xử trí. | Bỏ NICE NG59 khỏi câu giải phẫu. Bổ sung nguồn giải phẫu có nói chức năng QL (ví dụ StatPearls, mục Quadratus Lumborum), hoặc rút câu xuống phần đã có nguồn. |
| 8 | Thấp | `evidence-trigger.ts:38`; `trigger-point-atlas.ts:1426` | "Is the Straight Leg Raise Suitable…(2023)"; "[SLR diagnostic study 2023]" | Trích dẫn thiếu tác giả, nên khó truy và không cùng định dạng với các nguồn khác. | PubMed 38132028: Montaner-Cuello A, Bueno-Gracia E, … 2023, *Healthcare (Basel)* 11(24):3138, n=142, độ nhạy 89%, độ đặc hiệu 25%. https://pubmed.ncbi.nlm.nih.gov/38132028/ — PMC10742430. | Đổi tiêu đề thành "Montaner-Cuello et al. (2023)…" và nhãn trong ngoặc thành "[Montaner-Cuello 2023]". |
| 9 | Thấp | `trigger-point-atlas.ts:463` | "Tê/ yếu lan tay…" | Lỗi khoảng trắng. Không ảnh hưởng nghĩa. | — | "Tê/yếu lan tay". |

## Đã xác minh đúng

Trích dẫn: tất cả PMID và PMC ID dưới đây đều tồn tại, và tác giả, năm, tên bài khớp.

- **Delphi 2018** (PMID 29025044, *Pain Med* 19:142).
  - 60 chuyên gia; cụm 3 tiêu chí taut band, điểm nhạy, đau lan.
  - Đau lan có thể gồm các cảm giác khác ngoài đau.
  - "Không kỳ vọng vị trí cố định" khớp với câu "No specific location… should be expected".
  - Đây là đồng thuận chuyên gia, không phải nghiên cứu độ chính xác.
  - Khớp với `atlas:205–225` và `evidence-trigger.ts:129`.
- **Shah 2008** (PMID 18164325): 9 tình nguyện viên; cơ bụng chân (gastrocnemius) được dùng làm vị trí xa không liên quan; khác biệt hóa học tính theo nhóm. Khớp `:204` và `evidence-trigger.ts:26`.
- **Shah 2015** (PMC4508225 = PMID 25724849, *PM&R*): tổng quan tường thuật. Đúng.
- **Myburgh 2008** (PMID 18503816): chất lượng nghiên cứu nhìn chung kém. Chỉ ba dấu hiệu có tính tái lập: tenderness ở cơ thang, đau lan ở glute med và ở QL. Khớp với câu "tái lập thay đổi theo dấu hiệu và cơ".
- **Nolet 2021** (PMID 34446040, *Chiropr Man Therap*): độ tin cậy sờ mô mềm không nhất quán; giá trị lâm sàng không chắc chắn. Đúng.
- **Fernández-de-las-Peñas 2007** (PMID 21882489, *Man Ther* 12:29): 20/20 người. Khác biệt phân bố có ý nghĩa cho mọi cơ "except for both levator scapulae". Khẳng định ở `:398` và `evidence-trigger.ts:76` **đúng**.
- **Hidalgo-Lozano 2010** (PMID 20186400): 12/10 người.
  - Các cơ được khảo sát: nâng vai, trên gai, dưới gai, dưới vai, ngực lớn, nhị đầu.
  - Vì vậy các câu "không khảo sát teres minor", "không khảo sát pec minor" và "không có lats/serratus" đều **đúng**.
  - Dưới gai có TrP hoạt động ở 42% người bệnh.
- **Bron 2011** (PMID 21261971; *BMC Medicine*, không phải *BMC Musculoskelet Disord*): điều trị tổng hợp 12 tuần so với nhóm chờ. Đúng.
- **Borstad & Ludewig 2005** (PMID 15901124): 50 người không đau vai. Đúng.
- **Iglesias-González 2013** (PMID 23947760): 42/42 người.
  - Cơ được khảo sát: QL, iliocostalis, psoas, piriformis, glute min, glute med; không có iliacus.
  - TrP hoạt động gặp nhiều nhất ở QL, iliocostalis và glute med.
  - Câu "QL là một trong các cơ thường gặp" **đúng**.
- **Hopayian 2010** (PMID 20596735), **Martin 2015** (PMID 27011826), **Behm & Wilke 2019** (PMID 31256353), **Cheatham 2015** (PMID 26618062), **Chang 2015** (PMID 25212519, *Phys Ther*): tồn tại và khớp tiêu đề.
- **Montaner-Cuello 2023** (PMID 38132028): n=142, chuẩn tham chiếu là điện chẩn, "limited validity". Khớp nội dung; chỉ thiếu tên tác giả (lỗi #8).
- **Schmid 2023 NeuPSIG** (PMC10348639 = PMID 37235637, *Pain*). Đúng.
- **Neal 2024** (PMID 39401870): "Knee-targeted ± hip-targeted exercise therapy underpinned by education" là can thiệp chính. Khớp `:1131` và `evidence-trigger.ts:113`.
- **Koc 2023 CPG gót chân** (PDF đọc 2026-12-14): RCT Lilly et al. (tham chiếu 47) so sánh trị liệu MTrP + siêu âm + giãn (n=21) với siêu âm + giãn (n=21). Khớp `evidence-trigger.ts:119` và `:1220`.
  - Ghi chú: CPG còn khuyến nghị dry needling vào MTrP ở bắp chân (mức B). Ứng dụng không nêu, và đó là thủ thuật ngoài phạm vi PT, nên hợp lý.
- **NCCIH Massage**: có báo cáo hiếm về cục máu đông, tổn thương thần kinh, gãy xương; không dùng massage để trì hoãn khám. Đúng.
- **NHS Shoulder pain**: tê bì kéo dài, mất cảm giác, tay nóng/lạnh → khám khẩn. Đúng (`evidence-trigger.ts:137`).
- **NHS Headaches**: đau đầu đột ngột cực kỳ dữ dội hoặc kèm yếu/tê → 999; đau đầu kèm đau hàm khi ăn hoặc da đầu đau → khám khẩn. Đúng (`:377`, `:1358`).
- **NHS Stomach ache**: đau bụng đột ngột và nặng → 999. Đúng (`:989`, `:1478`).
- **NHS DVT**: đau/sưng một chân → khám khẩn; kèm khó thở/đau ngực → 999. Đúng (`:273`, `:1315`, `:1466`). Câu "không cần đủ đỏ/nóng" (`:1284`) phù hợp.
- **NBT, hội chứng chùm đuôi ngựa (CES)**: bí tiểu mới và thay đổi cảm giác vùng yên ngựa được liệt kê. Đúng, nhưng danh sách trong ứng dụng chưa đủ (lỗi #3).
- **StatPearls Psoas Major** (NBK535418, PMID 30571039): tồn tại; mô tả liên quan đám rối thắt lưng.
- **Chính sách**:
  - Mọi `TriggerEvidenceSource` có `checkedAt` (2026-10-22) và `access` mô tả trung thực.
  - `reviewedBy: null` và `status: "limited"` ở mọi bản ghi.
  - Không có huy hiệu "chờ chuyên gia duyệt".
  - Travell và Janda được ghi rõ là chưa đọc, không dùng làm bằng chứng.
- **Không phóng đại giá trị chẩn đoán**:
  - Bản đồ, tọa độ và đau lan cũ đã bị ẩn.
  - Giao diện nhắc lại nhiều lần rằng đau khi sờ không xác nhận nguồn đau.
  - Ứng dụng có cảnh báo về bệnh rễ thần kinh (SLR âm tính không loại trừ; đau ngoài khoanh da vẫn có thể do rễ), DVT ở bắp chân, chùm đuôi ngựa, đau bụng cấp và động mạch thái dương.

## Không kiểm được / Cần xem lại

- **Cần xem lại**, nhóm đau cổ và cơ thang trên (`:377`): chưa nêu "đau đầu kèm sốt cao, cứng cổ hoặc sợ ánh sáng" là tiêu chí 999 trong NHS Headaches. Mới có một nguồn (NHS Headaches); nên đối chiếu thêm nguồn về viêm màng não trước khi bổ sung.
- **Cần xem lại**, Chang 2015: abstract ghi kết quả điện chẩn "ultimately led to a different diagnosis". Khẳng định chung "có báo cáo tổn thương thần kinh sau massage" vẫn được NCCIH hỗ trợ, nhưng nên đọc toàn văn để xác nhận chẩn đoán cuối cùng trước khi tiếp tục dùng như ví dụ.
- **Cần xem lại**: nghiên cứu cổ 2007 và nghiên cứu vai 2010 xác định TrP bằng cách gây đáp ứng giật cục bộ (local twitch response) qua sờ búng (snapping palpation). Ứng dụng khuyên không làm việc này. Đây không phải lỗi, nhưng khi trích số liệu tỷ lệ nên ghi rằng tiêu chí khám trong các nghiên cứu đó khác với hướng dẫn của ứng dụng.
- **Không kiểm được**: các nhãn mục trong CPG Koc 2023 ("CPG4", "CPG7", "CPG9–10", trang "CPG28"). Chỉ xác minh được nội dung RCT 21/21 và tham chiếu 47.
- **Không kiểm được**: ISBN và năm trong `TEXTBOOK_TRAVELL` (`:189`–`:193`, ghi "3rd ed. (2019)", URL LWW 9781451119237). Không có nơi nào hiển thị trong giao diện và đã ghi rõ là không dùng làm bằng chứng. Ngoài ra không truy cập được trang trực tiếp của NICE NG59 (403) và trang StatPearls trên NCBI (bị chặn bằng captcha). Đã dựa vào bản ghi PubMed và trang chỉ mục.

## Nguồn đã dùng (truy cập 2026-12-14)

- PubMed E-utilities cho các PMID: 29025044, 18164325, 18503816, 34446040, 31256353, 26618062, 21882489, 20186400, 21261971, 15901124, 23947760, 20596735, 27011826, 38132028, 39401870, 25212519, 37235637, 25724849, 25477053, 19158550.
- Koc et al. 2023, CPG Heel Pain (PDF): https://www.orthopt.org/uploads/content_files/files/koc_et_al_2023_heel_pain_plantar_fasciitis_revision_2023.pdf
- NHS: https://www.nhs.uk/symptoms/chest-pain/ · https://www.nhs.uk/symptoms/shoulder-pain/ · https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/ · https://www.nhs.uk/conditions/back-pain/ · https://www.nhs.uk/symptoms/headaches/ · https://www.nhs.uk/symptoms/stomach-ache/
- North Bristol NHS (CES): https://www.nbt.nhs.uk/our-services/a-z-services/neurosurgery/neurosurgery-patient-information/same-day-emergency-clinic-sdec-cauda-equina-syndrome-sec
- NCCIH: https://www.nccih.nih.gov/health/massage-therapy-what-you-need-to-know
- AHA: https://www.heart.org/en/health-topics/heart-attack/warning-signs-of-a-heart-attack
