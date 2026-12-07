# CloudTask

Ứng dụng quản lý công việc cá nhân bằng React, TypeScript và Vite. Backend Hono và Better Auth hỗ trợ hai chế độ: Node.js với SQLite, hoặc Cloudflare Workers với D1.

## Chạy trên máy

Cần Node.js 24 và npm. Chạy từ thư mục gốc:

```powershell
npm run setup
npm run dev
```

Mở http://localhost:8788 để đăng ký hoặc đăng nhập.

`npm run dev` chạy cả web ở cổng 8788 và API ở cổng 3000. Vite chuyển các request `/api/*` tới backend. Nhấn Ctrl+C để dừng cả hai.

Lần đầu chạy setup, ứng dụng tạo `api/.env` với secret ngẫu nhiên và áp dụng migration database. Các lần chạy sau giữ nguyên cấu hình và dữ liệu. Dừng server trước khi cài lại dependency bằng `npm run setup`.

## Kiểm tra

```powershell
npm run build
npm run test:browser:install
npm test
```

Test API dùng database tạm. Test trình duyệt tự chạy web/API ở cổng 8789/3001 với database riêng tại `.local/tests/cloudtask.sqlite`, tách khỏi dữ liệu sử dụng thường ngày.

Các lệnh riêng: `npm run test:api`, `npm run test:web`, `npm run db:migrate`. Khi server local đang chạy và máy có Postman CLI, dùng `npm run test:http` để chạy bộ request HTTP; bộ này tạo tài khoản kiểm thử ngẫu nhiên, dọn công việc tạm và đăng xuất.

## Dữ liệu và tài khoản

Database sử dụng nằm tại `api/data/cloudtask.sqlite`. Tài khoản, phiên và công việc vẫn còn khi khởi động lại server. Không xóa thư mục `api/data/` nếu muốn giữ dữ liệu.

Tài khoản demo trước đây trong trình duyệt không tự trở thành tài khoản backend. Hãy đăng ký tài khoản mới. Ứng dụng không xóa dữ liệu demo cũ trong trình duyệt.

`api/.env`, database và cache kiểm thử được bỏ qua bởi Git. Có thể xem tên biến cấu hình trong `api/.env.example`; không đưa secret hoặc database cá nhân lên Git. Khi sửa schema, thêm migration mới, không sửa migration đã áp dụng.

## Chạy Cloudflare Workers và D1 trên máy

Đã chuyển backend sang Workers/D1; cấu hình hiện tại dùng cho phát triển local. Không cần tài khoản Cloudflare để chạy các lệnh local dưới đây. Cần Node.js 24 và các dependency đã cài bằng `npm run setup`.

Từ thư mục gốc, tạo `.dev.vars` với secret ngẫu nhiên. Lệnh này giữ nguyên file nếu đã tồn tại và không in secret ra terminal:

```powershell
node -e "const fs = require('node:fs'); if (!fs.existsSync('.dev.vars')) fs.writeFileSync('.dev.vars', 'BETTER_AUTH_SECRET=' + require('node:crypto').randomBytes(48).toString('base64url') + '\n', { flag: 'wx' });"
npm run db:migrate:cloudflare
npm run dev:cloudflare
```

Mở **http://localhost:8787**. Dùng đúng hostname này để khớp `APP_ORIGIN`. Lệnh dev build giao diện rồi chạy Wrangler phục vụ cả web và `/api/*` cùng một origin. Sau khi sửa giao diện, dừng rồi chạy lại lệnh dev để build lại. Backend được Wrangler theo dõi thay đổi.

`wrangler.jsonc` khai báo binding `DB`, origin local và vị trí migration `api/migrations/`. Secret `BETTER_AUTH_SECRET` lấy từ `.dev.vars` cạnh file Wrangler, không lấy từ `api/.env`. Xem tên biến trong `.dev.vars.example`. Không commit `.dev.vars`; khi tự tạo secret, dùng giá trị ngẫu nhiên dài ít nhất 32 ký tự.

D1 local được Wrangler lưu dưới `.wrangler/state/`, tách khỏi `api/data/cloudtask.sqlite`. Dừng và chạy lại Wrangler vẫn giữ dữ liệu D1 local. Tài khoản và dữ liệu SQLite cũ không tự chuyển sang D1; đăng ký tài khoản mới để kiểm tra. Không xóa `.wrangler/state/` nếu muốn giữ dữ liệu D1 local.

### Kiểm tra bản Workers

```powershell
npm run test:cloudflare
npm run build:cloudflare
```

`test:cloudflare` chạy kiểm thử với D1 local thật và Worker đã bundle trong `workerd`: xác thực, cookie HTTPS, CRUD, phân quyền, kiểm tra Origin, bộ lọc, tải lại Worker, hết hạn phiên và cấu hình lỗi. Database kiểm thử là tạm, không dùng database phát triển. `npm test` cũng bao gồm các kiểm thử này, SQLite và trình duyệt.

