# Rà soát nội dung 06 — Đánh giá tư thế và biên độ vận động (ROM)

Ngày rà soát: 2026-12-14. Phạm vi: `src/lib/clinical/posture-handbook.ts`, `posture-guides.ts`, `rom-norms.ts` (+ `rom-norms.check.ts`), chủ đề `rom` trong `movement-handbook.ts`, phần chữ hiển thị trong `src/components/RomAssessment.tsx`, các nguồn liên quan trong `movement-sources.ts` và `evidence-assessment.ts`. Tài liệu nền: `reports/Bốn nền tảng đánh giá vận động.md` (mục Tư thế, Thăng bằng, Biên độ vận động) và `docs/research/2026-11-10-posture-assessment-review.md`.

Không sửa mã nguồn. Đây là đối chiếu với nguồn, không phải thẩm định lâm sàng hay phê duyệt chuyên môn.

## Tóm tắt

- **Số liệu ROM trong app khớp nguồn.** 88/88 giá trị CDC trong `rom-norms.ts` khớp bảng CDC (11 động tác × 4 nhóm tuổi × 2 giới). 6/6 giá trị JTSS khớp bài gốc. Hai số nghiêng cổ 42° và xoay cổ 71° được làm tròn hợp lý từ số hai bên.
- **Các trích dẫn về tư thế trong app có thật và hỗ trợ nhận định đi kèm.** Đã kiểm 20 nguồn qua PubMed/PMC/trang nhà xuất bản. Không thấy DOI, PMID hoặc năm sai trong các file app.
- **Chính sách:** `reviewedBy: null`, `status: 'limited'`. Nguồn có `checkedAt`. Ngưỡng STEADI được nói rõ là cho người 60–94 tuổi. App không đưa ra ngưỡng tư thế "đã được thẩm định". Không thấy metadata người duyệt bị bịa.
- **Phát hiện:** 13 vấn đề. **Cao: 0 · Trung bình: 4 · Thấp: 9.**
  - Cả 4 vấn đề Trung bình nằm trong **báo cáo nền** (không hiển thị trong app): mô tả sai kết luận Swain, trích sai tổng quan UCS 2024, thiếu cảnh báo về TUG 13,5 s, gắn nhầm nhãn AAOS cho giá trị ROM thắt lưng.
  - 5 vấn đề Thấp nằm trong **app**: chủ yếu là diễn đạt chưa chính xác và một chú thích dẫn tới nguồn sai số không còn được dùng.
- Các mục được giao nhưng **không có trong file phạm vi:** kiểu tư thế Kendall, Christensen/Laird, hội chứng chéo dưới, sit-and-reach. Beighton, Berg, TUG, đứng một chân, kiểu khớp bao, Thomas test và liều kéo giãn chỉ có trong báo cáo nền, không có trong mã app.

## Bảng lỗi

