import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { buildSyncXml, logSync } from "@/lib/sync";
import { apiHandler, errorMessage } from "@/lib/api";

export const dynamic = "force-dynamic";

// Đầu này được peer khác gọi tới để KÉO dữ liệu từ máy chủ hiện tại.
// Header bắt buộc: X-Sync-Token: <shared secret>
// Query: ?since=<ISO> để lấy delta.
export const GET = apiHandler(async (req: Request) => {
  const token = req.headers.get("x-sync-token") || "";
  if (!token) {
    return NextResponse.json(
      { error: "Thiếu header X-Sync-Token" },
      { status: 401 },
    );
  }
  const [peer] = await db
    .select()
    .from(syncPeers)
    .where(eq(syncPeers.token, token));
  if (!peer || !peer.enabled) {
    return NextResponse.json(
      { error: "Token không hợp lệ hoặc peer bị vô hiệu hóa" },
      { status: 403 },
    );
  }
  const url = new URL(req.url);
  const sinceStr = url.searchParams.get("since");
  let since: Date | undefined = undefined;
  if (sinceStr) {
    const d = new Date(sinceStr);
    if (!isNaN(d.getTime())) since = d;
  }
  try {
    const { xml, counts } = await buildSyncXml({
      since,
      sourceName: `pull-by-${peer.name}`,
    });
    await logSync(
      "pull",
      "success",
      counts,
      `Peer ${peer.name} đã kéo ${counts.courses}C/${counts.students}S/${counts.sessions}E`,
      peer.id,
    );
    return new Response(xml, {
      status: 200,
      headers: {
        "content-type": "application/xml; charset=utf-8",
      },
    });
  } catch (e) {
    const msg = errorMessage(e);
    console.error("[api] Tạo gói XML cho peer thất bại:", e);
    await logSync(
      "pull",
      "error",
      { courses: 0, students: 0, sessions: 0 },
      msg,
      peer.id,
    );
    return NextResponse.json({ error: msg }, { status: 500 });
  }
});
