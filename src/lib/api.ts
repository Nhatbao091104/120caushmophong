import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { syncPeers } from "@/db/schema";
import { getAdminSession, type AdminSession } from "@/lib/auth";
import { logSync, type SyncCounts } from "@/lib/sync";

// Bộ tiện ích dùng chung cho các API route: chuẩn hoá lỗi JSON, kiểm tra
// đăng nhập admin, phân giải tham số và xác thực peer đồng bộ.

export type SyncPeer = typeof syncPeers.$inferSelect;
export type LicenseClass = "B" | "B1";

export const EMPTY_SYNC_COUNTS: SyncCounts = {
  courses: 0,
  students: 0,
  sessions: 0,
};

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function errorMessage(e: unknown, fallback = "lỗi"): string {
  return e instanceof Error ? e.message : fallback;
}

// Trả về phiên admin, hoặc một NextResponse 401 nếu chưa đăng nhập.
// Dùng: const s = await requireAdmin(); if (s instanceof NextResponse) return s;
export async function requireAdmin(): Promise<AdminSession | NextResponse> {
  const session = await getAdminSession();
  return session ?? jsonError("Chưa đăng nhập", 401);
}

// Phân giải id dạng số từ route param. Trả về NextResponse 400 nếu không hợp lệ.
export function parseId(
  value: string,
  message = "id sai",
): number | NextResponse {
  const n = Number(value);
  if (!Number.isFinite(n)) return jsonError(message, 400);
  return n;
}

// Đọc query ?since=<ISO>. Trả về undefined nếu thiếu hoặc không hợp lệ.
export function parseSince(url: URL): Date | undefined {
  const sinceStr = url.searchParams.get("since");
  if (!sinceStr) return undefined;
  const d = new Date(sinceStr);
  return isNaN(d.getTime()) ? undefined : d;
}

// Chuẩn hoá hạng bằng lái: chỉ chấp nhận "B" hoặc "B1" (không phân biệt hoa/thường).
// Trả về null nếu giá trị không hợp lệ.
export function parseLicenseClass(value: unknown): LicenseClass | null {
  const cls = String(value ?? "").toUpperCase();
  return cls === "B" || cls === "B1" ? cls : null;
}

// Xác thực peer qua header X-Sync-Token. Trả về peer, hoặc NextResponse lỗi.
export async function requireSyncPeer(
  req: Request,
): Promise<SyncPeer | NextResponse> {
  const token = req.headers.get("x-sync-token") || "";
  if (!token) return jsonError("Thiếu header X-Sync-Token", 401);
  const [peer] = await db
    .select()
    .from(syncPeers)
    .where(eq(syncPeers.token, token));
  if (!peer || !peer.enabled) {
    return jsonError("Token không hợp lệ hoặc peer bị vô hiệu hóa", 403);
  }
  return peer;
}

// Ghi nhật ký lỗi đồng bộ và trả về NextResponse 500 với cùng thông điệp.
export async function logSyncError(
  direction: "push" | "pull" | "export" | "import",
  e: unknown,
  peerId?: number | null,
) {
  const msg = errorMessage(e);
  await logSync(direction, "error", EMPTY_SYNC_COUNTS, msg, peerId);
  return jsonError(msg, 500);
}