| # | Mức độ | Vị trí | Nội dung hiện tại (trích ngắn) | Vấn đề | Bằng chứng | Đề xuất sửa |
|---|---|---|---|---|---|---|
| 1 | Trung bình | `reports/Bốn nền tảng đánh giá vận động.md:82` | "[Mạnh cho kết luận "không nhân quả"]" | Swain 2020 không kết luận "không có quan hệ nhân quả". Bài kết luận rằng **chưa có đồng thuận** về quan hệ nhân quả, và liên hệ thì có được ghi nhận. Thiếu đồng thuận không phải là bằng chứng phủ định. Nếu chuyển sang app như hiện viết, nhận định sẽ bị hiểu sai. (Câu trong app tại `posture-handbook.ts:25` đang đúng.) | Abstract PubMed 31451200 ("there is no consensus regarding causality… Association has been documented"): https://pubmed.ncbi.nlm.nih.gov/31451200/ ; DOI https://doi.org/10.1016/j.jbiomech.2019.08.006 | Đổi thành "[Mạnh cho kết luận: chưa đủ bằng chứng/đồng thuận về nhân quả; có liên hệ]". |
| 2 | Trung bình | `reports/…vận động.md:82` | meta-analysis 2024 kết luận "cần bằng chứng khoa học vững hơn" (PMC10832142) | Trích sai vị trí và đảo nghĩa. Cụm "requires more robust scientific evidence" nằm ở **phần Mở đầu** (lý do làm nghiên cứu). Kết luận của Sepehri 2024 lại nói bài tập **có thể hiệu quả** trong giảm đầu đưa trước, vai tròn và gù. | Abstract PubMed 38302926: https://pubmed.ncbi.nlm.nih.gov/38302926/ ; toàn văn Europe PMC (đoạn Introduction): https://www.ebi.ac.uk/europepmc/webservices/rest/PMC10832142/fullTextXML | Ghi đúng kết luận (cải thiện góc tư thế). Giới hạn nên lấy từ Khorramroo 2026 (bằng chứng về đau ở mức rất thấp), như app đang làm. |
| 3 | Trung bình | `reports/…vận động.md:88` | "TUG >13,5 giây báo hiệu nguy cơ ngã… **[Trung bình]**" | Thiếu cảnh báo chính. Tổng quan hệ thống mà chính app đang dùng (Barry 2014, `movement-sources.ts:209`) dùng mốc ≥13,5 s và thấy độ nhạy gộp 0,31, độ đặc hiệu 0,74. Bài kết luận TUG có khả năng dự báo ngã **hạn chế** và không nên dùng riêng lẻ. | Abstract PubMed 24484314: https://pubmed.ncbi.nlm.nih.gov/24484314/ ; PMC3924230 | Thêm: "Ở người cao tuổi sống tại cộng đồng, ≥13,5 s có độ nhạy thấp (0,31); không dùng riêng để xác định nguy cơ ngã (Barry 2014)". Gắn nhãn là ngưỡng quy ước. |
| 4 | Trung bình | `reports/…vận động.md:112` | "bảng kiểu AAOS ghi cổ 45/45/45/60 và thắt lưng 60/25/25 (goniometer.io)" | Nhãn sai cho phần thắt lưng. Bài JTSS 2023 (nguồn app đang dùng) ghi AAOS thắt lưng là gập 80, duỗi 25, nghiêng 35, xoay 45. Bộ 60/25/25 là kiểu giá trị AMA Guides (Cần xem lại bản AMA gốc). Trang goniometer.io được trích chỉ có giá trị cổ (AAOS) và không có số thắt lưng hay quy tắc "ba lần trong 5° hoặc 10%" (kiểm ngày 2026-12-14). | JTSS 2023, phần Discussion: https://www.jtss.org/articles/normative-values-for-cervical-and-lumbar-range-of-motion-in-healthy-young-adults/doi/jtss.galenos.2023.33042 ; trang goniometer.io: https://goniometer.io/range-of-motion | Ghi AAOS thắt lưng 80/25/35/45 theo JTSS. Tách 60/25/25 thành mục "AMA (cần đối chiếu Guides gốc)". Bỏ trích goniometer.io cho quy tắc lặp lại của AMA. |
| 5 | Thấp | `src/components/RomAssessment.tsx:350-353` | "sai số đo gối: J Knee Surg 2017" | Chú thích nguồn gợi ý rằng app đang dùng dữ liệu sai số gối. Thực tế không động tác nào có `sem` (`rom-norms.ts:44,48`), và cột kết quả luôn hiện "Chưa xác nhận quy trình để áp MDC". Người dùng có thể hiểu nhầm rằng ngưỡng MDC đã được áp dụng. | Mã: `rom-norms.ts:18-19,111-115`. Mehta 2017 chỉ đo AROM gối bằng i-Goni v1.1 trên 60 người OA/sau thay khớp: https://pubmed.ncbi.nlm.nih.gov/27894147/ | Bỏ liên kết này, hoặc đổi thành "ví dụ sai số đo gối (OA/sau thay khớp; không áp dụng cho form này)". |
| 6 | Thấp | `src/lib/clinical/posture-guides.ts:14` | "chủ yếu từ nghiên cứu cắt ngang" | Mahmoud 2019 chỉ gồm 15 nghiên cứu **cắt ngang**. Dùng "chủ yếu" làm người đọc tưởng có dữ liệu dọc. | Abstract PubMed 31773477 ("A total of 15 cross-sectional studies"): https://pubmed.ncbi.nlm.nih.gov/31773477/ | Đổi thành "toàn bộ từ 15 nghiên cứu cắt ngang". |
| 7 | Thấp | `src/lib/clinical/posture-guides.ts:40` | "do chuyên viên dẫn" | Chưa chính xác. Trong SHEAF, can thiệp do nhà vật lý trị liệu có giấy phép dẫn (5 người/1 hướng dẫn viên). Chi tiết này quan trọng khi PT so với bối cảnh của mình. | Toàn văn PMC5873977: https://pmc.ncbi.nlm.nih.gov/articles/PMC5873977/ ; abstract PubMed 28689306 ("delivered by a physical therapist") | Đổi thành "do nhà vật lý trị liệu dẫn theo nhóm". |
| 8 | Thấp | `src/lib/clinical/rom-norms.ts:103` | "(CDC; ROM thụ động / PROM, trung bình mẫu…)" | Thiếu thông tin về dụng cụ. CDC dùng **thước đo góc phổ thông**, do 9 PT đo. Form cho chọn "Ứng dụng điện thoại" hoặc "Inclinometer" nhưng vẫn so với số CDC mà không nhắc khác dụng cụ. | Abstract Soucie 2011, PMID 21070485 ("universal goniometers… passive"): https://pubmed.ncbi.nlm.nih.gov/21070485/ ; Keogh 2019 khuyên không đổi dụng cụ: https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0215806 | Thêm "thước đo góc phổ thông" vào chuỗi quần thể. Có thể hiện ghi chú khi `instrument !== "goniometer"`. |
| 9 | Thấp | `src/lib/clinical/rom-norms.ts:96` | "Trung bình mẫu người khỏe 18–29 tuổi…" | Thiếu bối cảnh mẫu. Đây là 300 sinh viên khoa Khoa học Sức khỏe, ĐH Marmara (Thổ Nhĩ Kỳ), đo ở tư thế ngồi với cổ. Gập thắt lưng của nữ cao hơn nam có ý nghĩa (p=0,043) nhưng app dùng một trung bình chung. Bài cũng tự mâu thuẫn về cách lấy giá trị (trung bình hay các lần trong 5%). | JTSS 2023, phần Methods/Results (URL như mục 4) | Thêm "sinh viên ngành sức khỏe; gập thắt lưng có khác biệt giới" vào chuỗi quần thể hoặc ghi chú nguồn. |
| 10 | Thấp | `reports/…vận động.md:118` | "(Malfait et al. 2017, PMC6744937)" | Mã PMC sai: PMC6744937 là bài Reuter & Fichthorn 2019 (PeerJ) về tỷ lệ tăng động ở sinh viên Mỹ. Nội dung ngưỡng 2017 (≥6/≥5/≥4 và quy tắc 5PQ) vẫn đúng. Không tìm thấy "tiêu chí cập nhật 2023" cho người lớn. Có meta-analysis mới (Tofts 2026) đề xuất ≥6 cho 18–25, ≥5 cho 26–65, ≥4 cho >65 tuổi. | Chuyển đổi PMC→PMID/DOI (PMC6744937 → PMID 31565567, DOI 10.7717/peerj.7625): https://pubmed.ncbi.nlm.nih.gov/31565567/ ; Tofts 2026, PMID 41399207: https://pubmed.ncbi.nlm.nih.gov/41399207/ | Thay bằng Malfait 2017, Am J Med Genet C 175(1):8–26, DOI 10.1002/ajmg.c.31552. Ghi Tofts 2026 là dữ liệu mới, chưa phải tiêu chí chẩn đoán chính thức. |
| 11 | Thấp | `reports/…vận động.md:122,126` | "MDC 6,3° và 2,72°" đặt cạnh "MDC95 ≈ 2,77 × SEM" | Không nhất quán. MDC của Mehta bằng khoảng 2,32 × SEM (6,3/2,72 và 2,72/1,18), khớp với **MDC90** (1,645×√2) chứ không phải MDC95. Abstract không nói rõ mức tin cậy; toàn văn Thieme bị chặn, nên đây là suy luận số học (Cần xem lại). | Abstract PubMed 27894147 (link ở mục 5); toàn văn: https://www.thieme-connect.de/products/ejournals/html/10.1055/s-0036-1593877 (bị chặn bot) | Ghi "MDC theo báo cáo của tác giả (có vẻ là MDC90)". Không trộn với ví dụ MDC95 9,4°. |
| 12 | Thấp | `reports/…vận động.md:88` | Số đứng một chân "**[Chưa xác minh]**" (44/32/21/9 s) | Nay đã xác minh được: các số khớp Springer 2007, Bảng 1, mắt mở, **tốt nhất trong 3 lần**, cả hai giới (44,7/32,1/21,5/9,4 s; n=549). Bài có trần 45 s. Nhãn "chưa xác minh" đã lỗi thời. Thiếu ghi chú về trần 45 s và "best of 3". | PDF Springer 2007, Bảng 1: https://geriatrictoolkit.missouri.edu/balance/Normative_Values_for_the_Unipedal_Stance_Test_Springer-JGPT.pdf | Đổi nhãn thành đã đối chiếu bảng gốc. Ghi rõ "best of 3, mắt mở, trần 45 s, n=549". |
| 13 | Thấp | `reports/…vận động.md:88` | "BBS <45… độ nhạy chỉ 53%, độ đặc hiệu 96%" (nguồn AAPM&R) | Đây là nguồn thứ cấp. Số độ nhạy 53% đến từ Bogle Thorbahn & Newton 1996: 66 cư dân cộng đồng hưu trí 69–94 tuổi, ngã tự báo cáo. Abstract chỉ ghi độ đặc hiệu "very strong"; con số 96% chưa đọc được trong abstract. | PubMed 8650273: https://pubmed.ncbi.nlm.nih.gov/8650273/ | Trích nguồn gốc và ghi quần thể (n=66, ngã tự báo cáo). Gắn nhãn là ngưỡng quy ước. |

