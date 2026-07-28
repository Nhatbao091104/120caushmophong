import { NextResponse } from "next/server";
import { buildSyncXml, logSync } from "@/lib/sync";
import { parseSince, requireAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;
  const since = parseSince(new URL(req.url));
  const { xml, counts, generatedAt } = await buildSyncXml({
    since,
    sourceName: `admin-export-by-${session.username}`,
  });
  await logSync("export", "success", counts, `Admin xuất file XML`);
  const fname = `sync-${generatedAt
    .toISOString()
    .replace(/[:.]/g, "-")}.xml`;
  return new Response(xml, {
    status: 200,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "content-disposition": `attachment; filename="${fname}"`,
    },
  });
}
