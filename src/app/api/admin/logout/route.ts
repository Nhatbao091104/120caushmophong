import { NextResponse } from "next/server";
import { clearAdminCookie } from "@/lib/auth";
import { apiHandler } from "@/lib/api";

export const dynamic = "force-dynamic";

export const POST = apiHandler(async () => {
  await clearAdminCookie();
  return NextResponse.json({ ok: true });
});
