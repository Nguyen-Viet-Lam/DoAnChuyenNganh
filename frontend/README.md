# NovelVerse AI Frontend

Giao diện React/Vite cho thư viện dự án, biên tập song ngữ, QA, dashboard và khu đọc truyện công khai.

## Chạy phát triển

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Mặc định frontend chạy tại `http://localhost:5173` và gọi API qua biến:

```env
VITE_API_URL=http://localhost:5000/api
```

## Kiểm tra

```powershell
npm run lint
npm run build
```

Production build được tạo trong `dist/`. Cần cấu hình web server fallback mọi route về `index.html` nếu triển khai như SPA.

## Luồng chính

1. Đăng ký hoặc đăng nhập.
2. Tạo truyện và chương trong **Thư viện**.
3. Dịch, biên tập, chạy QA và duyệt chương trong editor.
4. Xuất bản chương đã duyệt.
5. Đọc chương công khai và lưu tiến độ đọc.
6. Theo dõi tiến độ cá nhân tại **Tổng quan**.

`ErrorBoundary` ở cấp ứng dụng bảo vệ trang khỏi màn hình trắng khi một component gặp lỗi render. Những lỗi API được hiển thị tại màn hình đang thao tác và không chứa thông tin nội bộ của backend.
