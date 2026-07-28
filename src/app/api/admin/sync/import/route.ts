import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { logSync, mergeSyncXml } from "@/lib/sync";
import { ApiError, apiHandler, errorMessage } from "@/lib/api";

export const dynamic = "force-dynamic";

// Nhận XML (dạng text hoặc multipart/form-data với field 'file')
export const POST = apiHandler(async (req: Request) => {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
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
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new ApiError(400, "Nội dung JSON của yêu cầu không hợp lệ.");
    }
    xml = String((body as { xml?: unknown })?.xml ?? "");
  } else {
    xml = await req.text();
  }
  if (!xml || xml.trim().length === 0) {
    return NextResponse.json({ error: "File/XML rỗng" }, { status: 400 });
  }
  try {
    const report = await mergeSyncXml(xml);
    await logSync(
      "import",
      report.errors.length > 0 ? "error" : "success",
      report.counts,
      `Admin import: mới ${report.inserted.courses}/${report.inserted.students}/${report.inserted.sessions}, cập nhật ${report.updated.courses}/${report.updated.students}/${report.updated.sessions}`,
    );
    // ok=false nếu có bản ghi lỗi — client hiển thị cảnh báo thay vì báo thành công.
    return NextResponse.json({ ok: report.errors.length === 0, report });
  } catch (e) {
    const msg = errorMessage(e);
    console.error("[api] Import XML thất bại:", e);
    await logSync(
      "import",
      "error",
      { courses: 0, students: 0, sessions: 0 },
      msg,
    );
    return NextResponse.json({ error: msg }, { status: 500 });
  }
});
