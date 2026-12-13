# NovelVerse AI

Ứng dụng quản lý, dịch và biên tập tiểu thuyết Trung/Anh sang tiếng Việt với Google Gemini.

## Trạng thái hiện tại

Phạm vi đến tuần 8 đã được tích hợp trên ứng dụng:

- Xác thực JWT, chuẩn hóa email, kiểm tra email/mật khẩu và phân quyền dữ liệu theo chủ sở hữu.
- CRUD tiểu thuyết, chương và thuật ngữ.
- Dịch chương theo từng đoạn, lưu tiến độ, giới hạn lượt AI và dịch lại đoạn.
- Trình biên tập song ngữ dùng chương thật, auto-save tuần tự và chống ghi đè bản nháp khi dịch lại.
- QA Engine phát hiện bản dịch rỗng, quá ngắn và sai thuật ngữ; cảnh báo được lưu trong PostgreSQL.
- Giao diện QA hỗ trợ nhảy tới đoạn lỗi, bỏ qua/khôi phục cảnh báo và chặn duyệt khi còn lỗi bắt buộc.
- Thư viện tiểu thuyết và quản lý chương trên frontend.
- Quy trình duyệt → xuất bản/thu hồi chương; dữ liệu nguồn, bản nháp và thông tin sở hữu không bị lộ qua API công khai.
- Khu đọc truyện công khai cho khách; tài khoản đăng nhập được tự động lưu và tiếp tục vị trí đọc.
- Dashboard cá nhân tổng hợp dự án, phân đoạn, QA, lượt AI và chương gần đây; quản trị viên có thêm chỉ số toàn hệ thống.
- Health check riêng cho tiến trình và database.

## Công nghệ

- Backend: Node.js, Express, Prisma, PostgreSQL.
- Frontend: React, Vite, Tailwind CSS.
- AI: Google Gemini qua `@google/genai`.
- Test: Node.js test runner, Oxlint và Vite production build.

## Chạy dự án không dùng Docker

Yêu cầu: Node.js 22+, npm và PostgreSQL đang chạy cục bộ.

### 1. Backend

```powershell
cd backend
Copy-Item .env.example .env
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Cập nhật `DATABASE_URL`, `JWT_SECRET` và `GEMINI_API_KEY` trong `backend/.env` trước khi chạy. Người dùng tự đăng ký tài khoản trên giao diện. Nếu cần tạo quản trị viên ban đầu, cấu hình `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` rồi chạy `npm run db:seed`; dự án không cung cấp tài khoản hoặc mật khẩu mặc định.

### 2. Frontend

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Frontend mặc định chạy tại `http://localhost:5173`, backend tại `http://localhost:5000`.

## Kiểm tra trước khi commit

```powershell
cd backend
npm run check
npm audit --omit=dev

cd ..\frontend
npm run lint
npm run build
```

CI chạy các cổng kiểm tra trên. Pull request khởi tạo PostgreSQL tạm thời trong GitHub Actions và kiểm thử tích hợp luồng tạo truyện → QA → duyệt → xuất bản → đọc → lưu tiến độ. Môi trường phát triển trên máy vẫn không yêu cầu Docker.

Chạy integration test với database thử nghiệm đã migrate:

```powershell
cd backend
$env:RUN_INTEGRATION_TESTS='1'
npm run test:integration
```

Khi backend đang chạy, có thể chạy smoke test không làm thay đổi dữ liệu:

```powershell
.\tools\smoke-week8.ps1
```

Checklist bàn giao và kịch bản demo nằm tại [`docs/week-8-completion.md`](docs/week-8-completion.md).
Hướng dẫn triển khai nằm tại [`docs/deployment.md`](docs/deployment.md), checklist nghiệm thu cuối tại [`docs/final-acceptance.md`](docs/final-acceptance.md).
Báo cáo tuần hoàn thiện nằm tại [`docs/week-9-finalization.md`](docs/week-9-finalization.md).
Nhật ký khai báo sử dụng AI nằm tại [`docs/ai-usage-log.md`](docs/ai-usage-log.md).
Tài liệu giải trình kiến trúc, input/output và giới hạn AI nằm tại [`docs/ai-architecture-and-defense.md`](docs/ai-architecture-and-defense.md).
Kế hoạch chuẩn bị dữ liệu và lệnh huấn luyện có chốt xác nhận nằm tại [`docs/week-9-ai-training-prep.md`](docs/week-9-ai-training-prep.md).
Hướng dẫn chạy PostgreSQL, dữ liệu demo và Android Emulator nằm tại [`docs/local-and-android.md`](docs/local-and-android.md).

## Biến môi trường quan trọng

| Biến | Ý nghĩa |
| --- | --- |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL |
| `JWT_SECRET` | Khóa ký JWT; production phải dài ít nhất 32 ký tự |
| `GEMINI_API_KEY` | Khóa Google Gemini |
| `GEMINI_MODEL` | Model Gemini, mặc định `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_MS` | Timeout cho request Gemini |
| `FRONTEND_URL` | Origin frontend được phép gọi API |
| `VITE_API_URL` | URL API mà frontend sử dụng |

## Sinh viên thực hiện

- Nguyễn Viết Lãm
- MSSV: 2380601183
- Lớp: 23DTHC6
