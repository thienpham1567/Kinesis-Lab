# Rà soát nội dung · Sổ tay vận động: Mẫu chuyển động, So sánh hai bên, Kiểm soát chuyển động

Ngày rà soát: 2026-12-14. Phạm vi: các chủ đề `patterns`, `symmetry` và `control` trong `src/lib/clinical/movement-handbook.ts`, các nguồn tương ứng trong `src/lib/clinical/movement-sources.ts`, cùng các mục "Mẫu chuyển động", "Cân đối cơ thể" và "Kiểm soát chuyển động" trong `reports/Bốn nền tảng đánh giá vận động.md`. Không rà soát các chủ đề tư thế và ROM (đã giao cho người khác). Không sửa mã nguồn.

Cách kiểm: đọc abstract PubMed qua NCBI E-utilities (efetch), đọc toàn văn JSSM (Parkinson 2021) và PMC (Dorrel 2015, Cook 2014 phần 1), đọc trang WHO, và kiểm tra các URL nguồn có mở được hay không. Đây là đối chiếu với nguồn uy tín, không phải thẩm định của chuyên gia. Chưa có người duyệt độc lập (`reviewedBy: null`).

## Tóm tắt

- Số nhận định đã trích và kiểm: 31 trong sổ tay (keyPoints, parts, myths, quiz, ghi chú nguồn) và 24 con số hoặc nhận định trong báo cáo nền.
- Sổ tay rất thận trọng. Không có số liệu FMS, ngưỡng ≤14, Y-Balance, ICC hay độ nhạy/độ đặc hiệu nào hiển thị trong app; các số này chỉ có trong báo cáo nền. `grep` toàn `src/` không thấy "FMS", "Y-Balance" hay "≤14".
- Cả 4 phép tính trong sổ tay đều đúng: 12,5%, ≈7,1%, ≈11,8% và công thức LSI.
- Cả 4 câu đố đều có đáp án đúng.
- Mọi nguồn được trích đều tồn tại, và DOI/PMID/năm/tác giả khớp với nguồn.
- Siêu dữ liệu đúng chính sách: `reviewedBy: null`, `status: "limited"`, mọi nguồn đều có `checkedAt`. Các mục `authored: true` đều là ví dụ hoặc quy ước của app, không trình bày như dữ kiện khoa học.

| Mức độ | Sổ tay (app) | Báo cáo nền | Tổng |
|---|---|---|---|
| Cao | 0 | 0 | 0 |
| Trung bình | 2 | 3 | 5 |
| Thấp | 6 | 2 | 8 |
| Cần xem lại | 1 | 1 | 2 |

## Bảng lỗi

### A. Sổ tay trong app (`movement-handbook.ts`, `movement-sources.ts`)

