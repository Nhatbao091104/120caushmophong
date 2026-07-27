import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { examSessions, students, scenarios, courses } from "@/db/schema";
import { desc, eq, count, isNull } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import LogoutButton from "./LogoutButton";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  await ensureSeed();

  const rows = await db
    .select({
      s: examSessions,
      stu: students,
      c: courses,
    })
    .from(examSessions)
    .leftJoin(students, eq(students.id, examSessions.studentId))
    .leftJoin(courses, eq(courses.id, examSessions.courseId))
    .where(isNull(examSessions.deletedAt))
    .orderBy(desc(examSessions.startedAt))
    .limit(200);

  const [{ n: scCount }] = await db.select({ n: count() }).from(scenarios);
  const [{ n: stCount }] = await db
    .select({ n: count() })
    .from(students)
    .where(isNull(students.deletedAt));
  const [{ n: seCount }] = await db
    .select({ n: count() })
    .from(examSessions)
    .where(isNull(examSessions.deletedAt));
  const [{ n: cCount }] = await db
    .select({ n: count() })
    .from(courses)
    .where(isNull(courses.deletedAt));

  const completed = rows.filter((r) => r.s.completedAt);
  const passedCount = completed.filter((r) => r.s.passed).length;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🛡️</span>
            <div>
              <div className="font-bold">Máy chủ quản trị</div>
              <div className="text-xs text-white">
                Phần mềm mô phỏng sát hạch lái xe ô tô — Hạng B/B1
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm">
              Đăng nhập: <b>{session.username}</b>
            </div>
            <Link href="/admin/courses" className="text-sm underline">
              Khóa học
            </Link>
            <Link href="/admin/sync" className="text-sm underline">
              🔄 Đồng bộ
            </Link>
            <Link href="/admin/scenarios" className="text-sm underline">
              Ngân hàng 120 câu
            </Link>
            <Link href="/" className="text-sm underline">
              Trang chủ
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        <div className="grid md:grid-cols-5 gap-4">
          <StatCard label="Khóa học" value={cCount.toString()} icon="🎓" href="/admin/courses" />
          <StatCard label="Học viên" value={stCount.toString()} icon="👨‍🎓" />
          <StatCard label="Tình huống" value={`${scCount}/120`} icon="🎬" href="/admin/scenarios" />
          <StatCard label="Lượt thi" value={seCount.toString()} icon="📝" />
          <StatCard
            label="Đạt / Hoàn thành"
            value={`${passedCount}/${completed.length}`}
            icon="✅"
          />
        </div>

        <div className="mt-6 rounded-xl bg-white shadow overflow-hidden">
          <div className="px-4 py-3 border-b bg-slate-50 flex items-center justify-between">
            <h2 className="font-bold">Danh sách phiên thi gần đây</h2>
            <div className="text-xs text-slate-500">{rows.length} bản ghi</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="text-left px-3 py-2">Mã đề</th>
                  <th className="text-left px-3 py-2">Khóa</th>
                  <th className="text-left px-3 py-2">SBD</th>
                  <th className="text-left px-3 py-2">Học viên</th>
                  <th className="text-left px-3 py-2">Hạng</th>
                  <th className="text-left px-3 py-2">Bắt đầu</th>
                  <th className="text-center px-3 py-2">Điểm</th>
                  <th className="text-center px-3 py-2">Kết quả</th>
                  <th className="text-right px-3 py-2">Hành động</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center px-3 py-8 text-slate-500">
                      Chưa có phiên thi nào.
                    </td>
                  </tr>
                )}
                {rows.map(({ s, stu, c }) => (
                  <tr key={s.id} className="border-t hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono">{s.code}</td>
                    <td className="px-3 py-2">
                      {c ? (
                        <Link
                          href={`/admin/courses/${c.id}`}
                          className="text-blue-700 hover:underline font-mono"
                        >
                          {c.code}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono font-bold">
                      {stu?.sbd ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{stu?.fullName}</div>
                      <div className="text-xs text-slate-500">
                        CCCD: {stu?.idNumber}
                      </div>
                    </td>
                    <td className="px-3 py-2">{stu?.licenseClass}</td>
                    <td className="px-3 py-2 text-xs">
                      {new Date(s.startedAt).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-3 py-2 text-center font-bold">
                      {s.completedAt ? `${s.totalScore}/${s.maxScore}` : "—"}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {!s.completedAt ? (
                        <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                          Đang làm
                        </span>
                      ) : s.passed ? (
                        <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded font-semibold">
                          ĐẠT
                        </span>
                      ) : (
                        <span className="text-xs bg-red-100 text-red-800 px-2 py-0.5 rounded font-semibold">
                          KHÔNG ĐẠT
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex gap-1 justify-end">
                        <Link
                          href={`/admin/sessions/${s.id}`}
                          className="text-xs px-2 py-1 border rounded hover:bg-slate-100"
                        >
                          Xem
                        </Link>
                        {s.completedAt && (
                          <>
                            <Link
                              href={`/admin/sessions/${s.id}/report`}
                              className="text-xs px-2 py-1 bg-blue-700 text-white rounded hover:bg-blue-800"
                            >
                              Phiếu điểm
                            </Link>
                            <Link
                              href={`/admin/sessions/${s.id}/exam-record`}
                              className="text-xs px-2 py-1 bg-slate-800 text-white rounded hover:bg-slate-900"
                            >
                              Biên bản
                            </Link>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  href,
}: {
  label: string;
  value: string;
  icon: string;
  href?: string;
}) {
  const inner = (
    <div className="rounded-xl bg-white shadow p-4 hover:shadow-md transition">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs text-slate-500">{label}</div>
          <div className="text-2xl font-black">{value}</div>
        </div>
        <div className="text-3xl">{icon}</div>
      </div>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}
