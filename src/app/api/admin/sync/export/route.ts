import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { buildSyncXml, logSync } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const url = new URL(req.url);
  const sinceStr = url.searchParams.get("since");
  let since: Date | undefined = undefined;
  if (sinceStr) {
    const d = new Date(sinceStr);
    if (!isNaN(d.getTime())) since = d;
  }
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
