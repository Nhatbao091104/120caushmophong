import { NextResponse } from "next/server";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSessionToken, setAdminCookie, verifyPassword } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { apiHandler, readJsonBody } from "@/lib/api";

export const dynamic = "force-dynamic";

export const POST = apiHandler(async (req: Request) => {
  await ensureSeed();
  const { username, password } = await readJsonBody(req);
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
    return NextResponse.json(
      { error: "Sai tài khoản hoặc mật khẩu" },
      { status: 401 },
    );
  }
  const token = createSessionToken(admin.id, admin.username);
  await setAdminCookie(token);
  return NextResponse.json({ ok: true, id: admin.id, username: admin.username });
});
