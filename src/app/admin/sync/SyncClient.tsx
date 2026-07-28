"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestJson } from "@/lib/http";

type Peer = {
  id: number;
  name: string;
  baseUrl: string;
  token: string;
  enabled: boolean;
  lastPushedAt: string | null;
  lastPulledAt: string | null;
};

type Log = {
  id: number;
  peerId: number | null;
  direction: string;
  status: string;
  courses: number;
  students: number;
  sessions: number;
  message: string | null;
  createdAt: string;
};

type SyncReport = {
  counts: { courses: number; students: number; sessions: number };
  inserted: { courses: number; students: number; sessions: number };
  updated: { courses: number; students: number; sessions: number };
  skipped: { courses: number; students: number; sessions: number };
  warnings: string[];
  errors: string[];
};

export default function SyncClient({
  initialPeers,
  initialLogs,
}: {
  initialPeers: Peer[];
  initialLogs: Log[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"peers" | "file" | "logs">("peers");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importReport, setImportReport] = useState<SyncReport | null>(null);

  // Peer form
  const [pf, setPf] = useState({ name: "", baseUrl: "", token: "" });

  async function createPeer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await requestJson("/api/admin/sync/peers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(pf),
      });
      setPf({ name: "", baseUrl: "", token: "" });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    } finally {
      setBusy(false);
    }
  }

  async function togglePeer(p: Peer) {
    setError(null);
    try {
      await requestJson(`/api/admin/sync/peers/${p.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled: !p.enabled }),
      });
    } catch (e) {
      setError(
        `Không đổi được trạng thái peer "${p.name}": ${e instanceof Error ? e.message : "lỗi"}`,
      );
      return;
    }
    router.refresh();
  }
  async function removePeer(p: Peer) {
    if (!confirm(`Xóa peer "${p.name}"?`)) return;
    setError(null);
    try {
      await requestJson(`/api/admin/sync/peers/${p.id}`, { method: "DELETE" });
    } catch (e) {
      setError(
        `Không xóa được peer "${p.name}": ${e instanceof Error ? e.message : "lỗi"}`,
      );
      return;
    }
    router.refresh();
  }
  async function runSync(p: Peer) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const data = await requestJson<{
        ok: boolean;
        result: {
          push: { ok: boolean; counts: SyncReport["counts"]; message?: string };
          pull: {
            ok: boolean;
            counts: SyncReport["counts"];
            message?: string;
          };
        };
      }>(`/api/admin/sync/peers/${p.id}/run`, { method: "POST" });
      const r = data.result;
      const summary = [
        `PUSH: ${r.push.ok ? "✓" : "✕"} ${r.push.counts.courses}C/${r.push.counts.students}S/${r.push.counts.sessions}E${r.push.message ? ` (${r.push.message})` : ""}`,
        `PULL: ${r.pull.ok ? "✓" : "✕"} ${r.pull.counts.courses}C/${r.pull.counts.students}S/${r.pull.counts.sessions}E${r.pull.message ? ` (${r.pull.message})` : ""}`,
      ].join("\n");
      // Push/pull thất bại vẫn trả về HTTP 200 — báo lỗi thay vì "hoàn tất".
      if (data.ok) {
        setNotice(`Đồng bộ với ${p.name} hoàn tất:\n${summary}`);
      } else {
        setError(`Đồng bộ với ${p.name} không trọn vẹn:\n${summary}`);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi");
    } finally {
      setBusy(false);
    }
  }

  // Import file
  const [importXml, setImportXml] = useState("");
  async function pickImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setImportXml(await f.text());
  }
  async function runImport() {
    if (!importXml.trim()) {
      setError("Chưa có nội dung XML để import.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    setImportReport(null);
    try {
      const data = await requestJson<{ ok: boolean; report: SyncReport }>(
        "/api/admin/sync/import",
        {
          method: "POST",
          headers: { "content-type": "application/xml" },
          body: importXml,
        },
      );
      setImportReport(data.report);
      if (!data.ok) {
        setError(
          `Import hoàn tất nhưng có bản ghi lỗi:\n${data.report.errors.slice(0, 10).join("\n")}`,
        );
      }
      setImportXml("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 border-b border-slate-300">
        {(
          [
            { id: "peers", label: `🔗 Máy chủ đối tác (${initialPeers.length})` },
            { id: "file", label: "📁 Xuất / Nhập file XML" },
            { id: "logs", label: `📋 Nhật ký (${initialLogs.length})` },
          ] as { id: "peers" | "file" | "logs"; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setError(null);
              setNotice(null);
              setImportReport(null);
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg ${
              tab === t.id
                ? "bg-white border border-b-white border-slate-300 -mb-px"
                : "bg-slate-200 hover:bg-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="text-sm bg-green-50 border border-green-300 text-green-800 rounded px-4 py-2 whitespace-pre-wrap">
          {notice}
        </div>
      )}
      {error && (
        <div className="text-sm bg-red-50 border border-red-300 text-red-800 rounded px-4 py-2 whitespace-pre-wrap">
          ✕ {error}
        </div>
      )}

      {tab === "peers" && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white shadow p-6">
            <h3 className="font-bold">Thêm máy chủ đối tác mới</h3>
            <p className="text-xs text-slate-500 mb-3">
              Khi có 2+ máy chủ chạy cùng phần mềm này, mỗi máy khai báo máy còn
              lại làm <b>Peer</b>. Cùng 1 shared token, giao thức HTTPS/HTTP đều
              được. Đồng bộ theo cơ chế <b>Last-Write-Wins</b>.
            </p>
            <form
              onSubmit={createPeer}
              className="grid md:grid-cols-3 gap-3 items-end"
            >
              <div>
                <label className="text-xs font-medium">Tên</label>
                <input
                  required
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                  value={pf.name}
                  onChange={(e) =>
                    setPf((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="Máy chủ HN"
                />
              </div>
              <div>
                <label className="text-xs font-medium">URL gốc</label>
                <input
                  required
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono"
                  value={pf.baseUrl}
                  onChange={(e) =>
                    setPf((f) => ({ ...f, baseUrl: e.target.value }))
                  }
                  placeholder="https://mayhn.example.com"
                />
              </div>
              <div>
                <label className="text-xs font-medium">
                  Shared token (trống = tự sinh)
                </label>
                <input
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono"
                  value={pf.token}
                  onChange={(e) =>
                    setPf((f) => ({ ...f, token: e.target.value }))
                  }
                  placeholder="64-hex-tự-sinh nếu để trống"
                />
              </div>
              <div className="md:col-span-3 flex justify-end">
                <button
                  disabled={busy}
                  className="px-5 py-2 bg-blue-700 text-white rounded font-semibold disabled:opacity-60"
                >
                  ＋ Thêm peer
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl bg-white shadow overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="text-left px-3 py-2">Tên</th>
                  <th className="text-left px-3 py-2">URL</th>
                  <th className="text-left px-3 py-2">Token (chia sẻ)</th>
                  <th className="text-center px-3 py-2">Bật</th>
                  <th className="text-left px-3 py-2">Push gần nhất</th>
                  <th className="text-left px-3 py-2">Pull gần nhất</th>
                  <th className="text-right px-3 py-2">Hành động</th>
                </tr>
              </thead>
              <tbody>
                {initialPeers.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-center text-slate-500 py-8"
                    >
                      Chưa có máy chủ đối tác nào.
                    </td>
                  </tr>
                )}
                {initialPeers.map((p) => (
                  <tr key={p.id} className="border-t hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium">{p.name}</td>
                    <td className="px-3 py-2 font-mono text-xs">{p.baseUrl}</td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(p.token);
                          setNotice("Đã copy token vào clipboard");
                        }}
                        className="hover:underline"
                        title="Nhấp để copy"
                      >
                        {p.token.slice(0, 12)}…{p.token.slice(-4)}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-center">
                      {p.enabled ? "✓" : "✕"}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {p.lastPushedAt
                        ? new Date(p.lastPushedAt).toLocaleString("vi-VN")
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {p.lastPulledAt
                        ? new Date(p.lastPulledAt).toLocaleString("vi-VN")
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex gap-1 justify-end">
                        <button
                          disabled={busy || !p.enabled}
                          onClick={() => runSync(p)}
                          className="text-xs px-2 py-1 bg-blue-700 text-white rounded hover:bg-blue-800 disabled:opacity-40"
                          title="Push + Pull"
                        >
                          🔄 Đồng bộ ngay
                        </button>
                        <button
                          onClick={() => togglePeer(p)}
                          className="text-xs px-2 py-1 border rounded hover:bg-slate-100"
                        >
                          {p.enabled ? "Tắt" : "Bật"}
                        </button>
                        <button
                          onClick={() => removePeer(p)}
                          className="text-xs px-2 py-1 border border-red-300 text-red-700 rounded hover:bg-red-50"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1">
            <div className="font-bold text-slate-800">
              📘 Cách thiết lập đồng bộ 2 chiều giữa 2 máy chủ:
            </div>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Trên <b>Máy A</b>: tạo peer trỏ tới URL của{" "}
                <b>Máy B</b>, để trống token → hệ thống sẽ sinh token ngẫu
                nhiên. Copy token đó.
              </li>
              <li>
                Trên <b>Máy B</b>: tạo peer trỏ tới URL của{" "}
                <b>Máy A</b>, dán chính token đã sinh ở bước 1 vào.
              </li>
              <li>
                Từ đây, bấm <b>“🔄 Đồng bộ ngay”</b> ở một trong hai máy để chạy
                push + pull 2 chiều. Có thể chạy theo lịch bằng cronjob gọi{" "}
                <code>POST /api/admin/sync/peers/[id]/run</code>.
              </li>
            </ol>
          </div>
        </div>
      )}

      {tab === "file" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-white shadow p-6 space-y-4">
            <h3 className="font-bold">📤 Xuất toàn bộ dữ liệu ra XML</h3>
            <p className="text-sm text-slate-600">
              Tải file XML chứa tất cả khóa học, học viên và phiên thi (cả bản
              ghi đã xóa mềm). File này có thể mang sang máy khác để{" "}
              <b>nhập vào</b> ở tab bên phải.
            </p>
            <div className="flex gap-2">
              <a
                href="/api/admin/sync/export"
                className="px-5 py-2 bg-blue-700 text-white rounded font-semibold hover:bg-blue-800"
              >
                ⬇ Tải file XML (toàn bộ)
              </a>
              <a
                href={`/api/admin/sync/export?since=${encodeURIComponent(
                  new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
                )}`}
                className="px-5 py-2 border border-blue-700 text-blue-700 rounded font-semibold hover:bg-blue-50"
              >
                ⬇ Tải delta 24h
              </a>
            </div>
          </div>

          <div className="rounded-xl bg-white shadow p-6 space-y-4">
            <h3 className="font-bold">📥 Nhập XML (Import & Merge)</h3>
            <p className="text-sm text-slate-600">
              Nạp file XML từ máy khác. Hệ thống merge theo{" "}
              <b>Last-Write-Wins</b> (dựa vào <code>updatedAt</code> và{" "}
              <code>syncKey</code>).
            </p>
            <input
              type="file"
              accept=".xml,text/xml,application/xml"
              onChange={pickImportFile}
              className="block text-sm"
            />
            <textarea
              value={importXml}
              onChange={(e) => setImportXml(e.target.value)}
              placeholder="Hoặc dán nội dung XML vào đây"
              className="w-full h-40 rounded border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <button
              disabled={busy}
              onClick={runImport}
              className="px-5 py-2 bg-purple-700 text-white rounded font-semibold disabled:opacity-60"
            >
              {busy ? "Đang xử lý..." : "📥 Import & Merge"}
            </button>

            {importReport && (
              <ImportReportView report={importReport} />
            )}
          </div>
        </div>
      )}

      {tab === "logs" && (
        <div className="rounded-xl bg-white shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-100">
              <tr>
                <th className="text-left px-3 py-2">Thời gian</th>
                <th className="text-left px-3 py-2">Chiều</th>
                <th className="text-left px-3 py-2">Trạng thái</th>
                <th className="text-center px-3 py-2">Khóa</th>
                <th className="text-center px-3 py-2">Học viên</th>
                <th className="text-center px-3 py-2">Phiên thi</th>
                <th className="text-left px-3 py-2">Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {initialLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-slate-500 py-8">
                    Chưa có log nào.
                  </td>
                </tr>
              )}
              {initialLogs.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="px-3 py-2 text-xs whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString("vi-VN")}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-mono ${
                        l.direction === "push"
                          ? "bg-blue-100 text-blue-800"
                          : l.direction === "pull"
                            ? "bg-purple-100 text-purple-800"
                            : l.direction === "export"
                              ? "bg-slate-200 text-slate-800"
                              : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {l.direction}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {l.status === "success" ? (
                      <span className="text-xs text-green-700 font-semibold">
                        ✓ success
                      </span>
                    ) : (
                      <span className="text-xs text-red-700 font-semibold">
                        ✕ error
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center">{l.courses}</td>
                  <td className="px-3 py-2 text-center">{l.students}</td>
                  <td className="px-3 py-2 text-center">{l.sessions}</td>
                  <td className="px-3 py-2 text-xs text-slate-700 max-w-md truncate">
                    {l.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ImportReportView({ report }: { report: SyncReport }) {
  return (
    <div className="rounded border border-green-300 bg-green-50 p-4 text-sm space-y-2">
      <div className="font-bold text-green-800">
        ✓ Import xong. Nhận được: {report.counts.courses} khóa /{" "}
        {report.counts.students} học viên / {report.counts.sessions} phiên thi
      </div>
      <div className="text-xs text-slate-700 grid grid-cols-3 gap-2">
        <div>
          <div className="font-bold">Thêm mới</div>
          <div>Khóa: {report.inserted.courses}</div>
          <div>Học viên: {report.inserted.students}</div>
          <div>Phiên thi: {report.inserted.sessions}</div>
        </div>
        <div>
          <div className="font-bold">Cập nhật (newer)</div>
          <div>Khóa: {report.updated.courses}</div>
          <div>Học viên: {report.updated.students}</div>
          <div>Phiên thi: {report.updated.sessions}</div>
        </div>
        <div>
          <div className="font-bold">Bỏ qua (older)</div>
          <div>Khóa: {report.skipped.courses}</div>
          <div>Học viên: {report.skipped.students}</div>
          <div>Phiên thi: {report.skipped.sessions}</div>
        </div>
      </div>
      {report.warnings.length > 0 && (
        <div>
          <div className="text-amber-800 font-semibold text-xs">Cảnh báo:</div>
          <ul className="list-disc pl-5 text-xs">
            {report.warnings.slice(0, 20).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      {report.errors.length > 0 && (
        <div>
          <div className="text-red-800 font-semibold text-xs">Lỗi:</div>
          <ul className="list-disc pl-5 text-xs">
            {report.errors.slice(0, 20).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
