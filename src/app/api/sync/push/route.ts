import { NextResponse } from "next/server";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logSync, mergeSyncXml } from "@/lib/sync";
import { apiHandler, errorMessage } from "@/lib/api";

export const dynamic = "force-dynamic";

// Peer gửi XML tới đây để ĐẨY dữ liệu vào máy chủ hiện tại.
export const POST = apiHandler(async (req: Request) => {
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

  const xml = await req.text();
  if (!xml || xml.trim().length === 0) {
    return NextResponse.json({ error: "Body rỗng" }, { status: 400 });
  }

  try {
    const report = await mergeSyncXml(xml);
    await logSync(
      "push",
      report.errors.length > 0 ? "error" : "success",
      report.counts,
      `Nhận từ ${peer.name}: ${report.inserted.courses + report.inserted.students + report.inserted.sessions} mới, ${report.updated.courses + report.updated.students + report.updated.sessions} cập nhật, ${report.skipped.courses + report.skipped.students + report.skipped.sessions} bỏ qua`,
      peer.id,
    );
    return NextResponse.json({ ok: report.errors.length === 0, report });
  } catch (e) {
    const msg = errorMessage(e);
    console.error("[api] Merge XML từ peer thất bại:", e);
    await logSync(
      "push",
      "error",
      { courses: 0, students: 0, sessions: 0 },
      msg,
      peer.id,
    );
    return NextResponse.json({ error: msg }, { status: 500 });
  }
});
