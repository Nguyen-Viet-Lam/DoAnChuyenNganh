# Checklist nghiệm thu cuối

## Cổng tự động

- [ ] Backend unit test đạt.
- [ ] Backend integration test với PostgreSQL đạt.
- [ ] Prisma schema và toàn bộ migration hợp lệ.
- [ ] `npm audit --omit=dev` không còn High/Critical.
- [ ] Frontend lint và production build đạt.
- [ ] CI của pull request xanh.

## Luồng nghiệp vụ

- [ ] Đăng ký, đăng nhập, đăng xuất và đổi mật khẩu.
- [ ] Chủ sở hữu chỉ quản lý dự án có quyền truy cập.
- [ ] Tạo truyện, chương và glossary.
- [ ] Dịch Gemini/Hybrid; lỗi mạng có thể tiếp tục từ đoạn còn lại.
- [ ] Unicode tiếng Việt, khoảng trắng và dấu câu được chuẩn hóa.
- [ ] Autosave không ghi đè bản sửa mới hơn.
- [ ] QA chặn duyệt khi còn lỗi bắt buộc.
- [ ] Chỉ chương `REVIEWED` được xuất bản.
- [ ] Public API không trả nội dung nguồn, bản nháp, glossary hoặc dữ liệu sở hữu.
- [ ] Tiến độ đọc chỉ lưu cho chương đã xuất bản đúng truyện.

## Trình duyệt và responsive

- [ ] Chrome/Edge desktop ở 1440px và 1024px.
- [ ] Mobile ở 390px; không tràn ngang và mọi nút chính bấm được.
- [ ] Keyboard focus nhìn thấy; hộp thoại đóng được bằng thao tác phù hợp.
- [ ] Loading, empty, error và Error Boundary có nội dung rõ ràng.

## Triển khai và bàn giao

- [ ] PostgreSQL staging đã chạy `prisma migrate deploy`.
- [ ] `JWT_SECRET`, CORS, API URL và Gemini key dùng secret của môi trường.
- [ ] Smoke test staging đạt.
- [ ] README, hướng dẫn triển khai và kịch bản demo đã cập nhật.
- [ ] Merge vào `main`, tạo tag phát hành và ghi lại phương án rollback.
