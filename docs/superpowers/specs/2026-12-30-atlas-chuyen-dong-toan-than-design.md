# Atlas 3D: chuyển động ngay trên mô hình toàn thân

Ngày 2026-12-30. **Trạng thái: đã duyệt 2026-12-30.** Nối tiếp [bản khuỷu](2026-12-24-atlas-chuyen-dong-khuyu-design.md).

Ký hiệu: **[Bạn]** là điều người dùng đã quyết. **[Đề xuất]** là lựa chọn của Claude, sửa được khi duyệt. **[Đã đo]** là số đo ngày 2026-12-30 trên file đang dùng.

## Vì sao làm

Chuyển động hiện chỉ có ở khuỷu và nằm trong một khung riêng: cánh tay tách khỏi người, chỉ có 8 cơ (tính cả từng đầu cơ). **[Bạn]** muốn có chuyển động cho cả người, ngay trên mô hình 3D hiện tại. Mục đích vẫn là để Personal Trainer hiểu cơ nào ngắn lại, cơ nào dài ra khi một khớp cử động **[Đề xuất]**.

## Mục tiêu

- Trong Atlas 3D, chọn một khớp, kéo thanh trượt và thấy khớp đó cử động trên chính mô hình đang xem.
- Mọi thứ thuộc phần chi đang di chuyển đều đi theo: xương, cơ, gân, dây chằng, bao khớp. Không có gì bị bỏ lại hoặc lơ lửng.
- Mỗi khớp nâng chất lượng được mà không phải sửa phần web.

## Không làm

- Mặt, thanh quản, sàn chậu, từng ngón tay và ngón chân.
- Bài tập, đi, chạy, tạ, người thật, xuất video.
- Nhiều khớp gập cùng lúc. Mỗi lần một khớp; đổi khớp thì khớp cũ trở về tư thế gốc.
- Lực, phần trăm kích hoạt, số độ, tầm vận động của cá nhân.

## Coi như thất bại nếu

- Có phần nào rời khỏi cơ thể, cơ bẹp hoặc xoắn như dây ở khớp, xương xuyên ra ngoài cơ.
- Atlas mở chậm hơn khi chưa bấm Chuyển động.
- Người xem tưởng khớp mức nhẹ đã được làm kỹ như khớp mức kỹ, hoặc tưởng minh hoạ là số đo.

## Các hướng đã cân nhắc

| Hướng | Được | Mất |
|---|---|---|
| 1. Cả người cùng lúc, cách nhẹ | Mọi khớp chính sớm cử động | Cơ phình và trượt kém thật |
| 2. Mô phỏng từng khớp như khuỷu | Giống thật nhất | Rất lâu; riêng khuỷu đã qua bốn phiên bản |
| **3. Kết hợp** ← **[Bạn] chọn** | Cả người sớm cử động, chất lượng tăng dần | Lúc đầu các khớp đẹp không đều |

## Người dùng thấy gì [Đề xuất]

```
┌───────────────────────────────────────────┐
│ [Chuyển động ✓]   Khớp: Khuỷu ▾  Trái|Phải │
│                                           │
│        (mô hình đang xem, vẫn xoay,       │
│         phóng, chọn cơ như thường)        │
│                                           │
│ ■ Ngắn lại: …          ■ Dài ra: …        │
│  ▶  Duỗi ●──────────────○ Gập   0,5×      │
│  Mức nhẹ · Nguồn và giới hạn              │
└───────────────────────────────────────────┘
```

1. Nút **Chuyển động** nằm cùng thanh công cụ của khung 3D. Bấm vào thì hiện chọn khớp, chọn bên và thanh trượt. Tắt đi thì mô hình trở về tư thế gốc, góc nhìn giữ nguyên.
2. Danh sách chỉ có những khớp đã làm và nằm trọn trong vùng đang xem. Đang chọn một cơ thì khớp của cơ đó được chọn sẵn.
3. Bật lên thì máy quay đưa khớp vào giữa khung; phần còn lại của cơ thể vẫn ở đó. Các lớp đang ẩn hay hiện được giữ nguyên.
4. Cơ ngắn lại và cơ dài ra có hai màu, luôn kèm chữ, đổi theo chiều đang kéo. Cơ chưa có nguồn về vai trò ở khớp đó vẫn di chuyển nhưng giữ màu thường.
5. Mỗi khớp ghi rõ **Mức kỹ** hoặc **Mức nhẹ**, kèm một câu: "Mức nhẹ: cơ đi theo xương và phình ước lượng, chưa mô phỏng cơ trượt và tì lên nhau."
6. Nút "Xem chuyển động" ở thẻ cơ vẫn còn, vẫn hỏi trước "ngắn lại hay dài ra?", nhưng mở ngay trên mô hình chính. Khung khuỷu riêng được gỡ khi bản mới chạy tốt.
7. Khi câu "Đoán trước, xem sau" đang mở thì không bật được Chuyển động, để không lộ đáp án. Xem độ dày và so sánh chất liệu tạm tắt trong lúc chuyển động.
8. Giảm chuyển động: không tự chạy, vẫn kéo được. Bàn phím và trình đọc màn hình dùng được như bản khuỷu. Lỗi tải: báo lỗi, có "Thử lại"; Atlas vẫn dùng bình thường.

