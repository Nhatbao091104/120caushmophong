import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/db";
import { examSessions, scenarios, students } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { canAccessExamSession } from "@/lib/auth";
import ExamRunner from "./ExamRunner";

export const dynamic = "force-dynamic";

export default async function ExamPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const id = Number(sessionId);
  if (!Number.isFinite(id)) notFound();
  // Chỉ học viên đang thi phiên này (hoặc quản trị viên) mới được xem.
  if (!(await canAccessExamSession(id))) notFound();

  const [session] = await db
    .select()
    .from(examSessions)
    .where(eq(examSessions.id, id));
  if (!session) notFound();

  const [student] = await db
    .select()
    .from(students)
    .where(eq(students.id, session.studentId));

  const list = await db
    .select()
    .from(scenarios)
    .where(inArray(scenarios.id, session.scenarioIds));

  // Sắp xếp theo thứ tự trong scenarioIds
  const orderMap = new Map(session.scenarioIds.map((sid, idx) => [sid, idx]));
  list.sort((a, b) => (orderMap.get(a.id)! - orderMap.get(b.id)!));

  // Nếu đã hoàn thành, chuyển sang trang kết quả
  if (session.completedAt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="rounded-xl bg-white shadow p-8 text-center max-w-md">
          <h1 className="text-xl font-bold">Bài thi đã hoàn thành</h1>
          <p className="text-sm text-slate-600 mt-2">
            Mã đề: <b>{session.code}</b>
          </p>
          <Link
            href={`/exam/${session.id}/result`}
            className="mt-4 inline-block px-4 py-2 rounded bg-blue-700 text-white font-semibold"
          >
            Xem phiếu điểm
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ExamRunner
      sessionId={session.id}
      code={session.code}
      studentName={student?.fullName ?? ""}
      licenseClass={student?.licenseClass ?? ""}
      scenarios={list.map((s) => ({
        id: s.id,
        number: s.number,
        title: s.title,
        category: s.category,
        description: s.description,
        videoUrl: s.videoUrl,
        // Không gửi correctIndex xuống client trong lúc đang thi — tránh lộ đáp án
        parts: s.parts.map((p) => ({
          key: p.key,
          label: p.label,
          question: p.question,
          options: p.options,
        })),
      }))}
    />
  );
}