## Đã xác minh đúng

**rom-norms.ts / RomAssessment / chủ đề `rom`**

- **CDC (88 giá trị):** tất cả số F/M của 11 động tác ở 4 nhóm tuổi (2–8, 9–19, 20–44, 45–69) khớp trang CDC Joint ROM: https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html. Giá trị trong `rom-norms.check.ts` (137,7; 11,6) cũng đúng.
- **Soucie 2011:** Haemophilia 17(3):500–7, DOI 10.1111/j.1365-2516.2010.02399.x, PMID 21070485. Có 674 người (53,6% nữ), 2–69 tuổi, 9 PT, thước đo góc phổ thông, **ROM thụ động**, đo hai bên. Khớp `movement-sources.ts` và `movement-handbook.ts:364-365` ("11 động tác / 5 khớp" đúng).
- **Quy trình CDC (tài liệu dữ liệu công khai, 5 trang):** gập mu/gập gan cổ chân đo khi "knee flexed at least 30°" ✓ (`movement-handbook.ts:318`). Duỗi gối/khuỷu thiếu được ghi số âm, quá duỗi ghi riêng. Bảng tham chiếu có giá trị dương và âm (ví dụ −0,7), nên nhãn "quá duỗi; âm = thiếu duỗi" (`rom-norms.ts:37,47`) phù hợp. Duỗi hông đo nằm nghiêng. PDF: https://stacks.cdc.gov/view/cdc/153156
- **"CI của trung bình không phải khoảng chứa 95% người khỏe"** (`movement-handbook.ts:323`): đúng. CDC công bố CI 95% của trung bình.
- **JTSS 2023** (Apti, Kuru Çolak, Akçay; J Turk Spinal Surg 34(3):113–117; DOI 10.4274/jtss.galenos.2023.33042): 300 người khỏe, 18–29 tuổi, **AROM**, thước đo góc kỹ thuật số hai tay. Gập cổ 57,7, duỗi cổ 59,1, nghiêng 42,1 (phải)/41,4 (trái), xoay 71,1/70,2, gập thắt lưng 69,9, duỗi thắt lưng 40. Các số 42°/71° trong app được ghi đúng là "số đại diện làm tròn".
- **Mehta 2017** (J Knee Surg 30(6):577–584; online 2016): SEM thước đo góc là 3,41° (gập) và 1,62° (duỗi); i-Goni là 2,72° và 1,18°; n=60 người OA/sau thay khớp; AROM. Khớp `movement-sources.ts:257-264`. App **không** áp MDC này cho form, đúng như ghi chú.
- **Keogh 2019** (PLOS ONE): 37 nghiên cứu; bài nói rõ không nên đổi giữa các dụng cụ đo. Khớp với cảnh báo đổi dụng cụ trong `RomAssessment.tsx:243-244`.
- **de Vet 2006** (HQLO 4:54): phân biệt thay đổi phát hiện được (MDC) với thay đổi quan trọng tối thiểu (MIC) ✓.
- Công thức `MDC95 = 1,96 × √2 × SEM ≈ 2,77 × SEM` (`rom-norms.ts:111`) đúng về mặt toán.

