import { NextResponse } from "next/server";
import {
  students,
  examSessions,
  scenarios,
  courses,
} from "@/db/schema";
import { db } from "@/db";
import { and, eq, isNull } from "drizzle-orm";
import { ensureSeed } from "@/lib/seed";
import { setExamAccessCookie } from "@/lib/auth";
import { SCENARIOS_PER_EXAM, PARTS_PER_SCENARIO, MAX_TOTAL_SCORE } from "@/lib/scoring";

export const dynamic = "force-dynamic";

function genCode() {
  const t = Date.now().toString().slice(-6);
  const r = Math.floor(Math.random() * 9000 + 1000);
  return `MP-${t}-${r}`;
}

export async function POST(req: Request) {
  await ensureSeed();
  const body = await req.json();
  const { courseCode, sbd, idNumber } = body ?? {};
  if (!courseCode || !sbd) {
    return NextResponse.json(
      { error: "Vui lòng nhập mã khóa học và số báo danh." },
      { status: 400 },
    );
  }

  const [course] = await db
    .select()
    .from(courses)
    .where(
      and(
        eq(courses.code, String(courseCode).trim().toUpperCase()),
        isNull(courses.deletedAt),
      ),
    );
  if (!course) {
    return NextResponse.json(
      { error: `Không tồn tại khóa học "${courseCode}".` },
      { status: 404 },
    );
  }

  const [student] = await db
    .select()
    .from(students)
    .where(
      and(
        eq(students.courseId, course.id),
        eq(students.sbd, String(sbd).trim()),
        isNull(students.deletedAt),
      ),
    );
  if (!student) {
    return NextResponse.json(
      {
        error: `Không tìm thấy học viên có SBD "${sbd}" trong khóa "${course.code}". Vui lòng kiểm tra lại.`,
      },
      { status: 404 },
    );
  }

  // Kiểm tra xác thực CCCD (tuỳ chọn để phòng gian lận)
  if (idNumber && String(idNumber).trim() !== student.idNumber) {
    return NextResponse.json(
      { error: "Số CCCD không khớp với hồ sơ học viên." },
      { status: 403 },
    );
  }

  // Mỗi học viên chỉ được thi 1 lần. Kiểm tra các phiên thi (chưa bị xóa) đã có.
  const existingSessions = await db
    .select()
    .from(examSessions)
    .where(
      and(eq(examSessions.studentId, student.id), isNull(examSessions.deletedAt)),
    );

  // Nếu đang có phiên thi dở dang (chưa nộp bài) → cho vào tiếp phiên đó,
  // không tạo đề mới.
  const inProgress = existingSessions.find((s) => !s.completedAt);
  if (inProgress) {
    await setExamAccessCookie(inProgress.id);
    return NextResponse.json({
      sessionId: inProgress.id,
      code: inProgress.code,
      studentName: student.fullName,
      resumed: true,
    });
  }

  // Nếu đã có phiên thi hoàn thành → chỉ cho thi lại khi admin đã duyệt.
  const hasCompleted = existingSessions.some((s) => s.completedAt);
  if (hasCompleted) {
    if (!student.retakeApproved) {
      return NextResponse.json(
        {
          error:
            "Học viên đã hoàn thành bài thi. Mỗi học viên chỉ được thi 1 lần — vui lòng liên hệ quản trị viên để được duyệt thi lại.",
        },
        { status: 403 },
      );
    }
    // Tiêu thụ lượt duyệt: mỗi lần admin duyệt chỉ cho thi lại đúng 1 lần.
    await db
      .update(students)
      .set({ retakeApproved: false, updatedAt: new Date() })
      .where(eq(students.id, student.id));
  }

  // Bốc 10 tình huống ngẫu nhiên (không lặp)
  const all = await db
    .select({ id: scenarios.id, number: scenarios.number })
    .from(scenarios);
  if (all.length < SCENARIOS_PER_EXAM) {
    return NextResponse.json(
      { error: "Ngân hàng câu hỏi chưa đủ 120 câu" },
      { status: 500 },
    );
  }
  const shuffled = [...all].sort(() => Math.random() - 0.5);
  const pickedRows = shuffled.slice(0, SCENARIOS_PER_EXAM);
  const picked = pickedRows.map((s) => s.id);
  const pickedNumbers = pickedRows.map((s) => s.number);

  const [session] = await db
    .insert(examSessions)
    .values({
      code: genCode(),
      studentId: student.id,
      studentSyncKey: student.syncKey,
      courseId: course.id,
      courseSyncKey: course.syncKey,
      scenarioIds: picked,
      scenarioNumbers: pickedNumbers,
      mcAnswers: picked.map(() => new Array(PARTS_PER_SCENARIO).fill(null)),
      scenarioScores: new Array(picked.length).fill(0),
      totalScore: null,
      maxScore: MAX_TOTAL_SCORE,
      passed: null,
    })
    .returning();

  await setExamAccessCookie(session.id);

  return NextResponse.json({
    sessionId: session.id,
    code: session.code,
    studentName: student.fullName,
  });
}
