# Impeccable trong Kinesis Lab

Tích hợp ngày 2026-10-30, phạm vi project. Lượt đầu thực hiện **tích hợp và kiểm tra trước**. Sau đó người dùng yêu cầu sửa ba nhóm lỗi UI; xem [kết quả xác minh](superpowers/reviews/2026-10-30-impeccable-ui-fixes.md).

## Nguồn và phiên bản

- Repo: [pbakaus/impeccable](https://github.com/pbakaus/impeccable).
- Skill: `4.8.0`, engine: `0.1.18`.
- Commit ghim: [`02523aec3e4c4580102d996d1b6a71fbe062e03f`](https://github.com/pbakaus/impeccable/tree/02523aec3e4c4580102d996d1b6a71fbe062e03f).
- Thư mục upstream: `.agents/skills/impeccable/`; bản sao nằm cùng đường dẫn trong project.
- Giấy phép và thông báo nguồn nằm trong `LICENSE` và `NOTICE.md` cạnh skill.
- Launcher tự tải engine phù hợp hệ điều hành vào `~/.impeccable/bin/`, kiểm SHA-256 bằng manifest đi kèm. Binary không nằm trong bundle của app hay git.
- Bản Claude Code (2026-12-10): skill `4.13.1`, engine `0.1.35`, commit [`ea6c368`](https://github.com/pbakaus/impeccable/tree/ea6c368455ab63a77ae59aabe933fa560691c019), lấy từ `.claude/skills/impeccable/` upstream vào cùng đường dẫn. `npm run design:check` vẫn dùng bản `.agents/` 4.8.0.
- `.impeccable/config.json` tắt telemetry. Không thêm rule/file ignore để làm sạch kết quả kiểm tra.

## Dùng trong Codex

Skill được nhận diện từ lượt tiếp theo. Ví dụ:

```text
$impeccable audit src/components/AppShell.tsx
$impeccable critique trang Atlas hiện tại
$impeccable polish nút giao diện sáng/tối, giữ thiết kế hiện có
```

Đã cài skill và lệnh kiểm tra thủ công. Chưa cấu hình hook tự động. `PRODUCT.md` và `DESIGN.md` đã có trong project, ghi nhận ưu tiên cân bằng học tập/tư vấn và nhận diện Clinical Field Notes. Dùng chúng làm căn cứ cho refinement; không khởi tạo lại dữ kiện đã xác nhận.

Lượt nâng cấp tiếp theo: [đối chiếu đủ 24 lệnh và phạm vi áp dụng](research/2026-10-30-impeccable-applicability.md), [kết quả nâng cấp toàn app](superpowers/reviews/2026-10-30-impeccable-app-upgrade.md). Tài liệu upstream ở commit `df3a4abe7d0840d5f60324812c432e00b66a4e75` trùng bản đang cài; không cần cài lại.

## Ngữ cảnh đã có trong repo

Đây là ghi nhận từ mã nguồn và README, không phải một hướng thiết kế mới:

- **Sản phẩm:** Kinesis Lab, app web tiếng Việt cho Personal Trainer, hỗ trợ tra cứu giải phẫu/cơ sinh học, học tập NCSF, quản lý học viên và tham khảo bằng chứng.
- **Luồng chính:** `/` chuyển đến `/atlas`; các mục khác gồm `/clients`, `/movement`, `/knowledge`. Tư vấn chung mở từ nút "Hỏi nhanh" trên thanh công cụ; trang hồ sơ học viên dùng tab Tư vấn riêng.
- **Thiết kế:** Clinical Field Notes; Be Vietnam Pro cho nội dung, IBM Plex Mono cho dữ liệu/nhãn kỹ thuật. Nguồn: `README.md`, `src/app/layout.tsx`, `src/app/globals.css`.
- **Màu:** từ 2026-12-10 chỉ còn bảng Linen với hai chế độ sáng/tối (`light-dark()` trong `globals.css`), mặc định theo hệ điều hành, ghi đè lưu ở `kinesis-color-mode`. Đã bỏ 3 bảng màu `linen`/`slate`/`dusk` và bộ chọn màu. Kiểm tra cả hai chế độ.
- **Khung:** thanh điều hướng trên desktop, thanh dưới trên mobile; vùng nội dung cuộn riêng; nút giao diện Sáng/Tối/Theo hệ thống và widget hỏi nhanh. Nguồn: `src/components/AppShell.tsx`.
- **Thành phần chung:** `src/components/WorkspaceUI.tsx`. Tận dụng thành phần hiện có khi tinh chỉnh.
- **Y khoa:** tuân thủ `docs/medical-evidence-policy.md`; giữ trích dẫn, ngày truy cập và giới hạn nguồn/mô phỏng. Không đổi `reviewedBy: null` thành một phê duyệt không có thật. Kiểm tra UI không xác nhận nội dung y khoa.
- **Riêng tư:** tài liệu NCSF, PDF và ngân hàng câu hỏi không được đưa vào `public/` hoặc git. Không gửi dữ liệu học viên hay bí mật môi trường vào dịch vụ thiết kế.

## Chạy detector

```bash
# Kiểm tra pattern trong mã nguồn
npm run design:check
npm run --silent design:check -- --json

# Một terminal chạy app
npm run dev -- --hostname 127.0.0.1

# Terminal khác kiểm tra trang đã render
npm run design:check:page -- http://127.0.0.1:3000/atlas
npm run design:check:page -- --viewport 390x844 http://127.0.0.1:3000/atlas
```

Quét URL cần Chrome/Edge hoặc trình duyệt Chromium tương thích mà engine tìm thấy. Exit code `0`: quét xong, không có primary finding; `2`: quét xong, có finding; `1`: ít nhất một mục không quét được. Advisory được liệt kê riêng và không làm lệnh thất bại. Lỗi quét phải được ghi nhận, không diễn giải thành kết quả sạch.

Source scan chỉ dò pattern; URL scan bổ sung kiểm tra trang đã render. Cần đối chiếu cảnh báo với ngữ cảnh và kiểm tra tương tác thực tế. Không dùng tổng cảnh báo hoặc điểm audit làm chứng nhận accessibility, hiệu năng hay lâm sàng.

## Cài lại đúng bản

Dùng công cụ cài skill của Codex với repo, commit và đường dẫn nêu trên; chọn đích `.agents/skills` của project. Công cụ từ chối ghi đè thư mục đã có. Sau khi giải nén, bảo đảm `.agents/skills/impeccable/scripts/impeccable` có quyền thực thi (`chmod +x`). Giữ giấy phép/thông báo upstream khi phân phối lại.
