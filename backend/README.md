# NOI API

NestJS 12, Fastify, PostgreSQL 17, Drizzle ORM.

## Lệnh thường dùng

| Lệnh | Việc |
| --- | --- |
| `npm run start:dev` | Chạy và tự tải lại khi sửa mã |
| `npm run build` / `npm run start:prod` | Đóng gói / chạy bản đóng gói |
| `npm run db:generate` | Tạo migration sau khi sửa `src/database/schema` |
| `npm run db:deploy` | Áp dụng migration (dùng cho mọi môi trường, cần `build` trước) |
| `npm run seed:gifts` | Tạo danh mục quà ban đầu |
| `npm run seed:demo` | Tạo dữ liệu và tài khoản mẫu; bị chặn ở production |
| `npm run admin:grant -- email` | Cấp quyền quản trị cho tài khoản đã đăng ký |
| `npm test` / `npm run test:e2e` | Kiểm thử đơn vị / toàn hệ thống |

Biến môi trường và ý nghĩa: `.env.example`. Máy chủ kiểm tra cấu hình lúc khởi động và dừng ngay nếu thiếu.

## Các nhóm chức năng

| Thư mục | Chức năng |
| --- | --- |
| `auth`, `users` | Đăng ký, đăng nhập, phiên theo thiết bị, đặt lại mật khẩu, hồ sơ, xóa tài khoản |
| `organizations`, `verification` | Tổ chức, thành viên và vai trò, lời mời, xác minh giấy tờ |
| `campaigns`, `applications` | Chiến dịch, vị trí, lịch trình, bản tin, đăng ký và danh sách chờ |
| `tasks` | Công việc, phân công (kể cả nhập Excel), nộp minh chứng, duyệt |
| `donations` | Quyên góp VietQR qua SePay, đối soát, giao dịch chưa khớp, VNPAY |
| `rewards` | Điểm Phước, quà, đổi quà |
| `media`, `mail`, `notifications`, `scheduler` | Ảnh, email, thông báo trong app, việc định kỳ |
| `assistant`, `support` | Trợ lý NOI AI, yêu cầu hỗ trợ |

## Quy ước API

- Đăng nhập trả `accessToken` (15 phút) và `refreshToken` (30 ngày, đổi mới mỗi lần dùng; token vừa thay được gửi lại trong 60 giây phòng khi mất mạng, sau đó dùng lại sẽ thu hồi cả phiên).
- Kết quả thường nằm trong `data`, phân trang trong `meta`. Lỗi có dạng `{ code, message, requestId, details? }`; `message` là tiếng Việt, hiển thị được cho người dùng; `requestId` dùng để tra log.
- `GET /health` kiểm tra máy chủ và database.
- Giới hạn chung 300 yêu cầu/phút mỗi IP, chặt hơn ở đăng nhập và trợ lý.

## Triển khai

```bash
docker build -t noi-api backend
docker run -d --name noi-api -p 3000:3000 --env-file backend/.env -v noi_uploads:/data/uploads noi-api
```

Container tự áp dụng migration rồi mới nhận yêu cầu. Danh sách việc cần làm:

- Đặt `NODE_ENV=production`, `SMTP_URL`, hai khóa JWT khác nhau và ngẫu nhiên (ví dụ `openssl rand -hex 32`).
- Đặt HTTPS phía trước (Nginx, Caddy, Cloudflare) và `TRUST_PROXY=true`. Không đặt giá trị này khi API mở thẳng ra Internet.
- Sao lưu hằng ngày cả PostgreSQL và thư mục ảnh (`/data/uploads`).
- Khai báo với SePay địa chỉ `POST https://<tên-miền>/payments/sepay/bank-hub/ipn` và khóa trong `SEPAY_BANKHUB_IPN_API_KEY`.
- Hiện chạy **một** bản API: bộ đếm giới hạn truy cập nằm trong bộ nhớ và ảnh lưu trên ổ đĩa. Muốn chạy nhiều bản cần chuyển hai phần này sang Redis và kho lưu trữ dùng chung.

## Trợ lý NOI AI

Bỏ trống `ANTHROPIC_API_KEY` thì tính năng tự tắt và app hướng người dùng sang mục Hỗ trợ. Để bật khi phát triển hoặc trên máy chủ, tạo khóa tại Claude Console và đặt vào `ANTHROPIC_API_KEY`. Mô hình mặc định `claude-opus-5-6` yêu cầu tổ chức trên Claude Console cho phép lưu dữ liệu 30 ngày; đổi bằng `ASSISTANT_MODEL`. Chi tiết: [docs/noi-ai.md](../docs/noi-ai.md).

## Lỗ hổng đã biết

`npm audit` còn báo ba mục trong `exceljs` (giải nén, sinh mã `uuid`). Bản vá hiện chỉ có cách hạ cấp thư viện. API không giải nén ra ổ đĩa, chỉ đọc file tối đa 1 MB do ban tổ chức tải lên, nên không khai thác được theo cách đã công bố. Kiểm tra lại khi `exceljs` ra bản mới.
