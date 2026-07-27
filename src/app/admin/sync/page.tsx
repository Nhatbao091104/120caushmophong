import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { syncPeers, syncLogs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import SyncClient from "./SyncClient";

export const dynamic = "force-dynamic";

export default async function SyncPage() {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  const peers = await db
    .select()
    .from(syncPeers)
    .orderBy(desc(syncPeers.createdAt));
  const logs = await db
    .select()
    .from(syncLogs)
    .orderBy(desc(syncLogs.createdAt))
    .limit(50);
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-sm underline">
              ← Dashboard
            </Link>
            <div className="font-bold">🔄 Đồng bộ dữ liệu 2 chiều</div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">
        <SyncClient
          initialPeers={peers.map((p) => ({
            id: p.id,
            name: p.name,
            baseUrl: p.baseUrl,
            token: p.token,
            enabled: p.enabled,
            lastPushedAt: p.lastPushedAt?.toISOString() ?? null,
            lastPulledAt: p.lastPulledAt?.toISOString() ?? null,
          }))}
          initialLogs={logs.map((l) => ({
            id: l.id,
            peerId: l.peerId,
            direction: l.direction,
            status: l.status,
            courses: l.courses,
            students: l.students,
            sessions: l.sessions,
            message: l.message,
            createdAt: l.createdAt.toISOString(),
          }))}
        />
      </main>
    </div>
  );
}
