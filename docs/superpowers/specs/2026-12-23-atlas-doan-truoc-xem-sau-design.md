# Atlas 3D: đoán trước, xem sau

Ngày 2026-12-23. **Trạng thái: đã duyệt 2026-12-23.**

Ký hiệu: **[Bạn]** là điều người dùng đã quyết. **[Đề xuất]** là lựa chọn của Claude, sửa được khi duyệt.

## Vì sao làm

Người dùng là Personal Trainer (PT), muốn nắm giải phẫu sâu hơn chứ không chỉ tra cứu. App đã có mô hình 3D, kiến thức có nguồn và 61 video Vietsub, nhưng chúng nằm rời nhau và chỉ để đọc.

Các tab học trước đây ("Tiến độ học", "Luyện tình huống", "Huấn luyện PT") đã bị bỏ vì **[Bạn]** "ít khi dùng tới". Khi cần xem một cơ, **[Bạn]** mở Atlas 3D trước tiên. Vì vậy việc học phải nằm ngay trong Atlas, và phải rất ngắn.

## Mục tiêu

- Chạm vào một cơ thì được tự nhớ lại một điều trước khi thấy đáp án.
- Cơ đã trả lời sẽ quay lại đúng lúc, với câu hỏi khác.
- Sau câu trả lời có nguồn, nội dung dùng khi dạy và video liên quan.
- **[Bạn]** Dùng đổi qua lại giữa điện thoại và máy tính mà lịch ôn vẫn khớp.

## Không làm trong bản này

- Tab hoặc trang mới, điểm số, chuỗi ngày, bảng thành tích, thông báo đẩy.
- Câu hỏi về thần kinh, nguyên ủy, hướng sợi. Nguyên ủy vẫn hiện trong đáp án.
- Hỏi vị trí bám chính xác trên xương. Mô hình 3D không có điểm bám được kiểm chứng, nên chỉ chấm đến mức "đúng xương nào".
- Đưa kết quả NCSF vào chung lịch này.
- AI tự sinh câu hỏi.

## Coi như thất bại nếu

- Việc tra cứu nhanh bị chậm hoặc phiền. Luôn thoát được bằng một lần chạm.
- Có đáp án sai hoặc không có nguồn.
- Máy này ghi đè làm mất kết quả của máy kia.

## Các hướng đã cân nhắc

| Hướng | Được | Mất |
|---|---|---|
| **1. Đoán trước, xem sau** ← **[Bạn] chọn** | Nằm ngay chỗ người dùng vẫn mở; mỗi lần vài giây | Phải viết và soát từng câu; thêm một bước khi mở cơ |
| 2. Phiên ôn ngắn riêng | Ôn được nhiều cơ liền nhau | Phải nhớ vào ôn, giống các tab đã bị bỏ |
| 3. Lộ trình từng cơ, bắt đầu từ video | Học có trình tự đầy đủ | Dài nhất, tách khỏi thói quen tra cứu |

Hướng 1 được chọn vì không đòi hỏi thói quen mới.

## Cách hoạt động

### Khi nào hỏi

- Khi chạm vào một cơ trên mô hình hoặc chọn nó trong "Danh mục", nếu cơ đó có trong danh sách bên dưới và chưa trả lời lần nào hoặc đã đến hạn ôn. Các lần khác hiện đủ thông tin như bây giờ.
- **[Đề xuất]** Tìm bằng ô tìm kiếm, mở từ một liên kết, hoặc đi theo các bước học của vùng thì không hỏi, vì lúc đó người mở đang cần xem ngay.
- **[Đề xuất]** Menu "Hiển thị" có thêm ô "Hỏi trước khi xem", mặc định bật, nhớ riêng trên từng máy. Tắt thì cũng ẩn dòng "Ôn lại hôm nay".
- Cơ ngoài danh sách không bao giờ bị hỏi.

### Câu hỏi

Mỗi lần một câu. Các loại xoay vòng theo thứ tự, bỏ qua loại không dùng được lúc đó. Vài cơ sâu, như ngang bụng, chỉ có câu 2 nên câu hỏi sẽ lặp lại:

1. **Bám tận ở xương nào?** Chạm vào xương trên mô hình. Cơ bám nhiều xương thì chạm đúng một trong số đó là được, bên trái hay phải đều được. Đáp án nêu đủ các xương.
2. **Làm động tác gì?** Tự nhớ, bấm "Xem đáp án", rồi tự chấm "Nhớ đúng" hoặc "Chưa đúng". **[Đề xuất]** Không dùng trắc nghiệm: cách này buộc phải tự nhớ, và tránh phương án sai vô tình lại đúng.
3. **Đâu là cơ này?** Chỉ hỏi khi ôn, vì lúc chạm vào cơ thì đã thấy nó rồi. Mô hình mở ở vùng có cơ đó, hiện đủ các lớp, nên chỉ dùng cho cơ chạm được từ ngoài.

Trong lúc hỏi:

