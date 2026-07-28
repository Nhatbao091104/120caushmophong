import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import { errorMessage, jsonError, requireAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await requireAdmin();
  if (s instanceof NextResponse) return s;
  const rows = await db
    .select()
    .from(syncPeers)
    .orderBy(desc(syncPeers.createdAt));
  return NextResponse.json({ peers: rows });
}

export async function POST(req: Request) {
  const s = await requireAdmin();
  if (s instanceof NextResponse) return s;
  const body = await req.json();
  const { name, baseUrl, token } = body ?? {};
  if (!name || !baseUrl) {
    return jsonError("Thiếu name hoặc baseUrl", 400);
  }
  try {
    const [row] = await db
      .insert(syncPeers)
      .values({
        name: String(name).trim(),
        baseUrl: String(baseUrl).trim().replace(/\/$/, ""),
        token: token ? String(token) : randomBytes(24).toString("hex"),
      })
      .returning();
    return NextResponse.json({ peer: row });
  } catch (e) {
    return jsonError(`Không tạo được: ${errorMessage(e)}`, 400);
  }
}
