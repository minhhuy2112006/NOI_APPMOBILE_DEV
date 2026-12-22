# Tài khoản

`/account` là tab chính; các trang con nằm ở `/account/[section]`: hồ sơ, đăng ký, quyên góp, điểm, yêu thích, thông báo, hỗ trợ, xác minh, cài đặt, mật khẩu, thiết bị, điều khoản, quyền riêng tư.

- Phiên đăng nhập: token lưu trong Keychain/Keystore (`expo-secure-store`); bản web (chỉ để xem thử) lưu trong trình duyệt. Đổi mật khẩu đăng xuất mọi thiết bị khác.
- Tổng quyên góp chỉ tính tiền ngân hàng đã xác nhận.
- Điểm Phước ghi nhận công sức: 50 điểm mỗi chiến dịch hoàn thành, 10 điểm mỗi giờ (tối đa 12 giờ), 20 điểm mỗi công việc. Quyên góp tiền không cộng điểm. Quy tắc ở `backend/src/rewards/point-rules.ts`.
- Xóa tài khoản: thông tin cá nhân bị xóa; bản ghi quyên góp được giữ ở dạng ẩn danh để đối soát.
- Thông báo hiện chỉ nằm trong app, chưa gửi thông báo đẩy ra màn hình khóa.
