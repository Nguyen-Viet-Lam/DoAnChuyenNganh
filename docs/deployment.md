# Triển khai staging và production

## 1. Hạ tầng tối thiểu

- Node.js 22 trở lên.
- PostgreSQL 15 trở lên.
- Một dịch vụ chạy backend và một static host cho `frontend/dist`.
- HTTPS ở reverse proxy hoặc nền tảng hosting.

## 2. Biến môi trường backend

Sao chép `backend/.env.example` và thay toàn bộ giá trị mẫu. Bắt buộc:

- `DATABASE_URL`: database riêng cho môi trường triển khai.
- `JWT_SECRET`: chuỗi ngẫu nhiên tối thiểu 32 ký tự.
- `FRONTEND_URL`: origin HTTPS chính xác của frontend; nhiều origin phân tách bằng dấu phẩy.
- `GEMINI_API_KEY` hoặc `GEMINI_API_KEYS`.
- `NODE_ENV=production`.
- `TRUST_PROXY=1` khi backend đứng sau đúng một reverse proxy.

Giới hạn mặc định có thể thay bằng `API_RATE_LIMIT`, `AUTH_RATE_LIMIT`, `AI_RATE_LIMIT` và `JSON_BODY_LIMIT`.

## 3. Release backend

```powershell
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run check
npm audit --omit=dev
npm start
```

Không chạy `prisma migrate dev` trên staging hoặc production.

## 4. Release frontend

```powershell
cd frontend
$env:VITE_API_URL='https://api.example.com/api'
npm ci
npm run lint
npm run build
```

Triển khai thư mục `frontend/dist`, bật HTTPS, nén Brotli/Gzip và cache dài hạn cho `assets/*`.

## 5. Kiểm tra sau triển khai

```powershell
.\tools\smoke-week8.ps1 -ApiBaseUrl 'https://api.example.com/api'
```

Sau smoke test, chạy thủ công luồng đăng nhập → tạo truyện/chương → QA → duyệt → xuất bản → đọc → tiếp tục đọc.

## 6. Rollback

1. Dừng release mới nhưng giữ database.
2. Triển khai lại Git tag ổn định gần nhất.
3. Chỉ rollback migration khi có migration đảo chiều đã được kiểm thử; ưu tiên migration tiến để bảo toàn dữ liệu.
4. Xác nhận `/api/health`, `/api/health/ready` và khu đọc công khai.

## 7. Quan sát vận hành

Backend ghi log JSON cho mỗi request với `requestId`, method, path, status và thời gian xử lý. Reverse proxy cần giữ header `X-Request-Id` để truy vết lỗi giữa frontend và backend.
