import { NextResponse } from "next/server";
import { logSync, mergeSyncXml } from "@/lib/sync";
import { jsonError, logSyncError, requireSyncPeer } from "@/lib/api";

export const dynamic = "force-dynamic";

// Peer gửi XML tới đây để ĐẨY dữ liệu vào máy chủ hiện tại.
export async function POST(req: Request) {
  const peer = await requireSyncPeer(req);
  if (peer instanceof NextResponse) return peer;

  const xml = await req.text();
  if (!xml || xml.trim().length === 0) {
    return jsonError("Body rỗng", 400);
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
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    return logSyncError("push", e, peer.id);
  }
}
