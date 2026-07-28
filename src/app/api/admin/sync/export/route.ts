import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { buildSyncXml, logSync } from "@/lib/sync";
import { apiHandler, errorMessage } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async (req: Request) => {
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
  let xml: string;
  let counts: Awaited<ReturnType<typeof buildSyncXml>>["counts"];
  let generatedAt: Date;
  try {
    ({ xml, counts, generatedAt } = await buildSyncXml({
      since,
      sourceName: `admin-export-by-${session.username}`,
    }));
  } catch (e) {
    console.error("[api] Xuất XML thất bại:", e);
    await logSync(
      "export",
      "error",
      { courses: 0, students: 0, sessions: 0 },
      errorMessage(e),
    );
    throw e;
  }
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
});
