"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestJson } from "@/lib/http";

type Course = {
  id: number;
  code: string;
  name: string;
  licenseClass: string;
  examDate: string | null;
  isLocked: boolean;
  createdAt: string;
  studentCount: number;
  sessionCount: number;
};

export default function CoursesClient({
  initialCourses,
}: {
  initialCourses: Course[];
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    code: "",
    name: "",
    licenseClass: "B",
    examDate: new Date().toISOString().slice(0, 10),
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await requestJson("/api/admin/courses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      setShowCreate(false);
      setForm({
        code: "",
        name: "",
        licenseClass: "B",
        examDate: new Date().toISOString().slice(0, 10),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    } finally {
      setBusy(false);
    }
  }

  async function toggleLock(c: Course) {
    setError(null);
    try {
      await requestJson(`/api/admin/courses/${c.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isLocked: !c.isLocked }),
      });
    } catch (err) {
      setError(
        `Không đổi được trạng thái khóa "${c.code}": ${err instanceof Error ? err.message : "lỗi"}`,
      );
      return;
    }
    router.refresh();
  }

  async function removeCourse(c: Course) {
    if (
      !confirm(
        `Xóa khóa "${c.code}"? Toàn bộ ${c.studentCount} học viên và ${c.sessionCount} phiên thi sẽ bị xóa vĩnh viễn.`,
      )
    )
      return;
    setError(null);
    try {
      await requestJson(`/api/admin/courses/${c.id}`, { method: "DELETE" });
    } catch (err) {
      setError(
        `Không xóa được khóa "${c.code}": ${err instanceof Error ? err.message : "lỗi"}`,
      );
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-slate-600">
          Tổng: <b>{initialCourses.length}</b> khóa học
        </div>
        <button
          onClick={() => setShowCreate((s) => !s)}
          className="px-4 py-2 rounded bg-blue-700 hover:bg-blue-800 text-white font-semibold"
        >
          {showCreate ? "Đóng" : "＋ Tạo khóa học mới"}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={createCourse}
          className="rounded-xl bg-white shadow p-6 grid md:grid-cols-4 gap-3"
        >
          <div>
            <label className="text-xs font-medium">Mã khóa *</label>
            <input
              required
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono uppercase"
              value={form.code}
              onChange={(e) =>
                setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))
              }
              placeholder="K01"
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-medium">Tên khóa *</label>
            <input
              required
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Khóa sát hạch tháng 6/2026"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Hạng</label>
            <select
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={form.licenseClass}
              onChange={(e) =>
                setForm((f) => ({ ...f, licenseClass: e.target.value }))
              }
            >
              <option value="B">B - Số sàn</option>
              <option value="B1">B1 - Số tự động</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium">Ngày thi</label>
            <input
              type="date"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={form.examDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, examDate: e.target.value }))
              }
            />
          </div>
          {error && (
            <div className="md:col-span-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
              {error}
            </div>
          )}
          <div className="md:col-span-4 flex justify-end">
            <button
              disabled={busy}
              className="px-5 py-2 bg-blue-700 text-white rounded font-semibold disabled:opacity-60"
            >
              {busy ? "Đang tạo..." : "Tạo khóa"}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl bg-white shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-100">
            <tr>
              <th className="text-left px-3 py-2">Mã</th>
              <th className="text-left px-3 py-2">Tên khóa</th>
              <th className="text-left px-3 py-2">Hạng</th>
              <th className="text-left px-3 py-2">Ngày thi</th>
              <th className="text-center px-3 py-2">Học viên</th>
              <th className="text-center px-3 py-2">Phiên thi</th>
              <th className="text-center px-3 py-2">Trạng thái</th>
              <th className="text-right px-3 py-2">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {initialCourses.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-slate-500 py-8">
                  Chưa có khóa học nào. Hãy tạo khóa mới.
                </td>
              </tr>
            )}
            {initialCourses.map((c) => (
              <tr key={c.id} className="border-t hover:bg-slate-50">
                <td className="px-3 py-2 font-mono font-bold">{c.code}</td>
                <td className="px-3 py-2">
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-slate-500">
                    Tạo {new Date(c.createdAt).toLocaleString("vi-VN")}
                  </div>
                </td>
                <td className="px-3 py-2">{c.licenseClass}</td>
                <td className="px-3 py-2">{c.examDate ?? "—"}</td>
                <td className="px-3 py-2 text-center font-bold">
                  {c.studentCount}
                </td>
                <td className="px-3 py-2 text-center">{c.sessionCount}</td>
                <td className="px-3 py-2 text-center">
                  {c.isLocked ? (
                    <span className="text-xs bg-red-100 text-red-800 px-2 py-0.5 rounded font-semibold">
                      🔒 Đã khóa
                    </span>
                  ) : (
                    <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded font-semibold">
                      🔓 Đang mở
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="flex justify-end gap-1">
                    <Link
                      href={`/admin/courses/${c.id}`}
                      className="text-xs px-2 py-1 bg-blue-700 text-white rounded hover:bg-blue-800"
                    >
                      Quản lý
                    </Link>
                    <button
                      onClick={() => toggleLock(c)}
                      className="text-xs px-2 py-1 border rounded hover:bg-slate-100"
                    >
                      {c.isLocked ? "Mở khóa" : "Khóa"}
                    </button>
                    <button
                      onClick={() => removeCourse(c)}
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
    </div>
  );
}
