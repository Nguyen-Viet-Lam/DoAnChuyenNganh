# AI Usage Log

AI được sử dụng để hỗ trợ phát triển và kiểm thử. Sinh viên chịu trách nhiệm đọc, chỉnh sửa và xác minh kết quả trước khi đưa vào đồ án.

| Thời gian | AI/công cụ | Nội dung chính | Kết quả AI hỗ trợ | Sinh viên xử lý |
| --- | --- | --- | --- | --- |
| 03/12/2026 | OpenAI Codex | Hoàn thiện giao diện và luồng nghiệp vụ NovelVerse AI | Đề xuất cấu trúc workspace, trình biên tập, khu đọc và mã triển khai | Chọn phạm vi phù hợp, chỉnh sửa mã và kiểm tra desktop/mobile |
| 06/12/2026 | OpenAI Codex | Phân tích, sửa lỗi dịch và hoàn thiện hệ thống | Đề xuất chuẩn hóa Unicode, autosave, QA, bảo mật và test | Kiểm tra logic, sửa lại mã và chạy unit/integration test |
| 06/12/2026 | Gemini API | Dịch tiểu thuyết Trung/Anh sang tiếng Việt | Sinh bản dịch nháp theo phong cách và Glossary | Biên tập, chạy QA và duyệt trước khi xuất bản |
| 13/12/2026 | OpenAI Codex | Rà soát Tuần 9 và chuẩn bị pipeline Local AI | Phát hiện ranh giới sửa chương đã xuất bản, quota dịch nhanh, lỗi truyền Quality Profile và rủi ro rò rỉ dataset | Sửa mã, bổ sung test, xác minh integration/smoke; chỉ kiểm tra dataset, không train model |
| 13/12/2026 | OpenAI Codex | Tạo thư viện demo và kiểm tra Android Emulator | Soạn văn bản song ngữ nguyên bản, seed PostgreSQL, bìa SVG và hướng dẫn chạy mobile | Xác minh khách đọc 4 truyện công khai trên Pixel_9; không sao chép nội dung truyện và không train model |

API key chỉ được lưu tại backend. Đầu ra AI không được xuất bản trực tiếp nếu chưa qua biên tập và kiểm tra chất lượng.
