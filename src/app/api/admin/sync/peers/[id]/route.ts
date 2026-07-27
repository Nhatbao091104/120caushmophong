import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const pid = Number(id);
  if (!Number.isFinite(pid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const body = await req.json();
  const set: Record<string, unknown> = {};
  if (typeof body.name === "string") set.name = body.name.trim();
  if (typeof body.baseUrl === "string")
    set.baseUrl = body.baseUrl.trim().replace(/\/$/, "");
  if (typeof body.token === "string") set.token = body.token;
  if (typeof body.enabled === "boolean") set.enabled = body.enabled;
  const [row] = await db
    .update(syncPeers)
    .set(set)
    .where(eq(syncPeers.id, pid))
    .returning();
  return NextResponse.json({ peer: row });
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const pid = Number(id);
  if (!Number.isFinite(pid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  await db.delete(syncPeers).where(eq(syncPeers.id, pid));
  return NextResponse.json({ ok: true });
}
