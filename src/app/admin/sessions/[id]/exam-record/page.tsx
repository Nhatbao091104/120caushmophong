import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { examSessions, scenarios, students, courses } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function ExamRecordPage({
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
  if (!row) notFound();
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
        <PrintButton label="🖨️ In biên bản đề thi" />
      </div>
      <div className="mx-auto max-w-4xl bg-white shadow print:shadow-none p-8 print:p-6">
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
            Số: <b className="font-mono">{row.code}</b>
          </div>
        </div>

        <h1 className="text-2xl font-black text-center mt-4">
          BIÊN BẢN ĐỀ THI MÔ PHỎNG
        </h1>
        <div className="text-center text-sm italic">
          10 tình huống bốc ngẫu nhiên từ ngân hàng 120 tình huống
        </div>

        <div className="mt-5 text-sm grid md:grid-cols-2 gap-2">
          <div>
            Số báo danh: <b className="font-mono">{student?.sbd}</b>
          </div>
          <div>
            Khóa học:{" "}
            <b>{course ? `${course.code} — ${course.name}` : "—"}</b>
          </div>
          <div>
            Họ và tên học viên: <b>{student?.fullName}</b>
          </div>
          <div>
            Ngày sinh: <b>{student?.dob}</b>
            {student?.gender ? ` · ${student.gender}` : ""}
          </div>
          <div>
            CCCD/CMND: <b>{student?.idNumber}</b>
          </div>
          <div>
            Hạng GPLX dự thi: <b>{student?.licenseClass}</b>
          </div>
          <div>
            Thời điểm bốc đề:{" "}
            <b>{new Date(row.startedAt).toLocaleString("vi-VN")}</b>
          </div>
          <div>
            Mã đề: <b className="font-mono">{row.code}</b>
          </div>
        </div>

        <h3 className="mt-6 font-bold">NỘI DUNG 10 TÌNH HUỐNG</h3>
        <div className="mt-2 space-y-4">
          {list.map((s, i) => (
            <div
              key={s.id}
              className="border border-slate-300 rounded-md p-3 text-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-bold">
                  Câu {i + 1}. [TH #{s.number}] {s.title}
                </div>
                <div className="text-xs text-slate-500 whitespace-nowrap">
                  {s.category}
                </div>
              </div>
              <div className="mt-2 space-y-3">
                {s.parts.map((p, pi) => (
                  <div key={p.key}>
                    <div className="font-semibold">
                      Ý {pi + 1} — {p.label} (0,25đ): {p.question}
                    </div>
                    <ol className="mt-1 pl-4 list-none">
                      {p.options.map((opt, oi) => (
                        <li
                          key={oi}
                          className={
                            oi === p.correctIndex
                              ? "font-bold text-green-800"
                              : ""
                          }
                        >
                          {String.fromCharCode(65 + oi)}. {opt}
                          {oi === p.correctIndex && "  ✓ (đáp án đúng)"}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
                <div className="text-xs text-slate-600">
                  Giải thích chung: {s.explanation}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 text-right text-xs italic">
          Ngày {new Date().getDate()} tháng {new Date().getMonth() + 1} năm{" "}
          {new Date().getFullYear()}
        </div>
        <div className="mt-2 grid grid-cols-2 text-center text-sm">
          <div>
            <div className="font-bold">HỌC VIÊN</div>
            <div className="text-xs italic">(Xác nhận đã nhận đề)</div>
            <div className="h-20" />
            <div>{student?.fullName}</div>
          </div>
          <div>
            <div className="font-bold">CHỦ TỊCH HỘI ĐỒNG SÁT HẠCH</div>
            <div className="text-xs italic">(Ký, đóng dấu)</div>
            <div className="h-20" />
          </div>
        </div>

        <div className="mt-4 text-[10px] text-slate-500 text-center border-t pt-2">
          Biên bản do máy chủ quản trị in — {admin.username} —{" "}
          {new Date().toLocaleString("vi-VN")}
        </div>
      </div>
    </div>
  );
}
