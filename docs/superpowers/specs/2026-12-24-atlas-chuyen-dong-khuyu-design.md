# Atlas 3D: xem cơ làm việc, bắt đầu từ khớp khuỷu

Ngày 2026-12-24. **Trạng thái: đã duyệt 2026-12-24.**

Ký hiệu: **[Bạn]** là điều người dùng đã quyết. **[Đề xuất]** là lựa chọn của Claude, sửa được khi duyệt. **[Đã đo]** là kết quả của bản thử ngoài web ngày 2026-12-24.

## Vì sao làm

Atlas cho biết cơ nằm đâu, bám vào đâu, làm gì, nhưng mọi thứ đứng yên. Người dùng xem AnatoBase và muốn có phần chuyển động, **[Bạn]** dựng trên chính mô hình 3D của mình và phải thực tế hơn. Mục đích hiểu là để Personal Trainer tự học sâu hơn **[Đề xuất]**.

**[Bạn]** Tiêu chuẩn đặc biệt cao: chuyển động phải tự nhiên và giống thật nhất có thể. Khi phải chọn giữa làm nhanh và giống thật thì chọn giống thật.

Bản gập khuỷu cũ (tháng 10) đã bị gỡ. Nó uốn cơ theo chiều cao thay vì nơi bám, trục khớp tự đặt, cơ không phình khi ngắn lại, cánh tay nhỏ giữa khung hình.

## Mục tiêu

- Kéo một thanh trượt và thấy khớp khuỷu gập, duỗi; cơ ngắn lại hoặc dài ra, hai đầu vẫn dính đúng chỗ.
- Thấy cùng lúc cơ gập ngắn lại và cơ tam đầu dài ra.
- Chạy mượt trên điện thoại.

## Không làm trong bản này

- Khớp khác. Gối, cổ chân, hông, vai chỉ làm sau khi bản khuỷu được chấp nhận; vai để cuối vì xương vai cũng di chuyển.
- Sấp, ngửa cẳng tay. Cẳng tay giữ nguyên tư thế của mô hình gốc.
- Bài tập, tạ, cáp, người thật, xuất video.
- Cơ gồng cứng khi khớp đứng yên. Độ phình trong bản này chỉ theo chiều dài cơ.
- Lực, phần trăm kích hoạt, hướng sợi cơ, số đo tầm vận động của cá nhân.
- Lấy hình, video hoặc câu chữ của AnatoBase.

## Coi như thất bại nếu

- Nhìn như hình cao su bị uốn: cơ phình đều như bóng, da cơ nhăn gãy, hoặc chuyển động giật.
- Cơ xuyên vào xương, rời khỏi nơi bám hoặc bẹp ở khuỷu ở bất kỳ góc nào.
- Người xem hiểu minh hoạ này là số đo.
- Atlas mở chậm hơn khi không dùng tới chuyển động.

## Các hướng đã cân nhắc

| Hướng | Được | Mất |
|---|---|---|
| **A. Dựng sẵn từng góc** ← **[Bạn] chọn** | Thật hơn rõ, nhẹ cho điện thoại, soát được từng góc | Mỗi khớp phải dựng riêng |
| B. Sửa cách uốn cũ | Nhanh nhất | Cơ dễ bẹp ở khuỷu, không phình đúng |
| C. Mô phỏng vật lý trên web | Linh hoạt nhất | Nặng, dễ rung, khó kiểm soát đúng sai |

## Người dùng thấy gì [Đề xuất]

1. Chọn cơ nhị đầu cánh tay, cơ cánh tay, cơ cánh tay quay hoặc cơ tam đầu. Trả lời hoặc bỏ qua câu "Đoán trước, xem sau" như hiện nay.
2. Sau đó, tab "Đã chọn" có nút **Xem chuyển động**. Khi câu hỏi còn mở thì chưa có nút, để không lộ đáp án.
3. Khung 3D đổi sang cánh tay ở gần, có xương vai và xương đòn làm nền. Trang hỏi một câu: "Khi gập khuỷu, cơ này ngắn lại hay dài ra?", kèm nút "Xem luôn".
4. Chọn xong, cánh tay gập và duỗi một lượt, rồi người dùng tự kéo.

```
┌──────────────────────────────────────┐
│ ← Về Atlas     Cơ nhị đầu cánh tay   │
│                                      │
│        (cánh tay 3D, xoay được)      │
│                                      │
│ ■ Ngắn lại: nhị đầu, cánh tay,       │
│             cánh tay quay            │
│ ■ Dài ra:   tam đầu                  │
│                                      │
│  ▶   Duỗi ●───────────────○ Gập  0,5× │
│  Minh hoạ · Nguồn và giới hạn        │
└──────────────────────────────────────┘
```

