# Điểm danh

1. Ban tổ chức thiết lập ở **Quản lý chiến dịch → Điểm danh**: tâm điểm, bán kính 20–2000 m, giờ mở và đóng, có bắt buộc ảnh hay không. Chưa thiết lập thì tình nguyện viên chưa check-in được.
2. Người đã xác nhận tham gia mở **Tài khoản → Điểm danh**, chụp ảnh bằng camera rồi app lấy vị trí mới. Không dùng ảnh trong thư viện hay vị trí lưu sẵn.
3. App kiểm tra trước để báo lỗi sớm; máy chủ kiểm tra lại và quyết định: trạng thái đơn, khung giờ, khoảng cách, sai số GPS tối đa 100 m, ảnh thật (theo nội dung file), không trùng lượt. Thời gian ghi nhận là giờ máy chủ.
4. Ảnh điểm danh là dữ liệu riêng: chỉ chủ nhân và ban tổ chức của chiến dịch xem được, qua `GET /campaigns/:id/attendance/:attendanceId/photos/check-in|check-out`.
5. Khi chiến dịch kết thúc, người đã check-out được ghi nhận hoàn thành và cộng điểm tự động.

App từ chối vị trí giả nếu hệ điều hành báo, nhưng không thể chặn tuyệt đối việc giả GPS. Ảnh chụp tại chỗ là lớp đối chiếu thứ hai cho ban tổ chức.
