import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import { apiHandler, readJsonBody } from "@/lib/api";

export const dynamic = "force-dynamic";

export const PATCH = apiHandler(async (
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const pid = Number(id);
  if (!Number.isFinite(pid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const body = await readJsonBody(req);
  const set: Record<string, unknown> = {};
  if (typeof body.name === "string") set.name = body.name.trim();
  if (typeof body.baseUrl === "string")
    set.baseUrl = body.baseUrl.trim().replace(/\/$/, "");
  if (typeof body.token === "string") set.token = body.token;
  if (typeof body.enabled === "boolean") set.enabled = body.enabled;
  if (Object.keys(set).length === 0)
    return NextResponse.json({ error: "Không có gì để cập nhật" }, {
      status: 400,
    });
  const [row] = await db
    .update(syncPeers)
    .set(set)
    .where(eq(syncPeers.id, pid))
    .returning();
  if (!row)
    return NextResponse.json({ error: "Không tìm thấy peer" }, { status: 404 });
  return NextResponse.json({ peer: row });
});

export const DELETE = apiHandler(async (
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const pid = Number(id);
  if (!Number.isFinite(pid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const [row] = await db
    .delete(syncPeers)
    .where(eq(syncPeers.id, pid))
    .returning();
  if (!row)
    return NextResponse.json({ error: "Không tìm thấy peer" }, { status: 404 });
  return NextResponse.json({ ok: true });
});
