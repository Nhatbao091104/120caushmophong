import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { examSessions, scenarios, students } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { PASS_SCORE } from "@/lib/scoring";
import { canAccessExamSession } from "@/lib/auth";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function ResultPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const id = Number(sessionId);
  if (!Number.isFinite(id)) notFound();
  // Phiếu điểm chứa CCCD/ngày sinh — chỉ chủ phiên thi hoặc admin được xem.
  if (!(await canAccessExamSession(id))) notFound();
  const [session] = await db
    .select()
    .from(examSessions)
    .where(eq(examSessions.id, id));
  if (!session) notFound();
  if (!session.completedAt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="rounded-xl bg-white shadow p-8 text-center">
          <h1 className="text-xl font-bold">Bài thi chưa hoàn thành</h1>
          <Link href={`/exam/${session.id}`} className="text-blue-700 underline mt-4 block">
            ← Quay lại thi
          </Link>
        </div>
      </div>
    );
  }
  const [student] = await db
    .select()
    .from(students)
    .where(eq(students.id, session.studentId));
  const list = await db
    .select()
    .from(scenarios)
    .where(inArray(scenarios.id, session.scenarioIds));
  const orderMap = new Map(session.scenarioIds.map((sid, idx) => [sid, idx]));
  list.sort((a, b) => (orderMap.get(a.id)! - orderMap.get(b.id)!));
  const passed = session.passed ?? false;
  return (
    <div className="min-h-screen bg-slate-100 py-6 print:py-0 print:bg-white">
      {/* Header (ẩn khi in) */}
      <div className="mx-auto max-w-4xl px-6 mb-4 flex items-center justify-between print:hidden">
        <Link href="/" className="text-sm text-blue-700 underline">
          ← Trang chủ
        </Link>
        <div className="flex gap-2">
          <PrintButton label="🖨️ In phiếu điểm" />
        </div>
      </div>

      <div className="mx-auto max-w-4xl bg-white shadow print:shadow-none p-8 print:p-6">
        {/* Tiêu đề phiếu */}
        <div className="text-center border-b-2 border-slate-800 pb-4">
          <div className="text-sm uppercase">Trung tâm sát hạch lái xe</div>
          <h1 className="text-2xl font-black">
            PHIẾU ĐIỂM THI MÔ PHỎNG 120 TÌNH HUỐNG GIAO THÔNG
          </h1>
          <div className="text-xs text-slate-500">
            (Áp dụng cho phần thi mô phỏng lái xe ô tô — 10 tình huống/đề)
          </div>
        </div>

        {/* Thông tin học viên */}
        <div className="grid md:grid-cols-2 gap-3 mt-4 text-sm">
          <div>
            <span className="text-slate-500">Số báo danh:</span>{" "}
            <b className="font-mono">{student?.sbd}</b>
          </div>
          <div>
            <span className="text-slate-500">Họ và tên:</span>{" "}
            <b>{student?.fullName}</b>
          </div>
          <div>
            <span className="text-slate-500">Ngày sinh:</span>{" "}
            <b>{student?.dob}</b>
          </div>
          <div>
            <span className="text-slate-500">Số CCCD:</span>{" "}
            <b>{student?.idNumber}</b>
          </div>
          <div>
            <span className="text-slate-500">Hạng GPLX:</span>{" "}
            <b>{student?.licenseClass}</b>
          </div>
          <div>
            <span className="text-slate-500">Mã đề:</span>{" "}
            <b className="font-mono">{session.code}</b>
          </div>
          <div>
            <span className="text-slate-500">Ngày thi:</span>{" "}
            <b>
              {new Date(session.completedAt).toLocaleString("vi-VN")}
            </b>
          </div>
        </div>

        {/* Kết quả tổng */}
        <div
          className={`mt-6 rounded-lg p-5 border-2 flex items-center justify-between ${
            passed
              ? "bg-green-50 border-green-500"
              : "bg-red-50 border-red-500"
          }`}
        >
          <div>
            <div className="text-sm text-slate-600">Kết quả</div>
            <div
              className={`text-3xl font-black ${
                passed ? "text-green-700" : "text-red-700"
              }`}
            >
              {passed ? "ĐẠT" : "KHÔNG ĐẠT"}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Điểm đạt yêu cầu: ≥ {PASS_SCORE}/{session.maxScore}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm text-slate-600">Tổng điểm</div>
            <div className="text-4xl font-black">
              {session.totalScore ?? 0}
              <span className="text-xl text-slate-500">
                /{session.maxScore}
              </span>
            </div>
          </div>
        </div>

        {/* Chi tiết từng câu */}
        <div className="mt-6">
          <h3 className="font-bold text-slate-800 mb-2">Chi tiết từng tình huống (4 ý/câu × 0,25đ)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5">Câu</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Tình huống</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Ý chấm điểm</th>
                  <th className="border border-slate-300 px-2 py-1.5">Đáp án</th>
                  <th className="border border-slate-300 px-2 py-1.5">Kết quả</th>
                  <th className="border border-slate-300 px-2 py-1.5">Điểm</th>
                  <th className="border border-slate-300 px-2 py-1.5">Tổng câu</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s, i) => {
                  const rowAnswers = session.mcAnswers?.[i] ?? [];
                  const scenarioTotal = session.scenarioScores?.[i] ?? 0;
                  return s.parts.map((p, pi) => {
                    const m = rowAnswers[pi] ?? null;
                    const ok = m !== null && m === p.correctIndex;
                    return (
                      <tr key={`${s.id}-${p.key}`}>
                        {pi === 0 && (
                          <td
                            className="border border-slate-300 px-2 py-1.5 text-center align-top"
                            rowSpan={s.parts.length}
                          >
                            {i + 1}
                          </td>
                        )}
                        {pi === 0 && (
                          <td
                            className="border border-slate-300 px-2 py-1.5 align-top"
                            rowSpan={s.parts.length}
                          >
                            <div className="font-medium">TH #{s.number}</div>
                            <div className="text-xs text-slate-500">{s.title}</div>
                          </td>
                        )}
                        <td className="border border-slate-300 px-2 py-1.5">
                          {p.label}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">
                          {m !== null ? String.fromCharCode(65 + m) : "—"}
                        </td>
                        <td
                          className={`border border-slate-300 px-2 py-1.5 text-center font-bold ${
                            ok ? "text-green-700" : "text-red-700"
                          }`}
                        >
                          {m !== null ? (ok ? "Đúng ✓" : "Sai ✗") : "—"}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center">
                          {ok ? "0,25" : "0"}
                        </td>
                        {pi === 0 && (
                          <td
                            className="border border-slate-300 px-2 py-1.5 text-center font-bold align-top"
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
              <tfoot>
                <tr className="bg-slate-100 font-bold">
                  <td className="border border-slate-300 px-2 py-1.5" colSpan={6}>
                    TỔNG CỘNG
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {session.totalScore}/{session.maxScore}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Chữ ký */}
        <div className="mt-10 grid grid-cols-3 gap-6 text-center text-sm">
          <div>
            <div className="font-bold">Học viên</div>
            <div className="text-xs text-slate-500">(Ký, ghi rõ họ tên)</div>
            <div className="h-20" />
            <div>{student?.fullName}</div>
          </div>
          <div>
            <div className="font-bold">Cán bộ coi thi</div>
            <div className="text-xs text-slate-500">(Ký, ghi rõ họ tên)</div>
            <div className="h-20" />
          </div>
          <div>
            <div className="font-bold">Chủ tịch Hội đồng</div>
            <div className="text-xs text-slate-500">(Ký, ghi rõ họ tên)</div>
            <div className="h-20" />
          </div>
        </div>

        <div className="mt-6 text-xs text-slate-500 text-center">
          Phiếu điểm được phần mềm mô phỏng chấm tự động — Mã đề {session.code}
        </div>
      </div>
    </div>
  );
}