## Hai mức chất lượng

| | Mức nhẹ | Mức kỹ |
|---|---|---|
| Cơ | Hai đầu dính xương, uốn quanh khớp, phình để giữ thể tích | Khối mềm: co, trượt, tì lên xương và cơ bên cạnh |
| Công dựng | Một cách chung cho mọi khớp | Chỉnh riêng từng khớp |
| Đầu cơ lệch khỏi nơi bám | ≤ 1 mm | ≤ 1 mm |
| Thể tích cơ | ± 5% | ± 3% |
| Lún thêm vào xương so với mô hình gốc | ≤ 3 mm | ≤ 1 mm |
| Giữa hai góc liền nhau | không điểm nào giật quá 4 mm | không điểm nào giật quá 4 mm |
| Chiều ngắn lại, dài ra | đúng với nguồn ở mọi bước | đúng với nguồn ở mọi bước |
| Dữ liệu tải thêm mỗi khớp | ≤ 3 MB (bản duyệt ghi 1 MB; tính lại lúc lập kế hoạch thì gối cần khoảng 2 MB) | ≤ 3 MB |

Khuỷu dùng lại bản mức kỹ đang có. Những mức nó chưa đạt, cùng cách kiểm tra riêng của nó, giữ nguyên như đã ghi trong [bản soát](../reviews/2026-12-24-elbow-motion.md). Cơ và dây chằng khuỷu chưa được mô phỏng thì dùng mức nhẹ.

Khớp nào không đạt mức nhẹ ở góc sâu thì dừng thanh trượt ở góc còn đạt, không hạ mức.

## Điều đã biết [Đã đo]

- Dữ liệu khuỷu hiện có khớp với mô hình chính: cả 40 phần đều có mặt trong bản toàn thân và bản chi trên, điểm lệch nhiều nhất 0,05 mm. Vì vậy gắn thẳng được, không phải dựng lại.
- Mô hình toàn thân có 1.189 cấu trúc, khoảng 1,56 triệu điểm. Mỗi lần chỉ một phần nhỏ phải tính lại. Ước lượng theo khung bao, một bên: gối khoảng 64 nghìn điểm uốn, khuỷu 13 nghìn, cổ tay và cổ chân 24–25 nghìn, hông 49 nghìn, vai 37 nghìn. Phần còn lại của chi đi theo xương, không phải uốn.
- Riêng dải chậu–chày có 24 nghìn điểm, là phần nặng nhất ở gối.
- Trong 252 cấu trúc nhóm cơ–gân bên trái, mới 62 cái khớp được tên mảng bám ở cả hai đầu. Phần còn lại phải ghép tay hoặc suy từ chỗ chạm xương, và phải ghi rõ cách lấy.
- Tay và chân hai bên gần như đối xứng: so khung bao của 350 cặp, 9 cặp lệch quá 1 mm. Trong khuỷu và gối chỉ có đệm mỡ dưới bánh chè (2,2 mm); còn lại là dây chằng ở cổ tay, xương đòn và chậu. Dây chằng trụ–đậu chỉ có một bên.
- File `Biomechanics.blend` cùng nguồn có bộ khung khớp toàn thân. Dùng vị trí khớp trong đó làm điểm khởi đầu, rồi so với khe khớp như đã làm ở khuỷu. Các đoạn đi, chạy, nhảy trong file chưa rõ nguồn gốc nên không dùng.

## Cách dựng [Đề xuất]

