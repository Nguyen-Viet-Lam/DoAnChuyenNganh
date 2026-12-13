# Chạy local và Android Emulator

Ứng dụng hiện là React responsive web, không phải dự án Android native. Android Studio được dùng để chạy Emulator; giao diện mở bằng Chrome trong máy ảo.

## 1. PostgreSQL và dữ liệu demo

```powershell
cd backend
npx prisma migrate deploy
npm run db:seed:demo
```

Seed demo là idempotent: chạy lại không nhân bản dữ liệu. Nó dùng tài khoản không bị khóa tạo sớm nhất làm uploader, hoặc tài khoản chỉ định bằng `DEMO_UPLOADER_EMAIL`. Không có mật khẩu demo trong source.

Dữ liệu gồm 4 truyện công khai, 10 chương `PUBLISHED`, 20 đoạn song ngữ và glossary. Hai tiêu đề tham khảo “Đấu Phá Thương Khung” và “Kiếm Lai” chỉ dùng metadata cùng văn bản thử nghiệm tự viết, không chứa nội dung nguyên tác.

## 2. Backend cho desktop và Emulator

Android Emulator truy cập máy Windows bằng địa chỉ `10.0.2.2`:

```powershell
cd backend
$env:FRONTEND_URL='http://localhost:5173,http://127.0.0.1:5173,http://10.0.2.2:5173'
npm run dev
```

## 3. Frontend

```powershell
cd frontend
npm run dev:network
```

- Desktop: `http://localhost:5173`
- Android Emulator: `http://10.0.2.2:5173`

Trong chế độ dev, frontend tự dùng hostname hiện tại để gọi backend cổng `5000`; vì vậy cùng một tiến trình hoạt động cho cả desktop và Emulator.

## 4. Android Studio

1. Mở Android Studio → Device Manager.
2. Chạy AVD `Pixel_9`.
3. Mở Chrome trong Emulator.
4. Truy cập `http://10.0.2.2:5173`.

Không dùng `localhost` trong Emulator vì địa chỉ đó trỏ về chính máy ảo, không phải Windows host.
