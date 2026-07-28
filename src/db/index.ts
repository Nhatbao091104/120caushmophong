import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

// Kết nối PostgreSQL — cần biến môi trường DATABASE_URL.
// Trên Vercel: thêm DATABASE_URL trong Project Settings → Environment Variables
// (Vercel Postgres / Neon / Supabase đều cấp sẵn chuỗi kết nối này).
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "Thiếu biến môi trường DATABASE_URL.\n" +
      "- Chạy local nhanh nhất: `docker compose up -d` (đã có sẵn .env trỏ vào Postgres của Docker).\n" +
      "- Hoặc tạo file .env (xem .env.example) trỏ tới Postgres cloud (Neon/Supabase/Vercel Postgres).\n" +
      "- Khi deploy Vercel: khai báo DATABASE_URL trong Project Settings → Environment Variables.",
  );
}

// Hầu hết nhà cung cấp PostgreSQL dùng chung cho Vercel (Neon, Supabase, Vercel
// Postgres,...) yêu cầu SSL. Nếu chuỗi kết nối đã có "sslmode=" thì để `pg` tự
// đọc; nếu không, tự bật SSL khi chạy production để tránh lỗi kết nối.
const needsExplicitSsl =
  !/sslmode=/.test(connectionString) &&
  (process.env.NODE_ENV === "production" || process.env.VERCEL === "1");

const globalForDb = globalThis as typeof globalThis & {
  __pgPool?: Pool;
};

// Mặc định vẫn xác thực chứng chỉ máy chủ; chỉ bỏ qua khi người vận hành chủ
// động đặt DATABASE_SSL_INSECURE=1 (ví dụ database nội bộ dùng chứng chỉ tự ký).
const allowInsecureSsl = process.env.DATABASE_SSL_INSECURE === "1";

const pool =
  globalForDb.__pgPool ??
  new Pool({
    connectionString,
    ssl: needsExplicitSsl
      ? { rejectUnauthorized: !allowInsecureSsl }
      : undefined,
    max: process.env.VERCEL === "1" ? 3 : 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__pgPool = pool;
}

export const db = drizzle(pool);
