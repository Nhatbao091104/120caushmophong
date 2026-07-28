import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import { getAdminSession } from "@/lib/auth";
import { MIN_PEER_TOKEN_LENGTH } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const rows = await db
    .select()
    .from(syncPeers)
    .orderBy(desc(syncPeers.createdAt));
  return NextResponse.json({ peers: rows });
}

export async function POST(req: Request) {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const body = await req.json();
  const { name, baseUrl, token } = body ?? {};
  if (!name || !baseUrl) {
    return NextResponse.json(
      { error: "Thiếu name hoặc baseUrl" },
      { status: 400 },
    );
  }
  // Token này là toàn bộ xác thực của /api/sync/* nên không cho đặt chuỗi ngắn.
  if (token && String(token).length < MIN_PEER_TOKEN_LENGTH) {
    return NextResponse.json(
      { error: `Token đồng bộ phải dài ít nhất ${MIN_PEER_TOKEN_LENGTH} ký tự` },
      { status: 400 },
    );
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
    return NextResponse.json(
      { error: `Không tạo được: ${e instanceof Error ? e.message : "lỗi"}` },
      { status: 400 },
    );
  }
}