- Hai nhóm cơ có hai màu, luôn kèm chữ. Khi kéo ngược lại, nhãn "Ngắn lại" và "Dài ra" đổi theo chiều đang kéo.
- Cơ đang chọn có viền; chạm cơ khác trong bốn cơ thì chuyển sang cơ đó.
- Tốc độ 1× và 0,5×. Không hiện số độ, vì đó không phải tầm vận động của ai.
- "Về Atlas" trả lại đúng cơ, góc nhìn và lớp đang xem.
- Chọn cơ bên phải thì cánh tay được lật gương thành bên phải.
- Câu ngắn lại/dài ra chỉ hỏi tại chỗ, không ghi vào lịch ôn.
- Máy bật giảm chuyển động: không tự chạy, vẫn kéo được. Thanh trượt dùng được bằng bàn phím và trình đọc màn hình.
- Không tải được: báo lỗi, có "Thử lại" và "Về Atlas". Atlas vẫn dùng bình thường.

## Nội dung và giới hạn

- Cơ nào gập, cơ nào duỗi khuỷu lấy từ bốn bản ghi có nguồn đã có trong app.
- Có một câu giải thích rằng ngắn lại không đồng nghĩa với đang gắng sức: khi hạ tạ, cơ nhị đầu dài ra mà vẫn làm việc. Câu này phải có nguồn đọc trực tiếp trước khi đưa vào; không tìm được thì bỏ.
- Phần giới hạn, ngắn gọn: nơi bám theo mô hình Z-Anatomy; chuyển động và độ phình là ước lượng để minh hoạ, không phải số đo; vai đứng yên nên không thể hiện thay đổi do khớp vai ở cơ nhị đầu và đầu dài cơ tam đầu.
- `reviewedBy: null`. Theo quyết định 2026-10-22, không gắn nhãn "chờ chuyên gia duyệt".
- Giấy phép: file chuyển động là bản phái sinh, giữ CC BY-SA 4.0 và ghi Z-Anatomy / BodyParts3D.

## Cách dựng [Đề xuất]

**Dựng trước bằng Blender, ngoài web**, từ file gốc đang có, không sửa file gốc và không đụng các file mô hình hiện tại của Atlas.

- Lấy xương cánh tay trái, cẳng tay, bàn tay, bả vai, xương đòn; ba đầu cơ tam đầu, hai đầu cơ nhị đầu, cơ cánh tay, cơ cánh tay quay. Cơ khuỷu nhỏ thêm vào nếu qua được các mức kiểm tra bên dưới.
- Trục khớp: chọn trục giữ khe khớp đều nhất trong suốt tầm gập, rồi so với mô tả trong tài liệu.
- Hai đầu cơ gắn theo mảng bám của mô hình gốc. Gân gần như không giãn; bụng cơ nhận phần ngắn lại, dài ra.
- **Mô phỏng vật lý khi dựng, không phải trên web:** mỗi cơ là một khối mềm giữ thể tích, co theo đường kéo từ đầu này tới đầu kia, trượt và tì lên xương và các cơ bên cạnh. Kết quả được lưu lại thành các tư thế nên điện thoại không phải tính gì. Cách kéo hình đơn giản của bản thử chỉ dùng làm điểm khởi đầu.
- Cơ nhị đầu co không đều dọc bụng cơ: giữa nhiều, gần gân dưới ít, theo số đo MRI bên dưới. Đường kéo là quy ước của mô phỏng, không trình bày thành hướng sợi cơ đã kiểm chứng.
- Chuyển động bắt đầu và dừng êm, không chạy đều như máy.
- Xuất một file gồm các tư thế cách đều; web trộn mượt giữa hai tư thế gần nhất.

**Trên web**: một phần xem riêng dùng lại ánh sáng, chất liệu và điều khiển máy quay của Atlas. File chỉ tải khi bấm "Xem chuyển động".

**Dọn dẹp**: xoá file gập khuỷu cũ cùng các script chỉ phục vụ nó, vì web không còn dùng.

## Điều đã biết từ bản thử [Đã đo]

- Mảng bám sát xương (trung vị 0–0,3 mm) và cách cơ khoảng 0,3–2,3 mm. Hai chỗ cần xử lý riêng: mảng đầu ngắn cơ nhị đầu bị đặt tên nhầm bên; mảng gân cơ tam đầu cách đầu ngoài khoảng 10 mm.
- Trục khớp tìm được: gập thêm 120° so với tư thế gốc, xương chỉ lấn nhau tối đa 0,7 mm.
- Còn sai trong bản thử, bắt buộc sửa: cơ phình còn nhẹ và đều; thể tích cơ cánh tay còn 80% khi gập sâu; đầu ngắn cơ nhị đầu dài ra khi gập, sai chiều; nếp cơ cánh tay quay ở khuỷu.

