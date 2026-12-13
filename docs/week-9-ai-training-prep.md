# Chuẩn bị huấn luyện Local AI — Tuần 9

Mốc kiểm tra: 13/12/2026. Tuần này chỉ chuẩn bị dữ liệu và công cụ; **chưa train/fine-tune model**.

## Trạng thái đã xác minh

- `npm run dataset:check` chạy ở `backend/`: `NOT_READY`.
- Số mẫu hợp lệ: `0`; ngưỡng kỹ thuật hiện tại của hệ thống: `100`.
- Chưa có checkpoint, model artifact hoặc chỉ số BLEU/COMET.
- `ai-worker/train_colab.py` mặc định chỉ kiểm tra file. Chỉ khi truyền `--run-training` script mới tải model và bắt đầu fine-tune.
- Dataset sinh ra và checkpoint được loại khỏi Git bằng `.gitignore` để tránh commit nội dung truyện hoặc model dung lượng lớn.

Ngưỡng 100 chỉ là điều kiện tối thiểu do ứng dụng đặt để mở bước chuẩn bị; không phải bằng chứng model sẽ đạt chất lượng tốt.

## Việc cần hoàn tất trước khi train

1. Duyệt đủ các chương thật qua QA và chuyển sang `REVIEWED` hoặc `PUBLISHED`.
2. Bảo đảm từng đoạn có bản nguồn, bản dịch đã biên tập, `COMPLETED`, không còn `needsReview` và không có lỗi QA bắt buộc.
3. Chọn dữ liệu song ngữ công khai có giấy phép phù hợp; ghi lại tên bộ dữ liệu, URL, phiên bản và giấy phép. Không đưa truyện không có quyền sử dụng vào tập huấn luyện.
4. Chạy kiểm tra chỉ đọc:

   ```powershell
   cd backend
   npm run dataset:check
   ```

5. Khi đủ dữ liệu, xuất các split NovelVerse:

   ```powershell
   npm run dataset:export
   ```

6. Kiểm tra phép trộn 50–50 mà chưa ghi file:

   ```powershell
   cd ..
   python ai-worker/prepare_dataset.py `
     --public path/to/licensed-public.tsv `
     --novelverse backend/data/training/train.jsonl `
     --out-dir ai-worker/data `
     --source-lang zh `
     --target-lang vi `
     --dry-run
   ```

7. Nếu báo cáo hợp lệ, bỏ `--dry-run` để tạo `train.jsonl` và `val.jsonl`. File công khai phải đúng cặp ngôn ngữ đã chọn. Cần dữ liệu hợp lệ từ ít nhất hai tiểu thuyết; script giữ toàn bộ mẫu của cùng một tiểu thuyết trong một split nhằm tránh rò rỉ dữ liệu đánh giá.
8. Xác nhận cấu trúc và độ tách biệt của hai file mà chưa train:

   ```powershell
   python ai-worker/train_colab.py `
     --train-file ai-worker/data/train.jsonl `
     --val-file ai-worker/data/val.jsonl
   ```

## Lệnh dành cho Thứ Hai 14/12/2026

Chỉ chạy sau khi các bước trên đạt và môi trường Colab/GPU đã sẵn sàng:

```powershell
pip install "torch>=2.4.0" "transformers>=4.46.0" "accelerate>=1.0.0" "datasets>=3.0.0"
```

```powershell
python ai-worker/train_colab.py `
  --train-file ai-worker/data/train.jsonl `
  --val-file ai-worker/data/val.jsonl `
  --output-dir ai-worker/checkpoints/novelverse-nllb `
  --run-training
```

Sau khi train cần lưu cấu hình, seed, số mẫu, thời gian/GPU, checkpoint tốt nhất và đánh giá trên test set độc lập. Không công bố model hoàn thành nếu mới chỉ có training loss.

Khi gắn checkpoint vào worker, đặt `LOCAL_SOURCE_LANG`/`LOCAL_TARGET_LANG` đúng cặp đã train (mặc định `zho_Hans` → `vie_Latn`). Worker sẽ từ chối request sai cặp ngôn ngữ để Hybrid chuyển sang Gemini thay vì trả bản dịch sai âm thầm.

## Điểm dừng Tuần 9

Tuần 9 đạt khi code kiểm tra dữ liệu chạy được, dữ liệu/model không bị commit nhầm và checklist nguồn dữ liệu đã rõ. Việc train, benchmark và gắn checkpoint vào `LOCAL_MODEL_PATH` thuộc buổi hoàn thiện ngày 14/12/2026.
