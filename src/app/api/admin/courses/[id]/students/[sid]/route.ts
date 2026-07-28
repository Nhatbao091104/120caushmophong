import { NextResponse } from "next/server";
import { db } from "@/db";
import { courses, students, examSessions } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { jsonError, parseId, requireAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string; sid: string }> },
) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;
  const { id, sid } = await ctx.params;
  const cid = parseId(id);
  if (cid instanceof NextResponse) return cid;
  const stid = parseId(sid);
  if (stid instanceof NextResponse) return stid;
  const [course] = await db.select().from(courses).where(eq(courses.id, cid));
  if (!course)
    return jsonError("Không tìm thấy khóa", 404);
  if (course.isLocked)
    return jsonError("Khóa đã bị khóa", 400);
  const now = new Date();
  await db
    .update(students)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(students.id, stid), eq(students.courseId, cid)));
  // Xóa (mềm) luôn toàn bộ phiên thi của học viên này để không còn hiện
  // trong "Danh sách phiên thi gần đây" hay bất kỳ báo cáo nào khác.
  await db
    .update(examSessions)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(examSessions.studentId, stid));
  return NextResponse.json({ ok: true });
}

// Admin duyệt (hoặc thu hồi) quyền cho học viên thi lại lần nữa.
export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string; sid: string }> },
) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;
  const { id, sid } = await ctx.params;
  const cid = parseId(id);
  if (cid instanceof NextResponse) return cid;
  const stid = parseId(sid);
  if (stid instanceof NextResponse) return stid;
  const body = await req.json().catch(() => ({}));
  if (typeof body.retakeApproved !== "boolean") {
    return jsonError("Thiếu trường retakeApproved", 400);
  }
  const [course] = await db.select().from(courses).where(eq(courses.id, cid));
  if (!course)
    return jsonError("Không tìm thấy khóa", 404);
  const now = new Date();
  const [row] = await db
    .update(students)
    .set({ retakeApproved: body.retakeApproved, updatedAt: now })
    .where(and(eq(students.id, stid), eq(students.courseId, cid)))
    .returning();
  if (!row)
    return jsonError("Không tìm thấy học viên", 404);
  return NextResponse.json({ ok: true, student: row });
}
