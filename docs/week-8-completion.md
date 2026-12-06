# Hoàn thiện công việc tuần 7 còn thiếu và tuần 8

Ngày chốt: 02/12/2026.

## Phần tuần 7 đã bù

- [x] Chỉ chương ở trạng thái `REVIEWED` mới được xuất bản; có thể thu hồi về `REVIEWED`.
- [x] API công khai chỉ trả bản dịch đã xuất bản, không trả nội dung nguồn, bản nháp, glossary hoặc thông tin chủ sở hữu.
- [x] Khu đọc truyện công khai hoạt động cho cả khách và tài khoản đăng nhập.
- [x] Nút xuất bản/thu hồi đã nối vào màn quản lý chương.
- [x] Có unit test cho quy tắc xuất bản và cấu trúc dữ liệu công khai.

## Phần tuần 8 đã hoàn thành

- [x] Lưu một vị trí đọc gần nhất cho mỗi người dùng và mỗi truyện bằng `ReadingProgress`.
- [x] Tự động cập nhật phần trăm khi cuộn; có nút **Tiếp tục đọc** ở danh sách và chi tiết truyện.
- [x] Dashboard cá nhân dùng dữ liệu thật: số dự án/chương, trạng thái chương, tiến độ phân đoạn, lỗi QA, lượt AI hôm nay và chương vừa sửa.
- [x] Dashboard quản trị hiển thị tổng tài khoản, tài khoản khóa, dự án, chương và chương đã xuất bản.
- [x] API dashboard giới hạn dữ liệu dự án cá nhân theo `uploaderId`; API tiến độ yêu cầu JWT và chỉ chấp nhận chương đã xuất bản thuộc đúng truyện.
- [x] Giao diện responsive, trạng thái tải/lỗi/rỗng và điều hướng desktop/mobile.
- [x] README, checklist demo và smoke test đã cập nhật.

## Kịch bản demo

1. Đăng nhập, mở **Thư viện**, tạo/chọn truyện và một chương đã dịch.
2. Chạy QA, xử lý cảnh báo bắt buộc, chọn hoàn tất biên tập để chương thành `REVIEWED`.
3. Chọn **Xuất bản**, sau đó mở **Đọc truyện** để xác nhận chương xuất hiện công khai.
4. Đọc đến giữa chương, quay lại thư viện đọc rồi chọn **Tiếp tục** để xác nhận đúng chương và gần đúng vị trí.
5. Mở **Tổng quan** để kiểm tra số liệu dự án, tiến độ và chương vừa cập nhật.
6. Với tài khoản quản trị, kiểm tra thêm khối **Sức khỏe nội dung**.
7. Thu hồi chương và xác nhận chương không còn ở API/khu đọc công khai.

## Cổng kiểm tra bàn giao

```powershell
cd backend
npm run check
npx prisma migrate status

cd ..\frontend
npm run lint
npm run build

cd ..
.\tools\smoke-week8.ps1
```

Smoke test là phép đọc, không tạo hoặc xóa dữ liệu. Các luồng yêu cầu đăng nhập được bao phủ bởi kiểm tra xác thực, unit test và kịch bản demo thủ công ở trên.
