# CloudTask

Ứng dụng quản lý công việc cá nhân bằng React, TypeScript và Vite. Backend chạy local bằng Node.js, Hono, Better Auth và SQLite.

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

## Phạm vi hiện tại

- Giao diện tiếng Việt, hỗ trợ điện thoại.
- Thêm, sửa, xóa, hoàn thành công việc; tìm kiếm, lọc và xem thống kê.
- Đăng ký, đăng nhập, ghi nhớ phiên và đăng xuất bằng session cookie HttpOnly.
- Công việc được lưu trong SQLite và giới hạn theo tài khoản đang đăng nhập.
- Web và backend chạy local; chưa có cấu hình triển khai cloud.
