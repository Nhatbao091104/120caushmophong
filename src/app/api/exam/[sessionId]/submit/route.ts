import { NextResponse } from "next/server";
import { db } from "@/db";
import { examSessions, scenarios } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import {
  PASS_SCORE,
  MAX_TOTAL_SCORE,
  PARTS_PER_SCENARIO,
  scoreScenario,
} from "@/lib/scoring";
import { canAccessExamSession } from "@/lib/auth";

// Chỉ nhận mảng 2 chiều các chỉ số đáp án (hoặc null khi bỏ trống).
function parseMcAnswers(input: unknown): (number | null)[][] | null {
  if (!Array.isArray(input)) return null;
  const rows: (number | null)[][] = [];
  for (const row of input) {
    if (!Array.isArray(row) || row.length > PARTS_PER_SCENARIO) return null;
    const parsed: (number | null)[] = [];
    for (const v of row) {
      if (v === null || v === undefined) {
        parsed.push(null);
        continue;
      }
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 25)
        return null;
      parsed.push(v);
    }
    rows.push(parsed);
  }
  return rows;
}

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await ctx.params;
  const id = Number(sessionId);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "sessionId không hợp lệ" }, { status: 400 });
  }
  if (!(await canAccessExamSession(id))) {
    return NextResponse.json(
      { error: "Không có quyền nộp bài cho phiên thi này" },
      { status: 403 },
    );
  }
  const body = await req.json().catch(() => null);
  // mcAnswers: mảng 10 tình huống, mỗi phần tử là mảng 4 đáp án (1 ý = 0,25đ)
  const mcs = parseMcAnswers(body?.mcAnswers ?? []);
  if (!mcs) {
    return NextResponse.json(
      { error: "Dữ liệu bài làm không hợp lệ" },
      { status: 400 },
    );
  }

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
}
