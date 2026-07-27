import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { courses, students, examSessions } from "@/db/schema";
import { desc, eq, sql, count, isNull, and } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import CoursesClient from "./CoursesClient";

export const dynamic = "force-dynamic";

export default async function AdminCoursesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const rows = await db
    .select({
      course: courses,
      studentCount: sql<number>`(select count(*) from ${students} where ${students.courseId} = ${courses.id} and ${students.deletedAt} is null)`,
      sessionCount: sql<number>`(select count(*) from ${examSessions} where ${examSessions.courseId} = ${courses.id} and ${examSessions.deletedAt} is null)`,
    })
    .from(courses)
    .where(isNull(courses.deletedAt))
    .orderBy(desc(courses.createdAt));

  const [{ n: totalStudents }] = await db
    .select({ n: count() })
    .from(students)
    .where(isNull(students.deletedAt));

  // silence unused import
  void and;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-sm underline">
              ← Dashboard
            </Link>
            <div className="font-bold">Quản lý khóa học</div>
          </div>
          <div className="text-sm text-white">
            Tổng số học viên: <b>{totalStudents}</b>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">
        <CoursesClient
          initialCourses={rows.map((r) => ({
            id: r.course.id,
            code: r.course.code,
            name: r.course.name,
            licenseClass: r.course.licenseClass,
            examDate: r.course.examDate,
            isLocked: r.course.isLocked,
            createdAt: r.course.createdAt.toISOString(),
            studentCount: Number(r.studentCount),
            sessionCount: Number(r.sessionCount),
          }))}
        />
      </main>
    </div>
  );
}
