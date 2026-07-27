import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { courses, students, examSessions } from "@/db/schema";
import { and, asc, count, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import CourseDetailClient from "./CourseDetailClient";

export const dynamic = "force-dynamic";

export default async function CourseDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { id } = await params;
  const cid = Number(id);
  if (!Number.isFinite(cid)) notFound();
  const [course] = await db.select().from(courses).where(eq(courses.id, cid));
  if (!course) notFound();
  const list = await db
    .select()
    .from(students)
    .where(and(eq(students.courseId, cid), isNull(students.deletedAt)))
    .orderBy(asc(students.sbd));

  // Đếm số lượt thi đã hoàn thành của từng học viên, để biết ai đã thi rồi
  // (phục vụ nút "Duyệt thi lại").
  const examCountRows =
    list.length > 0
      ? await db
          .select({ studentId: examSessions.studentId, n: count() })
          .from(examSessions)
          .where(
            and(
              inArray(
                examSessions.studentId,
                list.map((s) => s.id),
              ),
              isNull(examSessions.deletedAt),
              isNotNull(examSessions.completedAt),
            ),
          )
          .groupBy(examSessions.studentId)
      : [];
  const examCountMap = new Map(examCountRows.map((r) => [r.studentId, Number(r.n)]));

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/admin/courses" className="text-sm underline">
              ← Danh sách khóa
            </Link>
            <div className="font-bold">
              {course.code} — {course.name}
            </div>
          </div>
          <div className="text-sm text-white">
            {course.isLocked ? "🔒 Đã khóa" : "🔓 Đang mở"} · Hạng{" "}
            {course.licenseClass}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">
        <CourseDetailClient
          course={{
            id: course.id,
            code: course.code,
            name: course.name,
            licenseClass: course.licenseClass,
            examDate: course.examDate,
            isLocked: course.isLocked,
          }}
          initialStudents={list.map((s) => ({
            id: s.id,
            sbd: s.sbd,
            fullName: s.fullName,
            dob: s.dob,
            gender: s.gender,
            idNumber: s.idNumber,
            licenseClass: s.licenseClass,
            phone: s.phone,
            address: s.address,
            source: s.source,
            createdAt: s.createdAt.toISOString(),
            examCount: examCountMap.get(s.id) ?? 0,
            retakeApproved: s.retakeApproved,
          }))}
        />
      </main>
    </div>
  );
}
