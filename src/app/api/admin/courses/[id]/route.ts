import { NextResponse } from "next/server";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const sid = Number(id);
  if (!Number.isFinite(sid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const body = await req.json();
  const set: Record<string, unknown> = {};
  if (typeof body.isLocked === "boolean") set.isLocked = body.isLocked;
  if (typeof body.name === "string") set.name = body.name.trim();
  if (typeof body.examDate === "string") set.examDate = body.examDate;
  if (typeof body.licenseClass === "string") {
    const cls = body.licenseClass.toUpperCase();
    if (cls === "B" || cls === "B1") set.licenseClass = cls;
  }
  if (Object.keys(set).length === 0)
    return NextResponse.json({ error: "Không có gì để cập nhật" }, {
      status: 400,
    });
  set.updatedAt = new Date();
  const [row] = await db
    .update(courses)
    .set(set)
    .where(eq(courses.id, sid))
    .returning();
  return NextResponse.json({ course: row });
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const sid = Number(id);
  if (!Number.isFinite(sid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  // Soft delete để đồng bộ được về các peer
  const now = new Date();
  await db
    .update(courses)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(courses.id, sid));
  return NextResponse.json({ ok: true });
}