**posture-handbook.ts / posture-guides.ts**

- **Woldendorp 2022** (J Back Musculoskelet Rehabil 35(2):223–238; PMID 34366318): 41 nghiên cứu, 32 công cụ; ít dữ liệu về tính giá trị, không có dữ liệu về khả năng phát hiện thay đổi ✓ (`posture-handbook.ts:20`).
- **Swain 2020** (J Biomech 102:109312; PMID 31451200): 41 tổng quan; chưa có đồng thuận về nhân quả ✓ (`:25`).
- **Mahmoud 2019** (Curr Rev Musculoskelet Med 12(4):562–577; PMID 31773477): có liên hệ ở người trưởng thành; nghiên cứu cắt ngang; tuổi là yếu tố gây nhiễu ✓ (`:164`). Xem mục 6 về chữ "chủ yếu".
- **Warneke 2024** (Sports Med Open 10:65; PMID 38834878): 23 nghiên cứu/969 người khỏe. Kéo giãn không có hiệu quả lên tư thế. Tập sức mạnh có hiệu quả ở vùng ngực/cổ nhưng không ở vùng thắt lưng–chậu ✓ (`:35,165`; guides `:53`).
- **Khorramroo 2026** (BMC Sports Sci Med Rehabil 18:302; PMID 42210327; DOI 10.1186/s13102-026-01707-8): 28 RCT/901 người, tìm kiếm đến 11/2025. Góc tư thế cải thiện, dị biệt cao. Bằng chứng về đau ở mức GRADE "very low" ✓.
- **Seidi 2020** (Sci Rep 10:20688): 24 nam 18–28 tuổi, 8 tuần, 3 buổi/tuần khoảng 1 giờ, có giám sát, không đo đau ✓ (guides `:16,28`).
- **SHEAF / Katzman 2017** (Osteoporos Int 28:2831; PMID 28689306): 99 người ≥60 tuổi, gù ≥40° đo bằng kyphometer, 1 giờ × 3 buổi/tuần × 6 tháng. Cobb −3,0° (CI 95% −5,2 đến −0,8). Chức năng và đau không khác có ý nghĩa giữa hai nhóm ✓ (guides `:40`).
- **Brekke 2020** (EFORT Open Rev 5:37; PMID 32071772): 2 RCT/72 người và 2 nghiên cứu không ngẫu nhiên/23 người. Toàn văn xác nhận đây là "intervention studies without control" ✓. Độ chắc chắn rất thấp ✓.
- **Bell 2013** (J Athl Train 48(4):442; PMID 23724771): 32 người có valgus được kê gót sửa, 10 buổi. Gập mu **khi duỗi gối** tăng; sức mạnh hông không đổi ✓.
- **Elsayed 2023** (PMID 36988565): 40 người, 37 hoàn tất, 6 tuần; giữ 5 s, 3×10 mỗi ngày, nghỉ 1 phút; tăng mức mỗi 2 tuần. Đau và LEFS tốt hơn; navicular drop không khác giữa nhóm ✓.
- **Redmond 2008** (J Foot Ankle Res 1:6): n=619, FPI trung bình +4, "hơi sấp" là tư thế bình thường ✓.
- **Chisholm 2012** (Physiother Can 64(4):347; DOI 10.3138/ptc.2011-41): 53 người bị chấn thương/rối loạn cổ chân ✓.
- **Powden 2015** (Man Ther 20(4):524; PMID 25704110): 12 nghiên cứu. MDC trung bình 1,6 cm giữa người đo và 1,9 cm trong cùng người đo ✓ (`:121`).
- **Cooperstein & Hickey 2016** (JCCA 60(1):36): 13 bài; kappa trung bình 0,27 ở 8 bài ✓.
- **Sugavanam 2025** (Disabil Rehabil 47(7):1659; online 2024): 46 nghiên cứu, 36 vào phân tích gộp. Nghiêng chậu SMD 0,23, I² 72% ✓ ("khác biệt nhỏ, dị biệt cao").
- **Hollman 2014** (Clin Biomech 29(4):468): 41 phụ nữ hoạt động thể chất. Sức mạnh hông không khác giữa nhóm. Valgus liên quan tới mức huy động cơ mông lớn (partial r=0,35) ✓.
- **CDC STEADI 30 giây** (PDF 2017): ghế 17" không tay vịn; tay bắt chéo ở cổ tay đặt lên vai đối bên; phải dùng tay thì dừng và ghi 0; quá nửa đường đứng lên lúc hết giờ được tính; bảng cho 60–94 tuổi ✓ (`:106-108`). 17 inch ≈ 43,2 cm đúng.