- Câu 1: chỉ hiện xương và cơ đang hỏi, vì bình thường các cơ che mất xương.
- Tắt mọi tên trên mô hình, kể cả tên hiện khi rê chuột. Panel không hiện đáp án.
- Chọn xương hoặc cơ trong "Danh mục" cũng tính là trả lời, để dùng được bằng bàn phím và trình đọc màn hình.
- Chạm vào chỗ trống, hoặc vào chính cơ đang hỏi ở câu 1, thì không có gì xảy ra.
- Chuyển vùng, tìm kiếm, hoặc chọn thứ không thể là đáp án (ví dụ một cơ khác ở câu 1) thì câu hỏi tự đóng và không ghi kết quả.
- Trả lời hoặc bỏ qua xong, các lớp đang ẩn/hiện trở về như trước khi hỏi.

"Xem luôn" có ở mọi câu: mở thông tin ngay, không ghi kết quả, không hỏi lại cơ đó cho tới khi tải lại trang.

### Trên màn hình

Câu hỏi nằm trên mô hình, vì trên điện thoại panel ở dưới mô hình và sẽ bị khuất.

```
┌────────────────────────────────┐
│          (mô hình 3D)          │
│     chỉ xương + cơ mông nhỡ    │
│                                │
│ Cơ mông nhỡ bám tận ở xương    │
│ nào? Chạm vào xương đó.        │
│                    [Xem luôn]  │
└────────────────────────────────┘
```

Sau khi trả lời, dòng trên mô hình đổi thành kết quả và xương đúng được làm nổi:

```
✓ Đúng: xương đùi                     (hoặc)
✗ Bạn chạm xương chày. Cơ này bám ở xương đùi.
```

Panel hiện các phần theo thứ tự:

```
Cơ mông nhỡ
Bám tận: mấu chuyển lớn xương đùi… [1][2]
Khi dạy: gợi ý, và điều cần để ý của nhóm cơ
▶ Video: Cơ vùng mông — phần 1
Gặp lại: ngày mai
──────────────
(thông tin đầy đủ như hiện nay)
```

- "Khi dạy" lấy nguyên từ thẻ nhóm cơ đang có và ghi rõ là nội dung của cả nhóm. Bốn cơ chóp xoay không thuộc nhóm nào có phần này, nên không hiện, không viết thêm để lấp chỗ trống.
- Video chỉ gắn khi tiêu đề, mô tả hoặc lời thoại có nói tới cơ đó.

### Ôn lại

Khi mở Atlas mà có cơ đến hạn, một dòng hiện phía trên mô hình:

```
Ôn lại hôm nay: Cơ dưới gai · Cơ dép     [Ôn ngay] [Để sau]
```

- Tối đa ba cơ, cơ quá hạn lâu nhất trước. "Ôn ngay" hỏi lần lượt, sau mỗi câu có "Tiếp" và "Dừng".
- "Để sau" ẩn dòng này tới lần tải trang sau.
- Đúng: gặp lại sau 1, 3, 7, 14 rồi 30 ngày. Sai: ngày mai và bắt đầu lại từ đầu. Đây là khoảng cách app tự chọn, đã dùng cho NCSF, không phải con số y khoa.
- Đến hạn tính theo ngày trên máy, không theo đúng 24 giờ: trả lời tối nay thì sáng mai đã ôn được.
- Mỗi cơ có một lịch chung cho mọi loại câu hỏi.

### Đồng bộ

- **[Bạn]** Dùng lại mã riêng của Vietsub. Máy nào đã nhập mã ở trang Vietsub thì tự đồng bộ, không phải nhập lại.
- Máy chưa có mã vẫn dùng được và lưu trên trình duyệt đó. Sau câu trả lời đầu tiên có một dòng "Muốn khớp với máy khác? Nhập mã ở trang Vietsub".
- Đồng bộ khi mở Atlas và sau mỗi câu trả lời. Với từng cơ, lần trả lời mới hơn được giữ, nên hai máy không ghi đè lẫn nhau. Thời điểm trả lời ở tương lai (đồng hồ máy sai) bị kéo về giờ máy chủ.
- Mất mạng thì câu trả lời vẫn lưu trên máy và được gửi ở lần sau. Lỗi đồng bộ không bao giờ chặn việc học.
- Chỉ lưu mã cơ, số lần đúng liên tiếp, lần trả lời gần nhất và loại câu tiếp theo. Không có dữ liệu học viên.
- **[Đề xuất]** Người khác vào trang cũng thấy câu hỏi. Kết quả của họ chỉ ở trình duyệt của họ.

## Bộ cơ đầu tiên (31 mục)

Trái và phải là một mục. Các đầu hoặc phần của cùng một cơ cũng là một mục.

"Đủ nguồn": đã có nguồn cho từng ý trong app. "Cần soát": app mới có nguồn ở mức nhóm, phải đối chiếu từng ý trước khi đưa vào.

