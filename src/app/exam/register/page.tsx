import Link from "next/link";
import SbdForm from "./SbdForm";
import { ensureSeed } from "@/lib/seed";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { and, desc, eq, isNull } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function ExamEntryPage() {
  await ensureSeed();
  const list = await db
    .select()
    .from(courses)
    .where(and(eq(courses.isLocked, false), isNull(courses.deletedAt)))
    .orderBy(desc(courses.createdAt));

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-900 text-white">
        <div className="mx-auto max-w-4xl px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80">
            <span className="text-2xl">🚗</span>
            <span className="font-bold">Mô phỏng sát hạch lái xe</span>
          </Link>
          <Link href="/" className="text-sm underline">
            Về trang chủ
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-10">
        <div className="rounded-xl bg-white shadow p-8">
          <h1 className="text-2xl font-bold text-slate-900">
            Vào phòng thi bằng Số Báo Danh
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Học viên nhập <b>mã khóa học</b> và <b>số báo danh</b> đã được cấp
            bởi trung tâm. Nếu chưa có, vui lòng liên hệ cán bộ máy chủ để đăng
            ký vào khóa.
          </p>
          <div className="mt-6">
            <SbdForm
              courses={list.map((c) => ({
                code: c.code,
                name: c.name,
                licenseClass: c.licenseClass,
              }))}
            />
          </div>
        </div>
        {list.length === 0 && (
          <div className="mt-4 rounded bg-amber-50 border border-amber-300 text-amber-800 p-4 text-sm">
            Hiện chưa có khóa học nào đang mở. Admin cần tạo khóa và nhập danh
            sách học viên trước.
          </div>
        )}
      </main>
    </div>
  );
}