**Báo cáo nền:**

- Ngưỡng Beighton 2017 (≥6/≥5/≥4 và quy tắc 5PQ) có nội dung đúng.
- Số đứng một chân khớp Springer 2007 (xem mục 12).
- Độ nhạy 53% của BBS<45 có trong Bogle Thorbahn 1996.
- Số Mahmoud MD 4,84 (CI 0,14–9,54) khớp abstract.
- Nhận xét "CDC thấp hơn AAOS": duỗi hông người lớn ≈17–18° so với AAOS 30°, gập mu ≈12–14° so với 20°. Khớp bảng CDC; lưu ý CDC đo gập mu khi gối gập.

**Chính sách:**

- `evidence-assessment.ts:6,22-23`: `reviewedBy: null`, `status: 'limited'`.
- Nguồn có `checkedAt` và phạm vi đọc.
- App không có huy hiệu "chờ chuyên gia duyệt".
- Ngưỡng 10 cm knee-to-wall được nói rõ là không do nguồn xác lập.
- MDC và bảng STEADI không bị trình bày thành ngưỡng chẩn đoán.

## Không kiểm được / Cần xem lại

- **Mahmoud 2019, phân nhóm:** báo cáo nền nói "gộp mọi lứa tuổi không khác biệt; chỉ người trưởng thành khác 4,84°". Abstract chỉ ghi "overall MD 4,84… contrary to adolescent". Toàn văn PMC/Springer bị chặn, nên chưa xác nhận được kết quả gộp mọi lứa tuổi.
- **Bell 2013:** thành phần "nhiệm vụ thăng bằng/squat" trong `posture-guides.ts:67` không có trong abstract (abstract chỉ nói sức mạnh/linh hoạt hông–cổ chân). Không lấy được toàn văn.
- **Mehta 2017:** công thức MDC (90 hay 95) chưa đọc được trong toàn văn (Thieme chặn).
- **Keogh 2019:** ICC từng khớp (xoay thân 0,07, xoay cổ 0,53; vai 0,28–0,99) nằm trong Bảng 3 nhưng chưa đọc được.
- **AMA Guides:** giá trị thắt lưng 60/25/25 và quy tắc "3 lần trong 5° hoặc 10%" chưa đọc được từ bản gốc.
- **Chỉ có trong báo cáo nền, chưa đối chiếu ở lượt này:**
  - Kiểu khớp bao (Cyriax/Magee), Bijl 1998, IJPOT 13,3%
  - Knutson 2005 về chênh lệch chiều dài chân
  - SRS 2013 / AAFP 2001 về scoliometer
  - GIRD (Manske/Wilk; Burkhart)
  - Thomas cải biên, AKE 90-90, knee-to-wall (Bennell/Grafton)
  - Rowe 2000 (gối 110°), Gates 2016, liều kéo giãn ACSM 2021, Behm 2016
  - ROM theo bước đi bằng video/markerless
  - Nhóm này **không** hiển thị trong app. Cần đối chiếu nếu đưa vào sản phẩm.
- **Không có trong các file phạm vi** (không đánh giá): kiểu tư thế Kendall, Christensen/Laird, hội chứng chéo dưới, sit-and-reach, các mốc Berg/TUG/đứng một chân trong app.

Nguồn tra cứu chính: PubMed E-utilities (abstract theo PMID), bảng chuyển đổi PMC ID, Europe PMC full text (Sepehri 2024, Brekke 2020, Khorramroo 2026), CDC archive và CDC Stacks, JTSS (HTML nhà xuất bản), PDF STEADI và PDF Springer 2007.
