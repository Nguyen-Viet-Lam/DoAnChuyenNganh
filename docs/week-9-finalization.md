# Báo cáo Tuần 9 — Rà soát, gia cố và kiểm thử hệ thống

Thời gian thực hiện: 07/12/2026 – 13/12/2026 (Mốc kiểm tra: 13/12/2026).

## 1. Mục tiêu và phạm vi

- Không bổ sung phân hệ lớn mới; tập trung rà soát lỗi nghiệp vụ, gia cố kiểm soát truy cập/tranh chấp dữ liệu, cải thiện khả năng chạy local và Android Studio Emulator, hoàn thiện bộ kiểm tra chuẩn bị dữ liệu Local AI (chưa huấn luyện model) và chạy kiểm thử hồi quy.

## 2. Các hạng mục đã hoàn thành

### Bảo mật API, xác thực và phân quyền
- Khóa phụ thuộc `ws` ở phiên bản đã vá và bổ sung Helmet (kèm Content-Security-Policy mặc định cho API), `express-rate-limit` cho nhóm API/AI/xác thực (`/login`, `/register`, `/change-password`), request ID và log HTTP dạng JSON.
- Thu hồi JWT cũ khi đổi mật khẩu (`PUT /api/auth/change-password`) và khi đăng xuất (`POST /api/auth/logout`) thông qua trường `tokenVersion` trên bảng `User` (migration `20261213152039_add_user_token_version`).
- Chặn đặt trực tiếp trạng thái `REVIEWED` hoặc `PUBLISHED` ở cả `POST /api/novels/:novelId/chapters` và `PUT /api/chapters/:id`; khóa chương đã `PUBLISHED` ở chế độ chỉ đọc trên cả API lẫn trình biên tập (`EditorHeader`, `SegmentRow`).
- Kiểm tra định dạng `coverUrl` (`validateCoverUrl`: chỉ nhận `/...`, `http://`, `https://`, chặn `javascript:` / `data:`).
- Ẩn số liệu chương nháp, lỗi QA nội bộ và số lượng thuật ngữ của các dự án `visibility: 'PUBLIC'` khỏi tài khoản ngoài nhóm trong danh sách `GET /api/projects` (`formatProjectListItem`).

### Chống tranh chấp dữ liệu, dịch nền và trải nghiệm trình biên tập
- Khóa nguyên tử trạng thái `TRANSLATING` bằng `prisma.chapter.updateMany` có điều kiện và giữ slot quota theo `userId` (`withUserQuotaLock`) nhằm hạn chế race condition khi gọi dịch đồng thời.
- Bổ sung tùy chọn dịch chương bất đồng bộ (`async: true` trả về `202 Accepted`) kèm polling tiến độ ở `BilingualEditor`, giúp dịch chương nhiều phân đoạn mà không bị timeout HTTP; đặt mặc định chế độ dịch sang `gemini` khi Local AI chưa bật.
- Bổ sung khóa lạc quan (`expectedUpdatedAt`) tại `PUT /api/editor/segments/:id`, trả mã `409 SEGMENT_CONFLICT` kèm bản ghi mới nhất để tránh ghi đè âm thầm khi cộng tác.
- Đồng bộ trạng thái điều hướng qua Browser History API (`urlState.js`, `popstate`) cho `App` và `PublicReader` để giữ ngữ cảnh khi F5 hoặc nhấn Back.
- Mở rộng `qaService` thêm `UNTRANSLATED_SOURCE` (sót cụm chữ Hán) và `NUMBER_MISMATCH` (lệch con số từ nguồn), cập nhật Prisma `enum QaIssueType` (migration `20261213155114_add_qa_issue_types`), đồng thời bổ sung tách nhiều chương từ file `.txt` (`txtChapters.js`).

### Dữ liệu demo, tài liệu và kiểm thử trên Android Emulator
- Bổ sung seed idempotent `seed-demo-library.js` (4 truyện công khai, 10 chương `PUBLISHED`, 20 đoạn song ngữ nguyên bản, glossary và bìa SVG tự tạo; hai tiêu đề tham khảo “Đấu Phá Thương Khung” và “Kiếm Lai” chỉ dùng metadata và văn bản thử nghiệm tự viết).
- Bổ sung script `dev:network` (`vite --host 0.0.0.0`), cấu hình CORS cho `http://10.0.2.2:5173` và tài liệu [`local-and-android.md`](local-and-android.md); đã chạy kiểm tra trên Chrome của Android Emulator `Pixel_9` (1080×2424) và chỉnh độ tương phản chữ trên thẻ truyện công khai.
- Bổ sung tài liệu triển khai ([`deployment.md`](deployment.md)), checklist nghiệm thu ([`final-acceptance.md`](final-acceptance.md)), giải trình AI ([`ai-architecture-and-defense.md`](ai-architecture-and-defense.md)) và nhật ký sử dụng AI ([`ai-usage-log.md`](ai-usage-log.md)).

