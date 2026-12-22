# Bàn giao sản phẩm NOI

## Ứng dụng làm được gì

**Tình nguyện viên**: tìm và lọc chiến dịch, đăng ký theo vị trí, xác nhận giữ chỗ, vào danh sách chờ, rút đơn, xem lịch trình, nhận và nộp công việc, điểm danh bằng ảnh và vị trí, tích Điểm Phước và đổi quà.

**Nhà hảo tâm**: quyên góp bằng chuyển khoản VietQR, app tự báo khi ngân hàng xác nhận, xem lịch sử và biên nhận, góp ẩn danh, gửi hồ sơ y tế cần hỗ trợ.

**Ban tổ chức** (Tài khoản → Dành cho ban tổ chức): tạo tổ chức, mời thành viên, soạn chiến dịch, duyệt tình nguyện viên, giao việc, thiết lập điểm danh, đăng tin, bật quyên góp, xử lý giao dịch chưa khớp.

**Quản trị NOI** (cùng mục, chỉ tài khoản quản trị thấy): duyệt chiến dịch, duyệt xác minh, xử lý đổi quà, trả lời hỗ trợ, quản lý kho quà, chọn chiến dịch nổi bật.

## Đưa vào hoạt động: việc cần bạn cung cấp

| Việc | Vì sao cần bạn |
| --- | --- |
| Máy chủ, tên miền có HTTPS | Nơi chạy API và database. Hướng dẫn: [backend/README.md](../backend/README.md) |
| Tài khoản SePay Bank Hub | Nhận quyên góp thật. Tiền về thẳng tài khoản tổ chức |
| Hộp thư gửi (SMTP) | Gửi mã đặt lại mật khẩu |
| Khóa Claude Console (không bắt buộc) | Bật trợ lý NOI AI, tính phí theo lượng dùng |
| Tài khoản Apple Developer, Google Play | Đưa app lên cửa hàng |
| Mã ứng dụng (`bundleIdentifier`, `package`) | Chọn một lần, không đổi được sau khi phát hành |
| Rà soát pháp lý | Điều khoản và chính sách quyền riêng tư (`src/features/account/legal.ts`) mô tả đúng cách app hoạt động nhưng chưa được luật sư duyệt |

Sau khi máy chủ chạy: đăng ký tài khoản của bạn trong app, rồi trên máy chủ chạy `npm run admin:grant -- email-cua-ban` để thành quản trị viên và `npm run seed:gifts` để tạo quà ban đầu.

## Quy trình vận hành

1. Người đại diện xác minh danh tính, tạo tổ chức và gửi giấy tờ. Quản trị viên duyệt.
2. Tổ chức soạn chiến dịch và gửi duyệt. Quản trị viên đăng hoặc trả lại kèm lý do.
3. Muốn nhận quyên góp, tổ chức phải được xác minh và liên kết tài khoản ngân hàng.
4. Chuyển khoản sai nội dung nằm ở **Giao dịch chưa khớp**; ban tổ chức nhập mã đối chiếu để ghép lại.
5. Người được chọn có 48 giờ để xác nhận tham gia. Quá hạn, chỗ được mở lại tự động.
6. Kết thúc chiến dịch: người đã check-out được cộng điểm tự động, người còn lại xác nhận thủ công.

## Đã kiểm thử

- App: kiểm thử tự động cho quy tắc nghiệp vụ, phiên đăng nhập và xử lý lỗi mạng.
- Máy chủ: kiểm thử đơn vị và kiểm thử toàn hệ thống trên PostgreSQL thật, gồm quyền truy cập chéo giữa các tổ chức, tiền về trùng, thiếu, thừa, trễ, và hai người tranh chỗ cuối cùng.
- Trình duyệt, khổ điện thoại: đi qua đăng ký, đăng nhập, đăng ký tình nguyện, quyên góp, soạn và duyệt chiến dịch.

## Chưa kiểm thử hoặc chưa có

- **Chưa thử trên điện thoại thật**: camera, GPS và quyền truy cập cần thử trên ít nhất một iPhone và một máy Android trước khi phát hành.
- **Chưa thử với SePay thật**: mới dùng thông báo giả lập đúng định dạng. Hãy chuyển thử một khoản nhỏ khi có tài khoản.
- **Chưa thử trợ lý AI và email với dịch vụ thật**, vì chưa có khóa.
- **Bản Docker chưa dựng thử** do Docker không chạy trên máy phát triển. Cài đặt tương đương không có gói phát triển đã chạy được.
- Chưa có thông báo đẩy ra màn hình khóa; thông báo nằm trong app.
- Nhập phân công từ Excel có ở API, chưa có nút trong app. File mẫu cần được điền và lưu lại bằng Excel trước khi tải lên; file mẫu gốc chưa lưu lại không đọc được.
- Ứng dụng chỉ có tiếng Việt.
