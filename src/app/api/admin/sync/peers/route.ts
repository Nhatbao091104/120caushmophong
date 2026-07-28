import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import { getAdminSession } from "@/lib/auth";
import { apiHandler, errorMessage, readJsonBody } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async () => {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const rows = await db
    .select()
    .from(syncPeers)
    .orderBy(desc(syncPeers.createdAt));
  return NextResponse.json({ peers: rows });
});

export const POST = apiHandler(async (req: Request) => {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const body = await readJsonBody(req);
  const { name, baseUrl, token } = body;
  if (!name || !baseUrl) {
    return NextResponse.json(
      { error: "Thiếu name hoặc baseUrl" },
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
    console.error("[api] Không tạo được peer đồng bộ:", e);
    return NextResponse.json(
      { error: `Không tạo được: ${errorMessage(e)}` },
      { status: 400 },
    );
  }
});
