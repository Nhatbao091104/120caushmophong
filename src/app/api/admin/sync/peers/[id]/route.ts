import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { parseId, requireAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const s = await requireAdmin();
  if (s instanceof NextResponse) return s;
  const { id } = await ctx.params;
  const pid = parseId(id);
  if (pid instanceof NextResponse) return pid;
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
  const s = await requireAdmin();
  if (s instanceof NextResponse) return s;
  const { id } = await ctx.params;
  const pid = parseId(id);
  if (pid instanceof NextResponse) return pid;
  await db.delete(syncPeers).where(eq(syncPeers.id, pid));
  return NextResponse.json({ ok: true });
}