- **Dựng trước ngoài web** bằng Blender như bản khuỷu, không sửa file gốc và không sửa các file mô hình đang có.
- **Một dạng dữ liệu chung cho cả hai mức:** mỗi khớp một file, ghi trục khớp, phần nào đi theo xương nào, và với phần uốn thì từng điểm đi theo bao nhiêu cùng phần chỉnh ở vài góc. Nâng một khớp từ nhẹ lên kỹ chỉ là thay file.
- **Trên web:** khung 3D chính nhận dữ liệu này và dời điểm của chính các cấu trúc đang hiện. Ghép theo mã cấu trúc và vị trí điểm; không ghép được trọn vẹn thì báo lỗi, không cho chạy nửa chừng.
- Chọn cơ, nhãn, bóng và viền phải đúng theo vị trí mới ở mọi góc, không theo vị trí gốc.
- Bên phải dùng dữ liệu bên trái lật gương. Vài phần nhỏ lệch hai bên (xem mục Đã đo) thì tính riêng cho bên phải.
- **Gối không phải bản lề đơn giản:** mặt khớp vừa lăn vừa trượt và xương bánh chè đi theo gân. Phải đọc nguồn về hai việc này trước khi dựng. Không tìm được số liệu dùng được thì làm bản lề và ghi rõ là đơn giản hoá.

## Nội dung và nguồn

- Chiều cử động và vai trò của cơ lấy từ các bản ghi có nguồn trong app; thiếu thì tìm nguồn theo `docs/medical-evidence-policy.md`. Hiện đã có cho các cơ chính ở khuỷu và gối (cơ tứ đầu đùi, nhóm sau đùi, cơ thon, cơ bụng chân).
- Giới hạn ghi ngắn trong khung: hình là ước lượng để minh hoạ, không phải số đo; các khớp khác đứng yên; ngắn lại không đồng nghĩa với đang gắng sức.
- `reviewedBy: null`, không gắn nhãn "chờ chuyên gia duyệt". File chuyển động giữ CC BY-SA 4.0 và ghi Z-Anatomy / BodyParts3D.

## Thứ tự

| Đợt | Khớp | Xong khi |
|---|---|---|
| **1. Làm thử** | Khuỷu (mức kỹ đang có, cộng mức nhẹ cho phần còn thiếu) và gối (mức nhẹ), trên mô hình chính | Bạn xem phim cả hai và duyệt chất lượng mức nhẹ |
| 2 | Cổ chân, cổ tay | Phim, số đo |
| 3 | Hông: gập–duỗi, dạng–khép | Phim, số đo |
| 4 | Cột sống và cổ: cúi–ngửa | Phim, số đo |
| 5 | Vai: dạng và gập, xương bả vai trượt theo | Phim, số đo |
| 6 | Nâng từng khớp lên mức kỹ, bắt đầu từ gối | Từng khớp một |

Mỗi đợt có kế hoạch riêng, gửi phim trước, và chỉ lên trang thật khi **[Bạn]** đồng ý. Bản thiết kế này đủ chi tiết cho đợt 1. Đợt 2–5 dùng cùng khung và cùng mức đạt, nhưng số liệu khớp phải được tìm nguồn khi tới lượt. Nếu mức nhẹ ở gối không đủ đẹp, dừng lại và quyết lại trước khi làm khớp khác.

## Kiểm tra đợt 1

- Tự động, trên mọi góc: bảng mức ở trên; mọi cấu trúc bên dưới khớp đều có trong dữ liệu; ghép điểm lệch ≤ 0,1 mm trên cả bản toàn thân và bản theo vùng; tắt chuyển động thì mọi điểm trở về đúng chỗ cũ.
- Bằng mắt: phim khuỷu và gối từ bốn phía, cả người và cận cảnh, xem chậm để tìm chỗ bẹp, xoắn, xuyên.
- Trên web: chuột, chạm, bàn phím, màn hình điện thoại, sáng/tối, giảm chuyển động, lỗi tải; chọn đúng cơ ở góc gập sâu; đổi khớp và đổi vùng giữa chừng; chưa bấm nút thì không tải thêm gì.
- Độ mượt: ít nhất 30 hình mỗi giây khi kéo gối trên điện thoại tầm trung. Mình chỉ giả lập được trên máy, nên cần **[Bạn]** thử trên điện thoại thật. Không đạt thì giảm phần phải tính, trước hết là dải chậu–chày.

## Để người làm tự quyết

Công thức uốn và phình của mức nhẹ, số góc lưu, tính trên bộ xử lý hay card đồ hoạ, cách chia file mã, vị trí chính xác của nút trên điện thoại.
