import { NextResponse } from "next/server";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { desc, isNull } from "drizzle-orm";
import { errorMessage, jsonError, parseLicenseClass, requireAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;
  const list = await db
    .select()
    .from(courses)
    .where(isNull(courses.deletedAt))
    .orderBy(desc(courses.createdAt));
  return NextResponse.json({ courses: list });
}

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;
  const body = await req.json();
  const { code, name, licenseClass, examDate } = body ?? {};
  if (!code || !name) {
    return jsonError("Thiếu mã khóa hoặc tên khóa", 400);
  }
  const cls = parseLicenseClass(licenseClass ?? "B");
  if (!cls) {
    return jsonError("Hạng chỉ chấp nhận B hoặc B1", 400);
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
    return jsonError(
      `Không thể tạo khóa: ${errorMessage(e)}. Có thể mã khóa đã tồn tại.`,
      400,
    );
  }
}