| # | Mức độ | file:line | Nội dung hiện tại | Vấn đề | Bằng chứng | Đề xuất sửa |
|---|---|---|---|---|---|---|
| A1 | Trung bình | movement-handbook.ts:98–102 (cùng ý ở myth :151–155 và ghi chú nguồn movement-sources.ts:191) | "nhóm phân theo quan sát single-leg squat không khác nhau về sức mạnh hông" | (1) Bằng chứng một chiều: chỉ dẫn một nghiên cứu cho kết quả null. Crossley 2011 (AJSM, n=34) cho kết quả ngược: người làm tốt có lực dạng hông lớn hơn và cơ mông nhỡ khởi phát sớm hơn. (2) Hollman phân nhóm theo đánh giá tổng thể bằng mắt, và hai nhóm **cũng không khác nhau về động học gối**. Vì vậy nghiên cứu không kiểm trực tiếp giả thuyết "gối vào trong ⇒ cơ mông yếu". (3) Hollman có thấy hoạt động cơ mông lớn giảm đi kèm valgus tăng (partial r=0,35); sổ tay không nhắc. | Hollman 2014, Clin Biomech 29(4):468–74, PMID 24467971: "No differences in knee kinematics, hip strength or hip muscle recruitment occurred". Crossley 2011, AJSM 39(4):866–73, PMID 21335344: người làm tốt có "greater hip abduction torque" (https://pubmed.ncbi.nlm.nih.gov/21335344/). | Viết lại cho cân bằng, ví dụ: "Các nghiên cứu nhỏ cho kết quả không nhất quán về liên hệ giữa đánh giá squat một chân bằng mắt và sức mạnh hông (Hollman 2014: không khác; Crossley 2011: có khác). Một quan sát không đủ để kết luận cơ mông yếu ở một người." Thêm nguồn Crossley 2011 với phạm vi đọc là abstract. |
| A2 | Thấp | movement-handbook.ts:487 | "Chua 2021 báo cáo lợi thế trung bình; McKay 2024 cho thấy hiệu ứng giảm nhiều" | (1) "lợi thế trung bình" đọc được theo hai nghĩa: "tính trung bình" hoặc "mức vừa". (2) "giảm nhiều" nói nhẹ hơn thực tế. Sau hiệu chỉnh, hiệu ứng gần như bằng 0 (g 0,01–0,15) và Bayes factor nghiêng về giả thuyết không. | Chua 2021, Psychol Bull 147(6):618–645, PMID 34843301: g=0,264 (performance), 0,583 (retention), 0,584 (transfer). McKay 2024, Psychol Bull 150(11):1347–1362, PMID 39480294: "estimated mean effects were negligible: g = 0.01 (performance), g = 0.15 (retention)". | "Chua 2021 báo cáo ưu thế tính trung bình cho hướng chú ý ngoài (g≈0,26 lúc tập; ≈0,58 khi giữ/chuyển kỹ năng). McKay 2024 phân tích lại cùng dữ liệu: sau hiệu chỉnh thiên lệch công bố, hiệu ứng trung bình còn rất nhỏ hoặc không đáng kể và khác nhau nhiều giữa các nghiên cứu." |
| A3 | Thấp | movement-handbook.ts:573 | "Kết luận ưu thế trung bình chịu phản biện về thiên lệch công bố" | Cùng lỗi mơ hồ của chữ "trung bình" như A2. | Như A2. | "Ưu thế tính trung bình được báo cáo bị phản biện vì thiên lệch công bố…" |
| A4 | Thấp | movement-handbook.ts:516–517 | "“Chạm mông tới bức tường phía sau.”" | Cue được xếp vào cột "chú ý vào hiệu ứng" nhưng vẫn gọi tên một bộ phận cơ thể ("mông"). Theo định nghĩa của Chua/Wulf, hướng ngoài là chú ý vào hiệu ứng lên môi trường. Cue này là dạng lai, nên làm mờ ví dụ đối chiếu. | Định nghĩa EF/IF trong Chua 2021 (PMID 34843301): "external focus (EF, on intended movement effects) versus internal focus (IF, on movements of body parts)". | Đổi thành cue chỉ nhắc mục tiêu bên ngoài, ví dụ "Lùi về phía bức tường sau lưng cho đến khi chạm", hoặc ghi chú đây là cue lai. |
| A5 | Thấp | movement-handbook.ts:578 | "không chứng minh nó vượt trội quan trọng mọi dạng tập khác" | Câu tiếng Việt khó hiểu ("vượt trội quan trọng mọi…"). Cochrane cũng có một so sánh MCE tốt hơn "tập + tác nhân vật lý", dù bằng chứng chất lượng rất thấp đến thấp, nên chữ "mọi" hơi tuyệt đối. | Saragiotto 2016, CD012004, PMID 26742533: "MCE is not superior to other forms of exercise"; nhưng có "very low to low quality evidence that MCE has a clinically important effect compared with exercise plus EPA". | "…tổng quan không cho thấy nó tốt hơn có ý nghĩa lâm sàng so với các hình thức tập khác." |
| A6 | Thấp | movement-sources.ts:193–200 (dùng cho movement-handbook.ts:209–211) | Ghi chú phạm vi đọc: "phần thực đọc là abstract và Introduction trang 594–595" | Nhận định "chỉ số bên lớn/bên nhỏ không giữ lại bên nào mạnh hơn" có trong Parkinson, nhưng nằm ở **Discussion**, ngoài phạm vi đã ghi là đã đọc. Đây là lỗi siêu dữ liệu theo chính sách (phạm vi đọc phải khớp với nhận định), không phải lỗi nội dung. | Toàn văn JSSM https://www.jssm.org/jssm-20-594.xml-Fulltext: ý "không xác định hướng bất đối xứng" nằm ở Discussion. Phần Introduction có nêu "task-, metric- and population-specific nature of asymmetry" và độ tin cậy giữa các buổi hạn chế, nên keyPoint :204–206 và :214–216 được hỗ trợ. | Cập nhật `access` (đọc thêm Discussion, ghi ngày đọc mới), hoặc thêm Bishop 2021 (JSCR 35(3):695–701, PMID 33587548), bài cho thấy hướng bất đối xứng đổi theo test. |
| A7 | Thấp | movement-sources.ts:297–303 | title "…— quick reference guide", url `who.int/publications/i/item/9789240081789` | URL dẫn tới trang của **toàn văn guideline** (242 trang, ISBN 978‑92‑4‑008178‑9, 07/12/2023), không phải quick guide mà phạm vi đọc mô tả. | Trang WHO đã mở: https://www.who.int/publications/i/item/9789240081789 | Đổi URL sang PDF quick guide đã đọc (cùng URL tờ tóm tắt dùng ở `postureWho`), hoặc sửa tiêu đề thành guideline đầy đủ và ghi rõ chỉ đọc quick guide. |
| A8 | Thấp | movement-sources.ts:289–291 | label "Cochrane 2016" | Nhãn thiếu tác giả, không thống nhất với các nguồn khác (ví dụ "Bahr 2016", "Chua 2021"). | PMID 26742533: Saragiotto BT, Maher CG, et al. | Đổi thành "Saragiotto · Cochrane 2016". |
| A9 | Cần xem lại | movement-handbook.ts:566–567; movement-sources.ts:289–296 | "Cochrane 2016 … tìm kiếm đến 04/2015" | Nội dung đúng và đã ghi ngày tìm kiếm. Tuy nhiên bằng chứng đã khoảng 10 năm tuổi. Có tổng quan Cochrane mới hơn về tập cho đau lưng mạn (Hayden 2021, CD009790) nhưng chưa được đối chiếu. | Hayden 2021, Cochrane CD009790.pub2, PMID 34580864. | Cân nhắc thêm Hayden 2021 như bối cảnh cập nhật. Không bắt buộc, vì kết luận hiện tại không mâu thuẫn. |

### B. Báo cáo nền (`reports/Bốn nền tảng đánh giá vận động.md`)

App hiện không hiển thị các số này. Cần sửa để không chép sai sang app về sau.

| # | Mức độ | file:line | Nội dung hiện tại | Vấn đề | Bằng chứng | Đề xuất sửa |
|---|---|---|---|---|---|---|
| B1 | Trung bình | Bốn nền tảng…md:44 (và tóm tắt :3) | "ICC gộp giữa người đánh giá 0,843 và trong người đánh giá 0,869, thường được quy cho Bonazza" | Trích nhầm nguồn, đã xác nhận. 0,843/0,869 là của **Cuchna, Hoch & Hoch 2016** (Phys Ther Sport 19:57–65). Bonazza 2017 báo cáo ICC 0,81 (trong người chấm) và 0,81 (giữa người chấm), cùng OR 2,74 cho FMS ≤14. Đây chính là "mâu thuẫn trích dẫn" mà báo cáo tự nêu. | Cuchna 2016, PMID 26777566: "summary ICC of 0.843 … summary ICC of 0.869". Bonazza 2017, AJSM 45(3):725–732, PMID 27159297: "ICC … intrarater … 0.81 … interrater … 0.81"; "2.74 times … ≤14". | Ghi 0,843/0,869 cho Cuchna 2016. Ghi riêng Bonazza 2017: ICC 0,81/0,81 và OR 2,74 (KTC 95% 1,70–4,43). Bỏ câu "cần kiểm tra toàn văn". |
| B2 | Trung bình | Bốn nền tảng…md:147 | "trọng tâm chú ý bên ngoài … vượt trội … [Mạnh]" | Nhãn [Mạnh] đã lỗi thời. McKay 2024 phân tích lại chính dữ liệu của Chua 2021 bằng Bayes có mô hình thiên lệch công bố. Sau hiệu chỉnh, hiệu ứng gần bằng 0 và dữ liệu nghiêng về giả thuyết không. Báo cáo không trích McKay. Lưu ý: Chua 2021 là meta-analysis **ủng hộ** chú ý ngoài (nhóm Wulf), **không phải** bài phản biện thiên lệch công bố; bài phản biện là McKay 2024. | Chua 2021 (PMID 34843301); McKay 2024 (PMID 39480294): "Our results contradict the existing consensus…". | Đổi nhãn thành [Trung bình, đang tranh luận], thêm McKay 2024 và g sau hiệu chỉnh. Sổ tay đã xử lý đúng điểm này. |
| B3 | Trung bình | Bốn nền tảng…md:66 | "tiêu đề nghiên cứu nêu giảm nguy cơ tái chấn thương 84%" | Thiếu chi tiết then chốt: con số 84% là HR 0,16 với **p=0,075, không có ý nghĩa thống kê** (38,2% so với 5,6% tái chấn thương; n=106). Kết quả có ý nghĩa thống kê là thời điểm trở lại ≥9 tháng và lực tứ đầu đối xứng hơn. | Grindem 2016, BJSM 50(13):804–8, PMID 27162233: "38.2% … versus 5.6% … (HR 0.16, p=0.075)". | Thêm: "HR 0,16, p=0,075 (không có ý nghĩa thống kê), 106 bệnh nhân". Hạ nhãn cho riêng tiêu chí >90% xuống [Yếu–Trung bình]. |
| B4 | Thấp | Bốn nền tảng…md:66 | "EPIC dự báo đứt ACL lần hai tốt hơn LSI" | Nghiên cứu chỉ báo cáo **độ nhạy** (EPIC 0,818 so với LSI 0,273) trong mẫu nhỏ. "Dự báo tốt hơn" là nói quá. | Wellsandt 2017, JOSPT 47(5):334–8, PMID 28355978: "EPIC levels were more sensitive than LSIs". | "EPIC nhạy hơn LSI (0,82 so với 0,27) trong phát hiện người bị đứt ACL lần hai". |
| B5 | Thấp | Bốn nền tảng…md:44 | "độ nhạy 0,24, độ đặc hiệu 0,85, LR+ 1,65 … AUC 0,58" (Dorrel) | Đúng theo phần Results toàn văn (6 nghiên cứu, 1.729 trường hợp), nhưng abstract ghi khác: 7 nghiên cứu, 24,7%/85,7%, LR+ 1,7, AUC 0,587. Người đọc đối chiếu abstract có thể tưởng là sai. | PMC4622382 (Results/Table 3) và abstract PMID 26502447. | Ghi chú rằng số lấy từ Results, còn abstract báo cáo 0,247/0,857/AUC 0,587. |
| B6 | Cần xem lại | Bốn nền tảng…md:44 | Chorba: "ngưỡng ≤14" | Cook 2014 phần 1 diễn đạt kết quả Chorba là "less than 14", trong khi Kiesel dùng "14 or less". Chưa đọc bài gốc Chorba 2010 để chốt. | https://pmc.ncbi.nlm.nih.gov/articles/PMC4060319/ | Đọc bài gốc Chorba 2010 (NAJSPT) trước khi đưa ngưỡng vào app. |

## Đã xác minh đúng

**Sổ tay (app)**

- `HANDBOOK_LESSON` :64 và các mục patterns :104–106, :156–159: đúng với Bahr 2016 (BJSM 50(13):776–80, PMID 27095747). Liên hệ có ý nghĩa thống kê không đủ để dự báo cá nhân, và cần 3 bước thẩm định, trong đó có bước chứng minh can thiệp nhắm đích tốt hơn can thiệp cho tất cả.
- patterns :89–97, quiz :176–185, anatomy :189: đúng với Lorenzetti 2018 (BMC Sports Sci Med Rehabil 10:14, PMID 30026952; 21 người mới tập và 21 người có kinh nghiệm, tổng 42; đo động học và mô-men hông/gối/thắt lưng; có đính chính 2020). Độ rộng chân và góc bàn chân làm đổi mô-men.
- patterns :99–101: "41 phụ nữ hoạt động thể chất" đúng (Hollman 2014). Phần thiếu cân bằng ghi ở A1.
- symmetry :200, :204–216: đúng với Parkinson 2021 (JSSM 20:594–617, DOI 10.52082/jssm.2021.594). Bài gồm 53 bài báo và 12 chỉ số; 27/53 dùng ngưỡng 10–15%; chỉ 6/18 bài áp ngưỡng có bằng chứng bậc 1–2; khuyến nghị báo cáo dữ liệu thô; bất đối xứng phụ thuộc nhiệm vụ, chỉ số và quần thể.
- symmetry :234: công thức (lớn − nhỏ)/lớn × 100 đúng là Index‑9 (%Diff) mà Parkinson khuyến nghị cho test một chân.
- symmetry :218–221, :241, :270–273: đúng với Wellsandt 2017. Trong 70 vận động viên, 57,1% đạt LSI 90% nhưng chỉ 28,6% đạt EPIC 90%; LSI = chi ảnh hưởng/chi lành.
- Ví dụ tính toán :257–258 và quiz :290–291: 100/800 = 12,5%; 50/700 ≈ 7,14%; 20/170 ≈ 11,76%. Đều đúng.
- control :471–479 và part :565: mô tả MCE và kết luận Cochrane đúng (Saragiotto 2016, CD012004, PMID 26742533; 29 RCT, n=2.431; tìm kiếm đến 04/2015).
- control :476–483: định nghĩa chú ý trong/ngoài và việc tách performance/retention/transfer đúng với Chua 2021.
- control :491–493 và note :567: đúng với WHO 2023. "Structured exercise therapy or programmes" là khuyến nghị có điều kiện, độ chắc chắn thấp (nhãn "C, L").
- Mọi PMID/DOI/URL trong 3 chủ đề đều mở được: Parkinson PDF trả 200 application/pdf; trang Cochrane và Springer trả 200.
- Chính sách: `reviewedBy: null` ở evidence-assessment.ts:22; mọi nguồn có `checkedAt`; các mục `authored: true` chỉ là ví dụ, cue mẫu hoặc quy ước của app.

**Báo cáo nền**

- Quy tắc chấm FMS (thang 0–3, đau → 0, ghi bên thấp hơn, tối đa 21, "nghi ngờ thì chấm thấp", 3 clearing test) và tiêu chí Deep Squat/Hurdle Step/In‑Line Lunge: khớp với Cook 2014 phần 1. Chorba có OR 3,85–4,58.
- Moore 2019 (Sports Med 49(9):1449–63, PMID 31104227): 29 nghiên cứu; OR 1,03 (vận động viên trẻ), 1,80 (trưởng thành), 1,79 (nam), 1,92 (nữ, không có ý nghĩa), 5,92 (rugby). Tất cả khớp.
- Trinidad‑Fernandez 2019 (BMJ Open SEM 5:e000501, PMID 31673399): OR 1,86, I² = 70%, kết luận chưa rõ. Khớp.
- Plisky 2006 (JOSPT 36(12):911–9, PMID 17193868; SEBT, 235 cầu thủ bóng rổ trung học): chênh reach trước >4 cm → ×2,5; nữ có composite <94% → ×6,5; ICC 0,82–0,87. Khớp.
- Plisky 2021 (IJSPT, PMID 34631241): chỉ 3/13 nghiên cứu thấy liên hệ giữa bất đối xứng reach trước và chấn thương. Khớp.
- Webster & Hewett 2018 (J Orthop Res 36(10):2696–708, PMID 29737024): OR 0,50 (0,41–0,59), I² = 15%. Khớp.
- Thorborg 2017 (BJSM 51(7):562–71, PMID 28087568): FIFA 11+ IRR 0,61; FIFA 11 IRR 0,99. Khớp.
- Parkinson 2021: Bourne 2015 (bất đối xứng ≥15% → nguy cơ ×2,4) và Opar 2015 (không tăng ở 10/15/20%) được mô tả đúng.

## Không kiểm được

- Brady 2004 (các hiệu ứng nhiễu ngữ cảnh 0,38/0,57/0,19/0,50/0,10) và tổng quan Frontiers 2024 (SMD 0,54/1,28): chưa đối chiếu. Sổ tay không dùng các số này.
- Công thức có dấu của Bishop (Aspetar 2020; Bishop et al. 2018, Strength Cond J): chưa đọc nguồn gốc. Sổ tay không dùng.
- Hodges & Richardson 1996, Lederman 2010, Luomajoki 2007, McClure 2009, Revel 1991, Padua 2015 (LESS) và Krosshaug 2016 trong báo cáo nền: chưa kiểm. Sổ tay không dùng.
- Các tổng quan ổn định lõi của Smith et al. và tổng quan tập thần kinh–cơ/cảm thụ bản thể của Hübscher 2010: sổ tay không đưa nhận định nào từ các nguồn này nên chưa đối chiếu.
- Toàn văn McKay 2024 và Chua 2021: chỉ đọc abstract. Toàn văn Parkinson 2021 mới đọc khoảng 100.000/133.000 ký tự.

## Ghi chú

- Trong yêu cầu rà soát, Chua 2021 được gọi là "bài phản biện thiên lệch công bố". Thực tế Chua 2021 là meta-analysis ủng hộ chú ý ngoài, còn bài phản biện là McKay et al. 2024 (Psychol Bull). Sổ tay đã gán đúng hai nguồn này.
- Đối chiếu với nguồn và kiểm tra phần mềm không thay cho thẩm định lâm sàng. Không có chuyên gia nào duyệt nội dung này.
