import { NextResponse } from "next/server";
import { logSync, mergeSyncXml } from "@/lib/sync";
import { jsonError, logSyncError, requireAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

// Nhận XML (dạng text hoặc multipart/form-data với field 'file')
export async function POST(req: Request) {
  const session = await requireAdmin();
  if (session instanceof NextResponse) return session;
  const ct = req.headers.get("content-type") || "";
  let xml = "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const f = form.get("file");
    if (f && typeof f !== "string") {
      xml = await f.text();
    } else if (typeof form.get("xml") === "string") {
      xml = String(form.get("xml"));
    }
  } else if (ct.includes("application/json")) {
    const body = await req.json();
    xml = String(body.xml ?? "");
  } else {
    xml = await req.text();
  }
  if (!xml || xml.trim().length === 0) {
    return jsonError("File/XML rỗng", 400);
  }
  try {
    const report = await mergeSyncXml(xml);
    await logSync(
      "import",
      report.errors.length > 0 ? "error" : "success",
      report.counts,
      `Admin import: mới ${report.inserted.courses}/${report.inserted.students}/${report.inserted.sessions}, cập nhật ${report.updated.courses}/${report.updated.students}/${report.updated.sessions}`,
    );
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    return logSyncError("import", e);
  }
}
