import { NextResponse } from "next/server";
import { buildSyncXml, logSync } from "@/lib/sync";
import { logSyncError, parseSince, requireSyncPeer } from "@/lib/api";

export const dynamic = "force-dynamic";

// Đầu này được peer khác gọi tới để KÉO dữ liệu từ máy chủ hiện tại.
// Header bắt buộc: X-Sync-Token: <shared secret>
// Query: ?since=<ISO> để lấy delta.
export async function GET(req: Request) {
  const peer = await requireSyncPeer(req);
  if (peer instanceof NextResponse) return peer;
  const since = parseSince(new URL(req.url));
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
    return logSyncError("pull", e, peer.id);
  }
}
