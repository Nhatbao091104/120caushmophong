import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { runPeerSync } from "@/lib/sync";
import { apiHandler } from "@/lib/api";

export const dynamic = "force-dynamic";

// Kích hoạt đồng bộ 2 chiều với peer (push trước, sau đó pull)
export const POST = apiHandler(async (
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const s = await getAdminSession();
  if (!s) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const pid = Number(id);
  if (!Number.isFinite(pid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const result = await runPeerSync(pid);
  // ok=false khi push hoặc pull thất bại — không báo thành công khi đồng bộ lỗi.
  return NextResponse.json({ ok: result.push.ok && result.pull.ok, result });
});
