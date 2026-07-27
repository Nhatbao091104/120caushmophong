import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { examSessions, scenarios, students, courses } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { PASS_SCORE } from "@/lib/scoring";
import { getAdminSession } from "@/lib/auth";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function AdminReport({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  const { id } = await params;
  const sid = Number(id);
  if (!Number.isFinite(sid)) notFound();
  const [row] = await db
    .select()
    .from(examSessions)
    .where(eq(examSessions.id, sid));
  if (!row || !row.completedAt) notFound();
  const [student] = await db
    .select()
    .from(students)
    .where(eq(students.id, row.studentId));
  const course = row.courseId
    ? (await db.select().from(courses).where(eq(courses.id, row.courseId)))[0]
    : undefined;
  const list = await db
    .select()
    .from(scenarios)
    .where(inArray(scenarios.id, row.scenarioIds));
  const orderMap = new Map(row.scenarioIds.map((sid, idx) => [sid, idx]));
  list.sort((a, b) => orderMap.get(a.id)! - orderMap.get(b.id)!);

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:py-0 print:bg-white">
      <div className="mx-auto max-w-4xl px-6 mb-3 flex items-center justify-between print:hidden">
        <Link href={`/admin/sessions/${row.id}`} className="text-sm underline">
          ← Chi tiết phiên thi
        </Link>
        <div className="flex gap-2">
          <PrintButton label="🖨️ In phiếu điểm" />
        </div>
      </div>
      <div className="mx-auto max-w-4xl bg-white shadow print:shadow-none p-8 print:p-6">
        {/* Header */}
        <div className="grid grid-cols-3 items-center border-b-2 border-slate-800 pb-3">
          <div className="text-xs">
            <div className="font-bold">TRUNG TÂM SÁT HẠCH LÁI XE</div>
            <div>Hội đồng thi sát hạch</div>
            <div className="italic">—————</div>
          </div>
          <div className="text-center text-xs">
            <div className="font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <div className="font-bold">Độc lập - Tự do - Hạnh phúc</div>
            <div className="italic">—————</div>
          </div>
          <div className="text-right text-xs">
            <div>Mã đề: <b className="font-mono">{row.code}</b></div>
            <div>
              Ngày cấp:{" "}
              {new Date(row.completedAt).toLocaleDateString("vi-VN")}
            </div>
          </div>
        </div>

        <h1 className="text-2xl font-black text-center mt-4">
          PHIẾU ĐIỂM THI MÔ PHỎNG
        </h1>
        <div className="text-center text-sm italic">
          Phần thi mô phỏng 120 tình huống giao thông — Hạng {student?.licenseClass}
        </div>

        {/* Thông tin học viên */}
        <div className="grid md:grid-cols-2 gap-3 mt-5 text-sm">
          <div>
            <span className="text-slate-500">Số báo danh:</span>{" "}
            <b className="font-mono">{student?.sbd}</b>
          </div>
          <div>
            <span className="text-slate-500">Khóa học:</span>{" "}
            <b>{course ? `${course.code} — ${course.name}` : "—"}</b>
          </div>
          <div>
            <span className="text-slate-500">Họ và tên:</span>{" "}
            <b>{student?.fullName}</b>
          </div>
          <div>
            <span className="text-slate-500">Ngày sinh:</span>{" "}
            <b>{student?.dob}</b>
            {student?.gender ? ` · ${student.gender}` : ""}
          </div>
          <div>
            <span className="text-slate-500">CCCD/CMND:</span>{" "}
            <b>{student?.idNumber}</b>
          </div>
          <div>
            <span className="text-slate-500">Điện thoại:</span>{" "}
            <b>{student?.phone || "—"}</b>
          </div>
          <div>
            <span className="text-slate-500">Bắt đầu:</span>{" "}
            {new Date(row.startedAt).toLocaleString("vi-VN")}
          </div>
          <div>
            <span className="text-slate-500">Kết thúc:</span>{" "}
            {new Date(row.completedAt).toLocaleString("vi-VN")}
          </div>
        </div>

        <div
          className={`mt-5 rounded-lg p-4 border-2 flex items-center justify-between ${
            row.passed
              ? "bg-green-50 border-green-500"
              : "bg-red-50 border-red-500"
          }`}
        >
          <div>
            <div className="text-xs text-slate-600">Kết luận</div>
            <div
              className={`text-3xl font-black ${
                row.passed ? "text-green-700" : "text-red-700"
              }`}
            >
              {row.passed ? "ĐẠT YÊU CẦU" : "KHÔNG ĐẠT"}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Điểm đạt tối thiểu: {PASS_SCORE}/{row.maxScore}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-600">Tổng điểm</div>
            <div className="text-4xl font-black">
              {row.totalScore}
              <span className="text-xl text-slate-500">/{row.maxScore}</span>
            </div>
          </div>
        </div>

        <h3 className="font-bold text-slate-800 mt-6 mb-2">
          Chi tiết kết quả từng tình huống (4 ý/câu × 0,25đ)
        </h3>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-1.5 py-1">Câu</th>
              <th className="border border-slate-300 px-1.5 py-1 text-left">
                Tình huống
              </th>
              <th className="border border-slate-300 px-1.5 py-1 text-left">Ý chấm điểm</th>
              <th className="border border-slate-300 px-1.5 py-1">Đáp án</th>
              <th className="border border-slate-300 px-1.5 py-1">Kết quả</th>
              <th className="border border-slate-300 px-1.5 py-1">Điểm</th>
              <th className="border border-slate-300 px-1.5 py-1">Tổng câu</th>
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
                  <tr key={`${s.id}-${p.key}`}>
                    {pi === 0 && (
                      <td
                        className="border border-slate-300 px-1.5 py-1 text-center align-top"
                        rowSpan={s.parts.length}
                      >
                        {i + 1}
                      </td>
                    )}
                    {pi === 0 && (
                      <td
                        className="border border-slate-300 px-1.5 py-1 align-top"
                        rowSpan={s.parts.length}
                      >
                        TH#{s.number} — {s.title}
                      </td>
                    )}
                    <td className="border border-slate-300 px-1.5 py-1">
                      {p.label}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">
                      {m !== null ? String.fromCharCode(65 + m) : "—"}
                    </td>
                    <td
                      className={`border border-slate-300 px-1.5 py-1 text-center font-bold ${
                        ok ? "text-green-700" : "text-red-700"
                      }`}
                    >
                      {m !== null ? (ok ? "Đúng ✓" : "Sai ✗") : "—"}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1 text-center">
                      {ok ? "0,25" : "0"}
                    </td>
                    {pi === 0 && (
                      <td
                        className="border border-slate-300 px-1.5 py-1 text-center font-bold align-top"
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
              <td className="border border-slate-300 px-1.5 py-1" colSpan={6}>
                TỔNG CỘNG
              </td>
              <td className="border border-slate-300 px-1.5 py-1 text-center">
                {row.totalScore}/{row.maxScore}
              </td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-8 text-right text-xs italic">
          Ngày {new Date(row.completedAt).getDate()} tháng{" "}
          {new Date(row.completedAt).getMonth() + 1} năm{" "}
          {new Date(row.completedAt).getFullYear()}
        </div>
        <div className="mt-2 grid grid-cols-3 text-center text-sm">
          <div>
            <div className="font-bold">HỌC VIÊN</div>
            <div className="text-xs italic">(Ký, ghi rõ họ tên)</div>
            <div className="h-20" />
            <div>{student?.fullName}</div>
          </div>
          <div>
            <div className="font-bold">CÁN BỘ SÁT HẠCH</div>
            <div className="text-xs italic">(Ký, ghi rõ họ tên)</div>
            <div className="h-20" />
          </div>
          <div>
            <div className="font-bold">CHỦ TỊCH HỘI ĐỒNG</div>
            <div className="text-xs italic">(Ký, đóng dấu)</div>
            <div className="h-20" />
          </div>
        </div>

        <div className="mt-4 text-[10px] text-slate-500 text-center border-t pt-2">
          Phiếu điểm được cấp bởi máy chủ quản trị — Người in: {admin.username} —{" "}
          {new Date().toLocaleString("vi-VN")}
        </div>
      </div>
    </div>
  );
}
