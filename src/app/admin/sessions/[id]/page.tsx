import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { examSessions, scenarios, students } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminSessionDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { id } = await params;
  const sid = Number(id);
  if (!Number.isFinite(sid)) notFound();
  const [row] = await db
    .select()
    .from(examSessions)
    .where(eq(examSessions.id, sid));
  if (!row) notFound();
  const [student] = await db
    .select()
    .from(students)
    .where(eq(students.id, row.studentId));
  const list = await db
    .select()
    .from(scenarios)
    .where(inArray(scenarios.id, row.scenarioIds));
  const orderMap = new Map(row.scenarioIds.map((sid, idx) => [sid, idx]));
  list.sort((a, b) => orderMap.get(a.id)! - orderMap.get(b.id)!);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto max-w-6xl px-6 py-3 flex items-center justify-between">
          <Link href="/admin" className="text-sm underline">
            ← Về danh sách
          </Link>
          <div className="text-sm">
            Mã đề: <b className="font-mono">{row.code}</b>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-6">
        <div className="rounded-xl bg-white shadow p-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold">
                Phiên thi #{row.id} — SBD{" "}
                <span className="font-mono">{student?.sbd}</span> —{" "}
                {student?.fullName}
              </h1>
              <p className="text-sm text-slate-500">
                Hạng {student?.licenseClass} · CCCD {student?.idNumber} · Sinh{" "}
                {student?.dob}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Bắt đầu: {new Date(row.startedAt).toLocaleString("vi-VN")}
                {row.completedAt &&
                  ` · Hoàn thành: ${new Date(row.completedAt).toLocaleString("vi-VN")}`}
              </p>
            </div>
            {row.completedAt && (
              <div className="text-right">
                <div
                  className={`text-3xl font-black ${
                    row.passed ? "text-green-700" : "text-red-700"
                  }`}
                >
                  {row.totalScore}/{row.maxScore}
                </div>
                <div
                  className={`text-sm font-bold ${
                    row.passed ? "text-green-700" : "text-red-700"
                  }`}
                >
                  {row.passed ? "ĐẠT" : "KHÔNG ĐẠT"}
                </div>
              </div>
            )}
          </div>

          {row.completedAt && (
            <div className="mt-4 flex gap-2">
              <Link
                href={`/admin/sessions/${row.id}/report`}
                className="px-3 py-2 bg-blue-700 text-white rounded text-sm font-semibold"
              >
                🖨️ In phiếu điểm học viên
              </Link>
              <Link
                href={`/admin/sessions/${row.id}/exam-record`}
                className="px-3 py-2 bg-slate-800 text-white rounded text-sm font-semibold"
              >
                📄 In biên bản đề thi
              </Link>
            </div>
          )}
        </div>

        <div className="mt-6 rounded-xl bg-white shadow overflow-hidden">
          <div className="px-4 py-3 border-b font-bold">
            Chi tiết 10 tình huống (4 ý/câu × 0,25đ)
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-100">
              <tr>
                <th className="text-left px-3 py-2">#</th>
                <th className="text-left px-3 py-2">Tình huống</th>
                <th className="text-left px-3 py-2">Ý chấm điểm</th>
                <th className="text-center px-3 py-2">Đáp án học viên / Đáp án đúng</th>
                <th className="text-center px-3 py-2">Điểm</th>
                <th className="text-center px-3 py-2">Tổng câu</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s, i) => {
                const rowAnswers = row.mcAnswers?.[i] ?? [];
                const scenarioTotal = row.scenarioScores?.[i] ?? 0;
                return s.parts.map((p, pi) => {
                  const m = rowAnswers[pi] ?? null;
                  const ok = m !== null && m === p.correctIndex;
                  return (
                    <tr key={`${s.id}-${p.key}`} className="border-t">
                      {pi === 0 && (
                        <td
                          className="px-3 py-2 text-center align-top"
                          rowSpan={s.parts.length}
                        >
                          {i + 1}
                        </td>
                      )}
                      {pi === 0 && (
                        <td
                          className="px-3 py-2 align-top"
                          rowSpan={s.parts.length}
                        >
                          <div className="font-medium">
                            TH #{s.number} — {s.title}
                          </div>
                          <div className="text-xs text-slate-500">
                            {s.category}
                          </div>
                        </td>
                      )}
                      <td className="px-3 py-2">{p.label}</td>
                      <td className="px-3 py-2 text-center">
                        {m !== null ? (
                          <span
                            className={
                              ok
                                ? "text-green-700 font-bold"
                                : "text-red-700 font-bold"
                            }
                          >
                            {String.fromCharCode(65 + m)}
                            {" / "}
                            <span className="text-green-700">
                              {String.fromCharCode(65 + p.correctIndex)}
                            </span>
                          </span>
                        ) : (
                          <>
                            {"— / "}
                            <span className="text-green-700 font-bold">
                              {String.fromCharCode(65 + p.correctIndex)}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center font-bold">
                        {ok ? "0,25" : "0"}
                      </td>
                      {pi === 0 && (
                        <td
                          className="px-3 py-2 text-center font-bold align-top"
                          rowSpan={s.parts.length}
                        >
                          {scenarioTotal}/1
                        </td>
                      )}
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
