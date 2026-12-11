# Báo cáo CloudTask

Báo cáo BTL môn Cloud Computing về ứng dụng quản lý công việc cá nhân CloudTask, sử dụng Cloudflare Workers và D1.

## Nội dung

1. Giới thiệu đề tài.
2. Cơ sở lý thuyết, công nghệ và lý do lựa chọn kiến trúc Serverless.
3. Phân tích và thiết kế hệ thống.
4. Cấu hình, chạy Workers/D1 local và triển khai lên Cloudflare.
5. Thực nghiệm và đánh giá: môi trường, kịch bản, kết quả và nhận xét.
6. Kết luận và hướng phát triển.
7. Tài liệu tham khảo.

`main.tex` biên dịch đầy đủ các phần trên. Bản PDF hiện có 35 trang cả bìa, 24 hình và 4 bảng.

## Kết quả kiểm thử

Build thành công. Bộ kiểm thử tự động có 28 ca API (15 SQLite, 8 D1 local, 5 Worker trong workerd) và 9 ca giao diện với backend Node.js/SQLite; cả 37 ca đều đạt. Nhật ký thực tế nằm trong `Evidence/build.txt` và `Evidence/tests.txt`; phiên bản công cụ nằm trong `Evidence/environment.txt`.

Kiểm tra online được trình bày theo các ảnh đã có: health HTTPS, dashboard đã đăng nhập và công việc khớp với truy vấn D1 remote. Phần kết quả phân biệt phạm vi này với kiểm thử tự động local. Báo cáo chưa có số liệu kiểm thử tải, độ trễ theo vị trí người dùng hoặc chi phí vận hành.

## Biên dịch

Từ thư mục chứa `main.tex`, dùng pdfLaTeX:

```powershell
latexmk -pdf -interaction=nonstopmode -halt-on-error -file-line-error -outdir=build main.tex
```

Kết quả nằm tại `build/main.pdf`. File `CloudTask_Report.pdf` là bản đã cập nhật để đọc hoặc nộp.

Khi dùng Overleaf, tải thư mục báo cáo lên, chọn `main.tex` làm Main document và compiler `pdfLaTeX`. Thông tin bìa nằm trong `info.tex` và `Sections/00-Title.tex`.

## Hình minh họa

Sơ đồ `Images/cloudtask-system-design.pdf` mô tả bản triển khai Workers Static Assets, Worker Hono và D1. Có thể dựng lại bằng `scripts/build_system_diagram.py` với Python, PyMuPDF và font Arial trên Windows.

Các ảnh terminal và Dashboard được giữ nguyên trong `Images/`. Một số hình được giới hạn vùng hiển thị bằng tùy chọn `trim` của LaTeX để phần kết quả dễ đọc hơn; file ảnh gốc vẫn đầy đủ.

Các bước local dùng thống nhất `--persist-to ./.local/migration-demo` cho migration, Worker và truy vấn. Cấu hình production bổ sung `APP_ORIGIN` HTTPS, thông tin tài khoản và D1 remote.