| Vùng | Cơ | Xương bám tận được chấp nhận | Nguồn |
|---|---|---|---|
| Ngực | Ngực lớn | Cánh tay | Cần soát |
| Vai | Delta | Cánh tay | Cần soát |
| Chóp xoay | Trên gai, dưới gai, dưới vai, tròn bé | Cánh tay | Đủ nguồn |
| Lưng | Lưng rộng; tròn lớn | Cánh tay | Cần soát |
| Lưng | Thang | Đòn, bả vai | Cần soát |
| Lưng | Trám (lớn, bé) | Bả vai | Cần soát |
| Lưng | Dựng sống | Không hỏi câu 1 | Cần soát |
| Tay | Nhị đầu cánh tay; cánh tay–quay | Quay | Cần soát |
| Tay | Cánh tay; tam đầu cánh tay | Trụ | Cần soát |
| Bụng | Thẳng bụng | Mỏm mũi kiếm, sụn sườn 5–7 | Cần soát |
| Bụng | Chéo bụng ngoài | Xương chậu | Đủ nguồn |
| Bụng | Chéo bụng trong; ngang bụng | Không hỏi câu 1 (bám nhiều chỗ hoặc qua cân cơ) | Đủ nguồn |
| Mông | Mông lớn; mông bé | Đùi | Cần soát |
| Mông | Mông nhỡ | Đùi | Đủ nguồn |
| Đùi | Thẳng đùi; ba cơ rộng | Bánh chè, chày | Cần soát |
| Đùi | Nhóm khép (dài, ngắn, lớn) | Đùi | Cần soát |
| Đùi | Thon; bán gân và bán màng | Chày | Cần soát |
| Đùi | Nhị đầu đùi | Mác | Cần soát |
| Cẳng chân | Bụng chân; dép | Gót | Cần soát |
| Cẳng chân | Chày trước | Chêm trong, đốt bàn I | Cần soát |

Tám mục đủ nguồn, 23 mục cần soát. Bảng cơ của đại học Texas Tech (TTUHSC), nguồn app đã dùng, có tên các cơ cần soát; phần nội dung từng dòng chưa được đọc. Cơ nào nguồn không đủ rõ hoặc mâu thuẫn thì bỏ câu đó, hoặc bỏ cả cơ khỏi bản đầu. Số cuối cùng có thể ít hơn 31, và sẽ được báo lại.

## Ràng buộc

- Theo `docs/medical-evidence-policy.md`: nguồn cho từng ý, ngày và phạm vi đã đọc, `reviewedBy: null`, không tuyên bố kiểm chứng lâm sàng. Bảng trên là điểm xuất phát để soát, không phải nguồn.
- Giữ giao diện hiện có, chữ tiếng Việt, chế độ sáng/tối, vùng chạm tối thiểu 44px.
- Không in, ghi lại hay gửi mã riêng ra ngoài. Đường đồng bộ phải kiểm tra mã và kiểm tra dữ liệu nhận vào.
- Không thêm thư viện.

## Kiểm tra trước khi coi là xong

- Test tự động: chấm đúng/sai, bám nhiều xương, trái/phải, lịch ôn, tính hạn theo ngày, gộp hai máy (gồm cả máy cũ gửi muộn), từ chối mã sai và dữ liệu hỏng.
- Test dữ liệu: mỗi mục trỏ đúng cơ và xương có trong mô hình, mỗi ý có nguồn, video có trong thư viện.
- Mở thật ở cỡ điện thoại và máy tính: từng cơ có câu 1 đều chạm được tới xương đúng; từng cơ có câu 3 đều chạm được từ ngoài.
- Hai trình duyệt cùng mã: trả lời ở máy này thì máy kia không hỏi lại.
- Các check Atlas hiện có vẫn qua, chạy `npm run design:check`.

## Để người xây quyết

Tên file, cấu trúc dữ liệu, chữ chi tiết trên nút, cách làm nổi xương, và chia việc thành mấy đợt. Gợi ý từ việc đọc code:

- Chạm mô hình và "Danh mục" đều qua `selectStructure` trong `Atlas3DExplorer.tsx`, nên hỏi và chấm ở đó. Ô tìm kiếm, liên kết và các bước học đặt lựa chọn theo đường khác, khớp với việc không hỏi ở những chỗ này. Lưu ý chọn từ "Danh mục" khi ô tìm kiếm đang có chữ cũng tính là tìm kiếm.
- `showStructureLabels` tắt được tên gắn trên mô hình. Tên khi rê chuột nằm trong `hover()` của `atlas-stage.ts` và hiện chưa tắt được.
- `nextReviewAt` trong `src/lib/learning/schedule.ts` dùng lại được để tính khoảng cách. Không dùng kho `progress-store.ts`, vì nó gắn chặt với NCSF.
- `src/app/api/vietsub/route.ts` có sẵn cách kiểm tra mã và kho riêng tư. Nên tách phần kiểm tra mã ra dùng chung, rồi thêm một đường riêng cho lịch ôn: máy gửi bản của mình, máy chủ gộp, lưu và trả về bản đã gộp.
- `trainingGroupForStructure` cho biết nhóm cơ. Chưa có liên kết từ cơ sang từng mục nhỏ hay sang video, phải khai báo cho từng cơ.

## Sau khi dùng

**[Đề xuất]** Sau khoảng bốn tuần, hỏi lại người dùng. Nếu phần lớn là bấm "Xem luôn" thì bỏ câu hỏi lần đầu, chỉ giữ phần ôn lại.
