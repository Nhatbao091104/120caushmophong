import { NextResponse } from "next/server";
import { db } from "@/db";
import { courses, students, examSessions } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import { apiHandler, readJsonBody } from "@/lib/api";

export const dynamic = "force-dynamic";

export const DELETE = apiHandler(async (
  _req: Request,
  ctx: { params: Promise<{ id: string; sid: string }> },
) => {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id, sid } = await ctx.params;
  const cid = Number(id);
  const stid = Number(sid);
  if (!Number.isFinite(cid) || !Number.isFinite(stid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const [course] = await db.select().from(courses).where(eq(courses.id, cid));
  if (!course)
    return NextResponse.json({ error: "Không tìm thấy khóa" }, {
      status: 404,
    });
  if (course.isLocked)
    return NextResponse.json({ error: "Khóa đã bị khóa" }, { status: 400 });
  const now = new Date();
  const [removed] = await db
    .update(students)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(students.id, stid), eq(students.courseId, cid)))
    .returning();
  if (!removed)
    return NextResponse.json({ error: "Không tìm thấy học viên" }, {
      status: 404,
    });
  // Xóa (mềm) luôn toàn bộ phiên thi của học viên này để không còn hiện
  // trong "Danh sách phiên thi gần đây" hay bất kỳ báo cáo nào khác.
  await db
    .update(examSessions)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(examSessions.studentId, stid));
  return NextResponse.json({ ok: true });
});

// Admin duyệt (hoặc thu hồi) quyền cho học viên thi lại lần nữa.
export const PATCH = apiHandler(async (
  req: Request,
  ctx: { params: Promise<{ id: string; sid: string }> },
) => {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id, sid } = await ctx.params;
  const cid = Number(id);
  const stid = Number(sid);
  if (!Number.isFinite(cid) || !Number.isFinite(stid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const body = await readJsonBody(req);
  if (typeof body.retakeApproved !== "boolean") {
    return NextResponse.json(
      { error: "Thiếu trường retakeApproved" },
      { status: 400 },
    );
  }
  const [course] = await db.select().from(courses).where(eq(courses.id, cid));
  if (!course)
    return NextResponse.json({ error: "Không tìm thấy khóa" }, {
      status: 404,
    });
  const now = new Date();
  const [row] = await db
    .update(students)
    .set({ retakeApproved: body.retakeApproved, updatedAt: now })
    .where(and(eq(students.id, stid), eq(students.courseId, cid)))
    .returning();
  if (!row)
    return NextResponse.json({ error: "Không tìm thấy học viên" }, {
      status: 404,
    });
  return NextResponse.json({ ok: true, student: row });
});
