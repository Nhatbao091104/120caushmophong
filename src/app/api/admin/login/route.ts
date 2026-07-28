import { NextResponse } from "next/server";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSessionToken, setAdminCookie, verifyPassword } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

// Chặn dò mật khẩu: tối đa 10 lần sai / 15 phút cho mỗi IP.
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0].trim() : "") || "unknown";
}

function tooManyAttempts(key: string): boolean {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < Date.now()) return false;
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(key: string) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count++;
}

export async function POST(req: Request) {
  await ensureSeed();
  const key = clientKey(req);
  if (tooManyAttempts(key)) {
    return NextResponse.json(
      { error: "Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút." },
      { status: 429 },
    );
  }
  const { username, password } = await req.json().catch(() => ({
    username: "",
    password: "",
  }));
  if (!username || !password) {
    return NextResponse.json(
      { error: "Nhập tài khoản và mật khẩu" },
      { status: 400 },
    );
  }
  const [admin] = await db
    .select()
    .from(admins)
    .where(eq(admins.username, String(username).trim()));
  if (!admin || !verifyPassword(String(password), admin.passwordHash)) {
    recordFailure(key);
    return NextResponse.json(
      { error: "Sai tài khoản hoặc mật khẩu" },
      { status: 401 },
    );
  }
  attempts.delete(key);
  const token = createSessionToken(admin.id, admin.username);
  await setAdminCookie(token);
  return NextResponse.json({ ok: true, id: admin.id, username: admin.username });
}
