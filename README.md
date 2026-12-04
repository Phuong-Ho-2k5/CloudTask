# CloudTask

Bản web demo quản lý công việc cá nhân bằng React, TypeScript và Vite.

## Chạy trên máy

Cần Node.js 24 và npm. Chạy từ thư mục gốc:

```powershell
npm run setup
npm run dev
```

Mở http://localhost:8788 để đăng ký hoặc đăng nhập.

## Kiểm tra

```powershell
npm run build
npm run test:browser:install
npm test
```

## Phạm vi hiện tại

- Giao diện tiếng Việt, hỗ trợ điện thoại.
- Thêm, sửa, xóa, hoàn thành công việc; tìm kiếm, lọc và xem thống kê.
- Các màn hình tài khoản là demo ngay trong trình duyệt; không dùng mật khẩu thật.
- Dữ liệu lưu trong trình duyệt đang dùng, không đồng bộ sang thiết bị khác.
- Chỉ có frontend; không có backend, API, database hoặc cấu hình triển khai cloud.

Tài nguyên giao diện tham khảo từ dự án `thoaitrantlgt/To_Do`.
