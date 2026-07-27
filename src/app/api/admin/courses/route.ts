import { NextResponse } from "next/server";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { desc, isNull } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const list = await db
    .select()
    .from(courses)
    .where(isNull(courses.deletedAt))
    .orderBy(desc(courses.createdAt));
  return NextResponse.json({ courses: list });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const body = await req.json();
  const { code, name, licenseClass, examDate } = body ?? {};
  if (!code || !name) {
    return NextResponse.json(
      { error: "Thiếu mã khóa hoặc tên khóa" },
      { status: 400 },
    );
  }
  const cls = String(licenseClass ?? "B").toUpperCase();
  if (cls !== "B" && cls !== "B1") {
    return NextResponse.json(
      { error: "Hạng chỉ chấp nhận B hoặc B1" },
      { status: 400 },
    );
  }
  try {
    const [row] = await db
      .insert(courses)
      .values({
        code: String(code).trim().toUpperCase(),
        name: String(name).trim(),
        licenseClass: cls,
        examDate: examDate ? String(examDate) : null,
      })
      .returning();
    return NextResponse.json({ course: row });
  } catch (e) {
    return NextResponse.json(
      {
        error: `Không thể tạo khóa: ${e instanceof Error ? e.message : "lỗi"}. Có thể mã khóa đã tồn tại.`,
      },
      { status: 400 },
    );
  }
}