## So với số đo trên người

Đã đọc phần tóm tắt trên PubMed ngày 2026-12-24, chưa đọc được toàn văn. Khi làm phải thử đọc toàn văn; số nào không xác nhận được điều kiện đo thì chỉ dùng để tham khảo, không dùng làm mức đạt.

| Nguồn | Số đo | Dùng để kiểm tra |
|---|---|---|
| [Pappas 2002](https://pubmed.ncbi.nlm.nih.gov/12015351/), MRI 12 người đang gập khuỷu với tải nhẹ | Cơ nhị đầu ngắn lại khoảng 21% dọc mặt trước; theo đường giữa: 26–28% ở đoạn giữa, 4–7% ở đoạn gần gân dưới | Cơ phình đúng chỗ, không phình đều |
| [Murray 2000](https://pubmed.ncbi.nlm.nih.gov/10828324/), 10 mẫu chi trên | Cánh tay đòn: đầu dài cơ nhị đầu 4,7 cm, đầu dài cơ tam đầu 2,3 cm, cơ cánh tay quay cao nhất trung bình 7,7 cm | Cơ ngắn lại, dài ra bao nhiêu khi gập mỗi độ |
| [Murray 1995](https://pubmed.ncbi.nlm.nih.gov/7775488/), 2 mẫu và mô hình | Cánh tay đòn thay đổi ít nhất 30% trong 95° | Tốc độ ngắn lại thay đổi theo góc, không đều |
| [Blemker 2005](https://pubmed.ncbi.nlm.nih.gov/15713285/), mô hình 3D so với MRI | Mô hình khối mềm cho kết quả trong một độ lệch chuẩn so với số đo | Căn cứ chọn mô phỏng khối mềm |

Cơ thể trong các nghiên cứu khác kích thước với mô hình, nên so theo tỷ lệ và ghi lại độ lệch, không chỉnh hình cho khớp đúng từng con số.

## Mức phải đạt

Kiểm tra tự động trên mọi tư thế, không chỉ hai đầu:

| Kiểm tra | Mức |
|---|---|
| Đầu cơ lệch khỏi nơi bám | ≤ 1 mm |
| Thể tích mỗi cơ so với lúc đầu | ± 3% |
| Cơ lấn cơ bên cạnh | không sâu thêm quá 1 mm so với mô hình gốc |
| Cánh tay đòn so với số đo, sau khi tính theo cỡ xương | lệch ≤ 20%; vượt thì ghi rõ và giải thích |
| Cơ nhị đầu co theo vùng | đoạn giữa co nhiều hơn rõ so với đoạn gần gân dưới |
| Giữa hai tư thế liền nhau | không điểm nào giật hoặc đổi chiều đột ngột |
| Chiều dài phần gân | ± 3% |
| Xương lấn xương, cơ lấn xương | ≤ 1 mm |
| Khi gập | ba cơ gập ngắn dần, cơ tam đầu dài dần, không đổi chiều giữa chừng |
| Độ dày giữa bụng cơ | tăng dần khi cơ ngắn lại, giảm dần khi cơ dài ra; phình rõ nhất ở giữa, thon dần về hai gân |
| Dung lượng file | ≤ 3 MB |

Các mức này kiểm tra hình dựng có nhất quán không, không chứng minh đúng với cơ thể thật.

Kiểm tra bằng mắt: ảnh ở mỗi tư thế từ trước, ngoài và sau, soát cơ xuyên cơ và nếp gấp; xem cả đoạn chuyển động ở tốc độ chậm, đặt cạnh video gập khuỷu của người thật để so nhịp và hình cánh tay. Trên web: chuột, chạm, bàn phím, màn hình điện thoại, sáng/tối, giảm chuyển động, lỗi tải, và Atlas không tải thêm gì khi chưa bấm nút.

**Điểm dừng để người dùng xem:** sau khi dựng xong file và trước khi làm phần giao diện, gửi đoạn phim quay chậm từ ba góc, kèm bảng so với số đo. **[Bạn]** là người quyết định đã đủ giống thật chưa. Chưa đạt thì chỉnh tiếp hoặc dừng, không đưa lên web.

## Để người làm tự quyết

Số tư thế, cách nén, tên file, cách chia mã, sắc độ cụ thể của hai màu (không chỉ phân biệt bằng đỏ và xanh lá).
