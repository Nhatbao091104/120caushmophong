import "dotenv/config";
import type { Config } from "drizzle-kit";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "Thiếu biến môi trường DATABASE_URL. Tạo file .env (xem .env.example) hoặc khai báo DATABASE_URL trong phần Environment Variables của Vercel.",
  );
}

export default {
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
} satisfies Config;
