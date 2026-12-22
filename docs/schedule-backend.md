# Lịch trình chiến dịch

Ban tổ chức thêm các mốc ở **Quản lý chiến dịch → Lịch & tin** (`/campaigns/:id/milestones`). Tình nguyện viên xem trong tab Lịch trình của chiến dịch.

- Mốc có tiêu đề, giờ bắt đầu, giờ kết thúc (có thể trống), địa điểm, mô tả.
- Trạng thái sắp diễn ra, đang diễn ra, đã kết thúc được suy ra từ thời gian, không lưu trong database. Mốc không có giờ kết thúc được coi là kéo dài một giờ.
- Ngày được nhóm theo giờ Việt Nam. Các mốc có thể trùng giờ.
- Mốc độc lập với công việc và điểm danh: mốc kết thúc không tự hoàn thành công việc.