`build:cloudflare` kiểm tra TypeScript, build web và đóng gói Worker bằng `wrangler deploy --dry-run`; chỉ ghi bản build vào `.local/worker-build/`, không deploy.

Khi `npm run dev:cloudflare` đang chạy, mở terminal khác để kiểm tra HTTP bằng bộ request Postman hiện có:

```powershell
npm run test:http:cloudflare
```

Bộ request kiểm tra xác thực, CRUD, tài khoản riêng biệt, dữ liệu không hợp lệ, Origin và thu hồi phiên. Lệnh không gửi báo cáo lên Postman. Nó tạo hai tài khoản kiểm thử mới mỗi lần chạy, xóa công việc tạm và đăng xuất; tài khoản kiểm thử vẫn nằm trong D1 local.

Để chạy lại 9 kịch bản trình duyệt với web và API đang được Wrangler phục vụ:

```powershell
npm run test:web:cloudflare
```

Lệnh này cần cài Chromium bằng `npm run test:browser:install`. Nó dùng D1 local của server đang chạy tại cổng 8787 và tạo dữ liệu kiểm thử ở đó; không chạy trên database remote. Bộ test trình duyệt mặc định trong `npm test` vẫn dùng server Node.js và database kiểm thử riêng.

### Triển khai Cloudflare Workers và D1 remote

Worker `cloudtask` đã được triển khai bằng `wrangler.production.jsonc`, sử dụng D1 remote `cloudtask-db`. URL ứng dụng là `https://cloudtask.neon-workers-seminar.workers.dev`, khớp `APP_ORIGIN`; binding `DB` trỏ đến database đã áp dụng migration. File `wrangler.jsonc` vẫn dành cho local.

Kiểm tra kết nối D1 remote từ thư mục gốc:

```powershell
node api/node_modules/wrangler/bin/wrangler.js d1 info cloudtask-db --config ./wrangler.production.jsonc
node api/node_modules/wrangler/bin/wrangler.js d1 execute cloudtask-db --remote --config ./wrangler.production.jsonc --command "SELECT 1 AS ok"
```

Hai lệnh trên đã chạy thành công; truy vấn trả `ok = 1` và không ghi dữ liệu. Đã áp dụng hai migration lên remote và kiểm tra các bảng xác thực, công việc cùng lịch sử migration. Build, dry-run và deploy đã hoàn tất theo ảnh terminal người dùng cung cấp.

Chuẩn bị `BETTER_AUTH_SECRET` riêng cho cloud bằng lệnh:

```powershell
npm run secret:cloudflare
```

Script `scripts/setup-cloudflare-secret.mjs` tạo secret ngẫu nhiên 64 ký tự trong `.local/cloudflare-deploy/secrets.json`, không hiển thị giá trị trong terminal. Nếu đã có file hợp lệ, script giữ nguyên; nếu file lỗi hoặc secret ngắn hơn 32 ký tự, script báo lỗi và không ghi đè. Thư mục `.local/` đã được Git ignore.

Lệnh deploy đã sử dụng:

```powershell
node api/node_modules/wrangler/bin/wrangler.js deploy --config ./wrangler.production.jsonc --secrets-file ./.local/cloudflare-deploy/secrets.json
```

Secret đã được upload lên Worker và hiển thị `Value encrypted` trong Dashboard. Giữ nguyên file secret qua các lần deploy; không dùng `.dev.vars` làm cách cấp secret production.

Đã có minh chứng online: `/api/health` trả HTTP 200 với `{"ok":true}` và `Cache-Control: no-store`; dashboard hiển thị công việc “Viết report Cloud Computing” ở trạng thái hoàn thành, hạn 10/12/2026. Truy vấn D1 remote trả bản ghi cùng tiêu đề, `status = done` và `due_date = 2026-12-10`. Các kiểm thử tự động API/trình duyệt của repo vẫn chạy trên local.

Database remote độc lập với D1 local và SQLite. Nếu cần chuyển dữ liệu cũ, phải thực hiện xuất/nhập riêng. Các bảng được tạo bằng hai migration hiện có; không chạy trình quản lý migration SQLite local trên D1.

Tham khảo: [D1 và bindings](https://developers.cloudflare.com/d1/get-started/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/).

## Phạm vi hiện tại

- Giao diện tiếng Việt, hỗ trợ điện thoại.
- Thêm, sửa, xóa, hoàn thành công việc; tìm kiếm, lọc và xem thống kê.
- Đăng ký, đăng nhập, ghi nhớ phiên và đăng xuất bằng session cookie HttpOnly.
- Công việc được lưu trong SQLite hoặc D1 theo môi trường chạy và giới hạn theo tài khoản đang đăng nhập.
- Web và backend chạy local trên Node.js/SQLite hoặc Workers/D1; bản cloud đã deploy và có minh chứng health, dashboard đăng nhập cùng dữ liệu công việc trên D1 remote.
