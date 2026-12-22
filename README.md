# NOI – Kết nối tình nguyện và quyên góp

Ứng dụng di động (iOS, Android) cùng máy chủ API cho tình nguyện viên, nhà hảo tâm, ban tổ chức và đội ngũ quản trị NOI.

- **App**: Expo SDK 58, React Native, TypeScript, Expo Router, TanStack Query – thư mục `src/`
- **Máy chủ**: NestJS 12, Fastify, PostgreSQL 17, Drizzle ORM – thư mục [`backend/`](backend/README.md)

Dành cho chủ sản phẩm: đọc [docs/ban-giao.md](docs/ban-giao.md) trước.

## Chạy thử trên máy

Cần Node.js 24 trở lên và Docker Desktop (hoặc một PostgreSQL 17 có sẵn).

```bash
# 1. Máy chủ
cd backend
npm ci
cp .env.example .env          # rồi điền DATABASE_URL và hai khóa JWT
docker compose up -d          # chạy PostgreSQL
npm run build
npm run db:deploy             # tạo bảng
npm run seed:demo             # dữ liệu và tài khoản mẫu, chỉ dùng khi phát triển
npm run start:dev             # http://localhost:3000

# 2. App (cửa sổ lệnh khác, ở thư mục gốc)
npm ci
npx expo start                # nhấn "w" để mở web, hoặc quét mã bằng bản development build
```

Chỉ xem thử hoặc trình diễn, không sửa mã: dùng `npm run start:fast`. App chạy mượt gần như bản phát hành, đổi lại không tự cập nhật khi sửa mã.

Lần đóng gói đầu tiên lâu nhất, các lần sau dùng lại bộ nhớ đệm. Chỉ thêm `--clear` khi app báo lỗi lạ, vì nó xóa bộ nhớ đệm đó.

Bản web chỉ để xem thử khi phát triển (phiên đăng nhập lưu trong trình duyệt), không phải bản phát hành.

App tự gọi cổng 3000 của máy đang chạy Expo. Muốn dùng máy chủ khác, tạo `.env.local` từ `.env.example`.

Tài khoản mẫu do `seed:demo` tạo (mật khẩu `noi-demo-2026`):

| Vai trò | Email |
| --- | --- |
| Tình nguyện viên | `tinhnguyen@noi.test` |
| Ban tổ chức | `tochuc@noi.test` |
| Quản trị viên | `admin@noi.test` |

Lệnh `seed:demo` từ chối chạy khi `NODE_ENV=production`.

## Kiểm tra trước khi gửi thay đổi

```bash
npm run typecheck && npm run lint && npm test
cd backend && npm run typecheck && npm run lint && npm test && npm run test:e2e
```

`test:e2e` cần một database riêng có tên kết thúc bằng `_test` (biến `TEST_DATABASE_URL`) vì dữ liệu trong đó bị xóa sau mỗi lần chạy. GitHub Actions chạy đủ các bước này: `.github/workflows/ci.yml`.

## Cấu trúc

```
src/app/         Màn hình theo đường dẫn (Expo Router)
src/features/    Mỗi nghiệp vụ một thư mục; model.ts là quy tắc thuần, có kiểm thử
src/lib/api/     Gọi API, làm mới phiên đăng nhập, kiểu dữ liệu
src/lib/auth/    Phiên đăng nhập, lưu token an toàn
src/components/  Thành phần dùng chung
tests/           Kiểm thử quy tắc của app
backend/         Máy chủ API
docs/            Tài liệu nghiệp vụ và bàn giao
```

## Đóng gói phát hành

1. Đặt `ios.bundleIdentifier` và `android.package` trong `app.json`. Hai mã này không đổi được sau khi lên cửa hàng.
2. Thay `https://api.example.com` trong `eas.json` bằng địa chỉ API thật (bắt buộc HTTPS).
3. Chạy `npx eas-cli@latest build --profile preview` để có bản cài thử, `--profile production` để gửi lên cửa hàng.

Thư mục `android/` và `ios/` được Expo sinh ra; không sửa tay.
