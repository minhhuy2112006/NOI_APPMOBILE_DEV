/** Nội dung mô tả đúng cách ứng dụng đang hoạt động; NOI cần rà soát pháp lý trước khi phát hành. */
export const legal = {
  terms: [
    { title: 'Tài khoản và việc tham gia', body: 'Bạn cung cấp thông tin chính xác và giữ an toàn mật khẩu của mình. Đơn đăng ký chỉ giữ chỗ khi ban tổ chức chọn và bạn xác nhận tham gia đúng hạn. Khi không thể tham gia, hãy rút đơn sớm để ban tổ chức tìm người thay.' },
    { title: 'Đóng góp và xác nhận', body: 'Tiền đóng góp được chuyển thẳng vào tài khoản ngân hàng của tổ chức vận động. NOI ghi nhận khoản đóng góp khi có xác nhận từ ngân hàng. Yêu cầu hoàn tiền do tổ chức tiếp nhận giải quyết; NOI hỗ trợ đối chiếu theo mã giao dịch.' },
    { title: 'Điểm Phước và quà tặng', body: 'Điểm Phước ghi nhận công sức tham gia, không có giá trị tiền tệ và không chuyển nhượng. Quà có số lượng giới hạn. Khi một yêu cầu đổi quà bị hủy, điểm được hoàn lại vào tài khoản.' },
    { title: 'Quy tắc cộng đồng', body: 'Không dùng NOI để lừa đảo, vận động sai mục đích, quấy rối hoặc giả mạo người khác. Không giả mạo ảnh và vị trí khi điểm danh. NOI có thể từ chối chiến dịch hoặc khóa tài khoản vi phạm.' },
  ],
  privacy: [
    { title: 'Thông tin chúng tôi lưu', body: 'Họ tên, email, số điện thoại và thông tin hồ sơ bạn tự nhập; đơn đăng ký, công việc, điểm danh, khoản đóng góp và yêu cầu hỗ trợ của bạn. Mật khẩu chỉ được lưu ở dạng mã hóa một chiều.' },
    { title: 'Ảnh và vị trí điểm danh', body: 'Ứng dụng chỉ lấy vị trí và mở camera khi bạn bấm điểm danh, không theo dõi nền. Ảnh và tọa độ được gửi đến ban tổ chức của chiến dịch đó để xác nhận bạn có mặt.' },
    { title: 'Ai xem được thông tin của bạn', body: 'Ban tổ chức chiến dịch bạn đăng ký xem được đơn, số điện thoại liên hệ và kết quả điểm danh. Tên bạn hiện trong danh sách đóng góp, trừ khi bạn chọn ẩn danh. Khi xác minh danh tính, NOI chỉ lưu 4 ký tự cuối của giấy tờ.' },
    { title: 'Trợ lý NOI AI', body: 'Khi bạn trò chuyện với NOI AI, nội dung tin nhắn và thông tin của trang đang mở được gửi đến nhà cung cấp dịch vụ AI để tạo câu trả lời. Không nhập mật khẩu, số thẻ hoặc giấy tờ cá nhân vào cuộc trò chuyện.' },
    { title: 'Yêu cầu về dữ liệu', body: 'Bạn có thể sửa hồ sơ, đăng xuất từng thiết bị và xóa tài khoản ngay trong ứng dụng. Khi xóa tài khoản, thông tin cá nhân bị gỡ bỏ; hồ sơ đóng góp được giữ ở dạng không còn gắn với danh tính để đối soát.' },
  ],
} as const;
