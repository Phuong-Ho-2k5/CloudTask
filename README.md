# CloudTask

Ứng dụng quản lý công việc cá nhân, giao diện tiếng Việt và hỗ trợ điện thoại.

**Web deploy:** [cloudtask.neon-workers-seminar.workers.dev](https://cloudtask.neon-workers-seminar.workers.dev)

## Tính năng và công nghệ

- Đăng ký, đăng nhập, duy trì phiên và đăng xuất bằng cookie HttpOnly.
- Thêm, sửa, xóa, hoàn thành công việc; tìm kiếm, lọc và xem thống kê.
- Lưu dữ liệu riêng theo từng tài khoản.
- **Frontend:** React, TypeScript, Vite. **Backend:** Hono, Better Auth.
- **Môi trường chạy:** Node.js + SQLite trên máy; Cloudflare Workers + D1 trên cloud.

## Chạy trên máy

Yêu cầu **Node.js 24.x** và **npm**. Từ thư mục gốc dự án:

```powershell
npm run setup
npm run dev
```

Mở **http://localhost:8788** và đăng ký tài khoản mới. Web chạy ở cổng `8788`, API ở `3000`; Vite chuyển tiếp `/api/*` đến API. Nhấn `Ctrl+C` để dừng.

`setup` cài dependency, tạo `api/.env` với secret ngẫu nhiên nếu chưa có và áp dụng migration. Dữ liệu lưu tại `api/data/cloudtask.sqlite`, được giữ khi khởi động lại. Xem cấu hình tại [api/.env.example](api/.env.example).

## Chạy Workers + D1 local (tùy chọn)

Sau `npm run setup`, chạy các lệnh sau tại thư mục gốc; không cần tài khoản Cloudflare:

```powershell
node -e "const fs = require('node:fs'); if (!fs.existsSync('.dev.vars')) fs.writeFileSync('.dev.vars', 'BETTER_AUTH_SECRET=' + require('node:crypto').randomBytes(48).toString('base64url') + '\n', { flag: 'wx' });"
npm run db:migrate:cloudflare
npm run dev:cloudflare
```

Mở **http://localhost:8787**. Cấu hình dùng [wrangler.jsonc](wrangler.jsonc), secret lấy từ `.dev.vars`. Sau khi sửa frontend, chạy lại `npm run dev:cloudflare` để build lại.

## Kiểm tra

```powershell
npm run build
npm run test:browser:install
npm test
```

`npm test` kiểm tra API (SQLite, Workers/D1) và trình duyệt bằng database kiểm thử riêng. Có thể chạy riêng `npm run test:api`, `npm run test:web` hoặc `npm run test:cloudflare`.

Khi server tương ứng đang chạy, dùng `npm run test:http` (Node.js) hoặc `npm run test:http:cloudflare` (Workers) để kiểm tra HTTP bằng Postman CLI. Các lệnh này tạo tài khoản kiểm thử trong database của server.

## Deploy Cloudflare

Bản web sử dụng **Cloudflare Workers** và **D1** (`cloudtask-db`), cấu hình tại [wrangler.production.jsonc](wrangler.production.jsonc). Sau khi setup, đăng nhập tài khoản Cloudflare có quyền với Worker và database đã cấu hình rồi chạy:

```powershell
node api/node_modules/wrangler/bin/wrangler.js login
npm run build:cloudflare
npm run secret:cloudflare
node api/node_modules/wrangler/bin/wrangler.js d1 migrations apply cloudtask-db --remote --config ./wrangler.production.jsonc
node api/node_modules/wrangler/bin/wrangler.js deploy --config ./wrangler.production.jsonc --secrets-file ./.local/cloudflare-deploy/secrets.json
```

Nếu triển khai sang tài khoản khác, cập nhật `account_id`, `database_id` và `APP_ORIGIN` trong cấu hình production. `build:cloudflare` chỉ build và chạy dry-run; lệnh `deploy` mới đưa ứng dụng lên cloud.

## Lưu ý dữ liệu

- SQLite, D1 local (`.wrangler/state/`) và D1 remote độc lập; tài khoản và dữ liệu không tự đồng bộ.
- Không xóa file database hoặc `.wrangler/state/` nếu muốn giữ dữ liệu local.
- Không commit `api/.env`, `.dev.vars`, database hay thư mục `.local/`. Giữ file `.local/cloudflare-deploy/secrets.json` để tái sử dụng secret qua các lần deploy.
- Khi đổi schema, thêm migration mới trong `api/migrations/`.
