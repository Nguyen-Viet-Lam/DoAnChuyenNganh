# Giải trình AI trong NovelVerse AI

## 1. Phạm vi sử dụng AI

NovelVerse AI dùng hai lớp AI khác nhau:

1. **Gemini API** là mô hình đã được Google huấn luyện. Đồ án không train hoặc fine-tune Gemini. Hệ thống gửi prompt, nội dung từng đoạn và các thuật ngữ liên quan để tạo bản dịch nháp.
2. **Local AI worker** là hướng mở rộng cho mô hình dịch chạy cục bộ. Repo đã có pipeline chuẩn bị dữ liệu, huấn luyện trên Colab và API worker, nhưng hiện chưa có model artifact đã huấn luyện nên không nằm trong luồng demo bắt buộc.

## 2. Kiến trúc luồng dịch Gemini

```text
React/Vite
   │ POST /api/chapters/:id/translate
   ▼
Express + JWT + kiểm tra quyền
   │
   ├─ Chia chương thành các đoạn có thứ tự
   ├─ Lọc Glossary chỉ còn thuật ngữ xuất hiện trong đoạn
   ├─ Đóng gói nhiều đoạn vào một Gemini batch
   ├─ Retry có giới hạn và xoay key khi gặp lỗi quota tạm thời
   ▼
Gemini API
   │ JSON gồm index và translatedText
   ▼
Kiểm tra cấu trúc → chuẩn hóa Unicode → lưu PostgreSQL
   │
   ▼
QA Engine → người dùng biên tập → REVIEWED → PUBLISHED
```

## 3. Input và output

### Input

- Ngôn ngữ nguồn và ngôn ngữ đích.
- Phong cách: `modern`, `natural`, `ancient`, `wuxia`, `xianxia`.
- Nội dung của một hoặc nhiều đoạn, kèm chỉ số thứ tự.
- Những thuật ngữ Glossary xuất hiện trong nội dung hiện tại.
- Hướng dẫn bắt buộc trả JSON đúng cấu trúc.

### Output

- Danh sách bản dịch theo đúng index của đoạn nguồn.
- Bản dịch được kiểm tra đủ số lượng và đúng index.
- Văn bản được chuẩn hóa Unicode, khoảng trắng và dấu câu trước khi lưu.
- Mỗi lượt gọi được ghi vào `AiUsageLog` để tính quota và dashboard.

## 4. Vì sao chọn Gemini API

- Cho chất lượng tiếng Việt tốt hơn một mô hình nhỏ chưa được fine-tune.
- Có thể demo và kiểm chứng ngay mà không cần GPU riêng.
- Phù hợp với kiến trúc backend hiện tại và giữ API key ngoài frontend.
- Dễ bổ sung Glossary và phong cách qua prompt.
- Có thể lưu từng đoạn nên khi lỗi không mất toàn bộ tiến độ.

Không chọn việc train từ đầu vì dữ liệu song ngữ có bản quyền và tài nguyên GPU của đồ án còn hạn chế. Local AI được giữ như hướng nghiên cứu bổ sung, không giả định là đã hoàn thành khi chưa có model artifact và chỉ số đánh giá.

## 5. Các giới hạn và lỗi tiềm ẩn

- Gemini có thể hết quota, timeout, trả rỗng hoặc JSON sai cấu trúc.
- Bản dịch có thể đúng ngữ pháp nhưng sai ngữ cảnh hoặc sai tên riêng.
- Prompt không bảo đảm tuyệt đối AI luôn dùng đúng Glossary.
- Một chương rất dài cần nhiều request và tăng chi phí.
- Retry quá nhiều có thể tạo request trùng hoặc vượt quota; hệ thống vì vậy giới hạn retry và lưu trạng thái từng đoạn.
- Chuẩn hóa văn bản chỉ sửa lỗi biểu diễn/khoảng trắng, không thay thế việc biên tập nội dung.
- QA hiện dựa trên quy tắc, không thể phát hiện mọi lỗi văn phong hay sai nghĩa sâu.

## 6. Ảnh hưởng khi thay đổi thành phần

| Thay đổi | Ảnh hưởng |
| --- | --- |
| Đổi model Gemini | Chất lượng, tốc độ, chi phí và định dạng phản hồi có thể thay đổi; phải chạy lại translation/QA tests |
| Đổi giới hạn đoạn | Đoạn dài giữ ngữ cảnh tốt hơn nhưng dễ timeout; đoạn ngắn ổn định hơn nhưng mất ngữ cảnh |
| Bỏ Glossary khỏi prompt | Tên nhân vật và địa danh dễ không nhất quán; QA mismatch tăng |
| Bỏ Unicode normalization | Có nguy cơ tái xuất hiện lỗi dấu, khoảng trắng hoặc mojibake |
| Tăng retry | Tăng khả năng vượt lỗi tạm thời nhưng cũng tăng thời gian và quota |
| Thay PostgreSQL | Phải thay Prisma datasource/migration và kiểm thử transaction, unique constraint, cascade |
| Bật Local AI | Cần model artifact, Python worker và kiểm tra chất lượng; Hybrid sẽ chuyển đoạn chất lượng thấp sang Gemini |
| Thay QA rule | Có thể làm tăng false positive hoặc bỏ sót lỗi; phải cập nhật unit test và ngưỡng nghiệm thu |

## 7. Trách nhiệm của sinh viên

- Hiểu và giải thích được từng lớp: UI, API, phân quyền, dịch, chuẩn hóa, QA, duyệt và xuất bản.
- Không coi đầu ra Gemini là nội dung hoàn chỉnh; luôn có bước biên tập và xác nhận của người dùng.
- Không đưa API key, mật khẩu hay dữ liệu có bản quyền vào source code hoặc báo cáo công khai.
- Mọi đề xuất/code từ ChatGPT, Codex, Gemini hoặc công cụ khác phải được đọc, sửa và xác minh bằng test.
- Ghi lại các lần sử dụng AI quan trọng trong [`ai-usage-log.md`](ai-usage-log.md).

## 8. Trạng thái hiện tại

- Gemini API: đã tích hợp và đã chạy thật thành công trong kịch bản demo ngày 06/12/2026.
- QA, autosave, duyệt, xuất bản và thu hồi: đã chạy xuyên suốt thành công.
- Local AI training: mới có pipeline mã nguồn; chưa có model artifact và chưa công bố metric BLEU/COMET.
- Deploy public: chưa thực hiện; local frontend/backend/PostgreSQL đã chạy được.
