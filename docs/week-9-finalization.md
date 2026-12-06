# Tuần hoàn thiện — phương án cân bằng

Ngày bắt đầu: 06/12/2026.

## Đã hoàn thành trong nhánh

- Khóa `ws` ở bản đã vá và đưa `npm audit --omit=dev` về 0 lỗ hổng production.
- Thêm Helmet, rate limit riêng cho API/auth/AI, request ID và log HTTP dạng JSON.
- Chặn cập nhật trực tiếp chương sang `REVIEWED`/`PUBLISHED`; bắt buộc qua quy trình QA và xuất bản.
- Thêm React Error Boundary ở cấp ứng dụng.
- Thêm integration test với PostgreSQL cho luồng tạo truyện → kiểm tra phân quyền → QA → duyệt → xuất bản → đọc → lưu tiến độ.
- CI tự khởi tạo PostgreSQL, chạy migration, unit test, integration test, audit, frontend lint và build.
- Hoàn thiện README frontend, hướng dẫn staging/production, rollback và checklist nghiệm thu cuối.
- Chạy local smoke test: health, database readiness, public reader và các API cần xác thực đều đúng trạng thái.

## Bằng chứng kiểm tra local

- Backend unit: 41 đạt, 1 integration test được tách riêng.
- Backend integration: 1 luồng xuyên suốt đạt.
- Prisma: 9 migration, schema cập nhật.
- Backend production audit: 0 vulnerability.
- Frontend lint: đạt.
- Frontend production build: đạt.
- Smoke API: 5/5 endpoint đạt.

## Việc cần môi trường bên ngoài

- CI của pull request phải xanh trên GitHub.
- Cần URL staging, PostgreSQL staging và secrets do chủ dự án/nền tảng cung cấp để triển khai thật.
- Sau khi staging đạt: merge `main`, tạo tag `v1.0.0` và lưu bằng chứng demo.

## Quy tắc freeze

Từ thời điểm mở pull request, chỉ nhận lỗi P0/P1: mất dữ liệu, sai phân quyền, không đăng nhập được, không dịch/duyệt/xuất bản được, hoặc giao diện chính không sử dụng được trên desktop/mobile.
