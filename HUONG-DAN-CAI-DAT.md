# 🚗 HƯỚNG DẪN CÀI ĐẶT & TRIỂN KHAI (PostgreSQL)

Dự án đã được chuyển từ SQLite sang **PostgreSQL** (dùng `pg` + `drizzle-orm/node-postgres`) để có thể chạy trên Vercel — Vercel là môi trường **serverless, không có ổ đĩa ghi bền vững**, nên không thể dùng SQLite (file `.db`) như trước.

## Yêu cầu
- **Node.js** >= 18
- Một database **PostgreSQL** (chọn 1 trong các lựa chọn miễn phí, nhanh nhất):
  - **Vercel Postgres** (Storage → Postgres, ngay trong dashboard Vercel)
  - **Neon** (https://neon.tech) — free tier, tích hợp sẵn với Vercel
  - **Supabase** (https://supabase.com)
  - Hoặc bất kỳ PostgreSQL nào khác bạn tự host

Bạn sẽ nhận được một chuỗi kết nối dạng:
```
postgresql://user:password@host:5432/dbname?sslmode=require
```

---

## Chạy ở máy local — cách nhanh nhất (dùng Docker)

Nếu máy bạn có **Docker Desktop**, đây là cách gần giống SQLite cũ nhất — không cần đăng ký dịch vụ nào:

```
docker compose up -d
npm install
npm run dev
```

File `.env` đã có sẵn trong project, trỏ tới Postgres chạy trong Docker (`docker-compose.yml`) — không cần chỉnh sửa gì thêm. Mở **http://localhost:3000** là chạy được ngay.

> Chưa có Docker Desktop? Tải tại https://www.docker.com/products/docker-desktop/ (miễn phí).

---

## Chạy ở máy local — không dùng Docker (Postgres cloud miễn phí)

### Bước 1: Cài thư viện
```
npm install
```

### Bước 2: Khai báo biến môi trường
Copy `.env.example` thành `.env` rồi điền `DATABASE_URL`:
```
cp .env.example .env
```

### Bước 3: Chạy
```
npm run dev
```

Mở trình duyệt: **http://localhost:3000**

✅ Bảng dữ liệu, 120 tình huống, tài khoản admin sẽ **tự động được tạo** trong lần chạy đầu tiên (không cần chạy migration tay) — xem `src/lib/bootstrap.ts`.

---

## Triển khai lên Vercel

1. Đẩy code này lên một repo GitHub/GitLab.
2. Vào https://vercel.com → **Add New Project** → chọn repo vừa đẩy lên.
3. Trong **Environment Variables**, thêm:
   - `DATABASE_URL` = chuỗi kết nối PostgreSQL của bạn
   - (tuỳ chọn) `ADMIN_COOKIE_SECRET` = một chuỗi ngẫu nhiên dài, dùng để ký cookie đăng nhập admin
4. Bấm **Deploy**.
5. Sau khi deploy xong, mở trang web — lần gọi API đầu tiên sẽ tự tạo bảng + seed dữ liệu.

Nếu bạn dùng **Vercel Postgres**: khi tạo database trong tab Storage, Vercel tự động thêm biến `DATABASE_URL` (và vài biến `POSTGRES_*` khác) vào project — không cần điền tay.

### (Tuỳ chọn) Tạo bảng bằng drizzle-kit thay vì để tự tạo lúc chạy
```
npm run db:push
```
Lệnh này đọc `DATABASE_URL` từ `.env` và đồng bộ schema (`src/db/schema.ts`) trực tiếp vào database — hữu ích nếu bạn muốn kiểm soát schema tách rời khỏi lần chạy đầu của app.

---

## Đăng nhập quản trị

Vào: `/admin/login`

- **Tài khoản:** `admin` (đổi được bằng biến môi trường `ADMIN_USERNAME`)
- **Mật khẩu:** lấy từ biến môi trường `ADMIN_INITIAL_PASSWORD` khi tài khoản admin
  được tạo lần đầu. Nếu không đặt biến này, hệ thống sinh một mật khẩu ngẫu nhiên
  và in ra log server đúng một lần — hãy xem log để lấy mật khẩu.

⚠️ Không có mật khẩu mặc định cố định. Mật khẩu của tài khoản admin đã tồn tại sẽ
không bao giờ bị seed đặt lại; nếu quên mật khẩu, hãy xóa/cập nhật bản ghi trong
bảng `admins`.

⚠️ Bắt buộc đặt `ADMIN_COOKIE_SECRET` (chuỗi ngẫu nhiên ≥ 16 ký tự) ở production —
ứng dụng sẽ báo lỗi khi khởi động nếu thiếu, vì thiếu khóa này thì cookie phiên
đăng nhập admin có thể bị giả mạo.

---

## Database

- Toàn bộ dữ liệu (khóa học, học viên, phiên thi, ngân hàng câu hỏi) lưu trong PostgreSQL bạn khai báo qua `DATABASE_URL`.
- Không còn file `.db` cục bộ nào cả — dữ liệu tồn tại độc lập với lần deploy, phù hợp với môi trường serverless của Vercel.
