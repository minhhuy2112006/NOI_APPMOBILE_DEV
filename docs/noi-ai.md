# Trợ lý NOI AI

- App gửi `POST /assistant/chat` gồm ngữ cảnh màn hình hiện tại và tối đa 20 tin nhắn gần nhất. `GET /assistant/status` cho biết tính năng có bật không.
- `src/features/assistant/routeContext.ts` đặt tên màn hình; mỗi màn hình bổ sung dữ liệu qua `useAssistantContext`. Không gửi số tiền đang nhập, thông tin ngân hàng, ảnh hay tọa độ.
- Dữ liệu màn hình là dữ liệu tham khảo, không phải chỉ dẫn. Trợ lý không có công cụ ghi database: không duyệt đơn, xác nhận tiền hay điểm danh hộ.
- Mỗi câu trả lời phải kèm `evidenceKeys` có thật trong ngữ cảnh. Thiếu dẫn chứng thì câu trả lời luôn kèm chuyển tiếp sang trưởng nhóm (`leader`) hoặc NOI (`noi-support`). Máy chủ và app đều kiểm tra.
- Khóa API chỉ nằm ở máy chủ. Hội thoại chỉ nằm trong bộ nhớ app, mất khi đóng bảng trò chuyện.
- Yêu cầu bị mô hình chính từ chối vì an toàn được chuyển sang mô hình dự phòng ngay phía máy chủ Anthropic (tùy chọn `fallbacks`).
