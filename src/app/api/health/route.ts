import { db } from "@/db";
import { sql } from "drizzle-orm";
import { errorMessage } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`SELECT 1`);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[health] Không kết nối được cơ sở dữ liệu:", e);
    return Response.json({ ok: false, error: errorMessage(e) }, { status: 500 });
  }
}
