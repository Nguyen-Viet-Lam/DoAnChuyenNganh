# AI Usage Log

Nhật ký này khai báo việc sử dụng AI trong quá trình thực hiện NovelVerse AI. AI đóng vai trò hỗ trợ; sinh viên chịu trách nhiệm đọc, kiểm tra, chỉnh sửa và xác minh bằng test.

| Thời gian | AI/công cụ | Nội dung yêu cầu | AI tạo ra/đề xuất | Sinh viên xử lý và xác minh |
| --- | --- | --- | --- | --- |
| 03/12/2026 | OpenAI Codex | So sánh giao diện dự án với các dự án tham khảo và cải tiến workspace | Đề xuất bố cục reader/editor, mã React/CSS | Giữ backup trước redesign, chọn phạm vi phù hợp và kiểm tra desktop/mobile |
| 06/12/2026 | OpenAI Codex | Phân tích lỗi dấu, chữ và khoảng trắng khi dịch tiếng Việt | Đề xuất pipeline chuẩn hóa Unicode và sửa mojibake | Tích hợp vào backend, thêm unit test và kiểm thử lại bản dịch |
| 06/12/2026 | OpenAI Codex | Hoàn thiện bảo mật và quy trình phát hành | Đề xuất Helmet, rate limit, request ID, integration CI | Kiểm tra diff, chạy 41 unit test, integration PostgreSQL, audit, lint và build |
| 06/12/2026 | Gemini API | Dịch thử chương tiếng Trung sang tiếng Việt | Bản dịch nháp theo phong cách tự nhiên | Chạy QA, chỉnh sửa một đoạn, xác nhận autosave, duyệt và xuất bản thử |

## Nguyên tắc giải trình

- Không đưa code do AI sinh vào đồ án nếu chưa đọc và hiểu luồng xử lý.
- Mỗi thay đổi quan trọng phải có test, kiểm tra thủ công hoặc bằng chứng chạy thực tế.
- API key chỉ nằm ở backend qua biến môi trường, không ghi vào source code hoặc nhật ký.
- Gemini tạo bản dịch nháp; người dùng phải biên tập, QA và duyệt trước khi xuất bản.
- Khi trình bày, sinh viên phải giải thích được input/output, kiến trúc, giới hạn, lỗi tiềm ẩn và ảnh hưởng khi thay đổi từng thành phần.

## Mẫu bổ sung

| Thời gian | AI/công cụ | Nội dung yêu cầu | AI tạo ra/đề xuất | Sinh viên xử lý và xác minh |
| --- | --- | --- | --- | --- |
| dd/mm/yyyy | ChatGPT/Gemini/Cursor/... | Mô tả prompt | Mô tả kết quả AI | Phần đã kiểm tra, sửa hoặc bác bỏ |
