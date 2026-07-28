import { NextResponse } from "next/server";
import { runPeerSync } from "@/lib/sync";
import { parseId, requireAdmin } from "@/lib/api";

export const dynamic = "force-dynamic";

// Kích hoạt đồng bộ 2 chiều với peer (push trước, sau đó pull)
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const s = await requireAdmin();
  if (s instanceof NextResponse) return s;
  const { id } = await ctx.params;
  const pid = parseId(id);
  if (pid instanceof NextResponse) return pid;
  const result = await runPeerSync(pid);
  return NextResponse.json({ ok: true, result });
}