### Chuẩn bị Local AI (chưa huấn luyện model)
- Kiểm tra rò rỉ dữ liệu giữa `train` và `validation` và cặp ngôn ngữ trong `ai-worker/prepare_dataset.py`, `ai-worker/train_colab.py` (4/4 unit test Python đạt).
- `npm run dataset:check` hiện ghi nhận `20/100` mẫu hợp lệ (`NOT_READY`). Chưa có model checkpoint hoặc chỉ số BLEU/COMET trong tuần này; kế hoạch kiểm tra chuẩn bị cho bước huấn luyện xem tại [`week-9-ai-training-prep.md`](week-9-ai-training-prep.md).

## 3. Kết quả kiểm thử đã chạy sau chỉnh sửa

- Backend unit test (`npm run check`): **47/49 đạt** (`0` lỗi, `2` integration test bỏ qua ở chế độ chạy riêng); `npx prisma validate` hợp lệ với **11 migration**.
- Backend integration test với PostgreSQL (`RUN_INTEGRATION_TESTS='1'; npm run test:integration`): **2/2 luồng đạt** (luồng tạo → QA → duyệt → xuất bản → đọc → lưu tiến độ; luồng cộng tác, xung đột sửa đoạn `409`, ẩn nháp công khai, batch/trùng glossary, dịch nền `202` + khóa `409`, đăng xuất thu hồi JWT và Admin khóa tài khoản).
- Kiểm tra phụ thuộc runtime backend (`npm audit --omit=dev`): không ghi nhận cảnh báo phụ thuộc trong CSDL tư vấn npm tại thời điểm kiểm tra.
- Frontend: unit test tách chương `1/1` đạt (`npm test`), `oxlint` `0` cảnh báo/`0` lỗi trên `24` file, `vite build` thành công.
- Smoke test API trên server cổng `5000` (`tools/smoke-week8.ps1`): **5/5 endpoint** đúng mã trạng thái (`200` cho health/public, `401` cho route yêu cầu đăng nhập).

## 4. Hạn chế, lỗi nhỏ còn tồn đọng và hướng xử lý

- **Lỗi UX cần vá trước khi đóng nhánh:**
  - `readAppUrl()` chưa giới hạn tham số `?chapter=` theo `view=editor`, có thể làm sáng nhầm nút **Biên tập** khi đang đứng ở màn hình đọc công khai.
  - Polling trạng thái dịch nền mới kiểm `progress.failed > 0` nên khi dừng sớm do chạm `DAILY_LIMIT` (trạng thái `PARTIAL`, `failed = 0`), toast vẫn báo hoàn tất.
  - Quy tắc QA `NUMBER_MISMATCH` so khớp chuỗi con chưa xét ranh giới từ và trường hợp số được dịch thành chữ; xử lý `409 SEGMENT_CONFLICT` ghi đè lại ô nhập liệu cục bộ mà chưa giữ bản nháp tạm cho người dùng đối chiếu.
- **Giới hạn kiến trúc đã ghi nhận:**
  - JWT vẫn lưu ở `localStorage` để giữ tương thích với môi trường HTTP cục bộ và Emulator; không triển khai quên mật khẩu qua Gmail/SMTP.
  - Tác vụ dịch nền (`setImmediate`), hàng đợi quota và `keyCooldownUntil` lưu trong RAM một tiến trình Node nên sẽ mất nếu restart server giữa chừng.
  - Frontend chưa có React component test hay E2E browser test tự động (các thay đổi URL/polling/tách TXT hàng loạt cần rà lại trực tiếp trên trình duyệt); một số component (`BilingualEditor.jsx`, `NovelLibrary.jsx`, `LandingPage.jsx`) còn dài và thư mục `frontend/public/assets` vẫn mang theo nhiều asset tĩnh của landing page.
  - Chưa triển khai lên môi trường staging/production công khai; các thay đổi tuần 9 cần được commit và đẩy lên để GitHub Actions (`.github/workflows/ci.yml`) kiểm tra lại từ đầu trước khi chốt bản nộp.

## 5. Quy tắc đóng băng (Code Freeze) trước khi nộp

Từ sau mốc báo cáo này, chỉ tiếp nhận sửa các lỗi nghiêm trọng ảnh hưởng luồng chính hoặc các lỗi UX nhỏ đã liệt kê ở Mục 4 trước khi merge và gắn tag phát hành.
