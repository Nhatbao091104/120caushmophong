import { NextResponse } from "next/server";
import { db } from "@/db";
import { examSessions, scenarios } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import {
  PASS_SCORE,
  MAX_TOTAL_SCORE,
  scoreScenario,
} from "@/lib/scoring";
import { apiHandler, readJsonBody } from "@/lib/api";

export const dynamic = "force-dynamic";

export const POST = apiHandler(async (
  req: Request,
  ctx: { params: Promise<{ sessionId: string }> },
) => {
  const { sessionId } = await ctx.params;
  const id = Number(sessionId);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "sessionId không hợp lệ" }, { status: 400 });
  }
  const body = await readJsonBody(req);
  // mcAnswers: mảng 10 tình huống, mỗi phần tử là mảng 4 đáp án (1 ý = 0,25đ)
  if (body.mcAnswers !== undefined && !Array.isArray(body.mcAnswers)) {
    return NextResponse.json(
      { error: "mcAnswers phải là mảng" },
      { status: 400 },
    );
  }
  const mcs = (body.mcAnswers ?? []) as (number | null)[][];

  const [session] = await db
    .select()
    .from(examSessions)
    .where(eq(examSessions.id, id));
  if (!session) {
    return NextResponse.json({ error: "Không tìm thấy phiên thi" }, { status: 404 });
  }
  if (session.completedAt) {
    return NextResponse.json({ ok: true, alreadyDone: true });
  }
  const list = await db
    .select()
    .from(scenarios)
    .where(inArray(scenarios.id, session.scenarioIds));
  const byId = new Map(list.map((s) => [s.id, s]));

  const missing = session.scenarioIds.filter((sid) => !byId.has(sid));
  if (missing.length > 0) {
    // Đề thi tham chiếu tình huống không còn trong ngân hàng câu hỏi → chấm 0
    // cho các câu đó là sai lệch điểm, phải chặn lại thay vì âm thầm bỏ qua.
    console.error(
      `[api] Phiên thi ${id} tham chiếu tình huống không tồn tại: ${missing.join(", ")}`,
    );
    return NextResponse.json(
      {
        error:
          "Đề thi tham chiếu tình huống không còn trong ngân hàng câu hỏi — không thể chấm điểm. Vui lòng liên hệ quản trị viên.",
      },
      { status: 409 },
    );
  }

  const scores: number[] = session.scenarioIds.map((sid, i) => {
    const s = byId.get(sid);
    if (!s) return 0;
    return scoreScenario(mcs[i] ?? [], s.parts);
  });
  const total = Math.round(scores.reduce((a, b) => a + b, 0) * 100) / 100;
  const passed = total >= PASS_SCORE;

  const now = new Date();
  await db
    .update(examSessions)
    .set({
      mcAnswers: mcs,
      scenarioScores: scores,
      totalScore: total,
      maxScore: MAX_TOTAL_SCORE,
      passed,
      completedAt: now,
      updatedAt: now,
    })
    .where(eq(examSessions.id, id));

  return NextResponse.json({ ok: true, total, passed });
});
