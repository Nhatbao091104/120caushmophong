import { NextResponse } from "next/server";
import { db } from "@/db";
import { courses, students } from "@/db/schema";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import { generateSbd, parseStudentsXml } from "@/lib/xml-import";
import { parseCccdQr } from "@/lib/cccd";
import { apiHandler, errorMessage, readJsonBody } from "@/lib/api";

export const dynamic = "force-dynamic";

async function nextSbdIndex(courseId: number, courseCode: string) {
  // Đếm số học viên hiện có; SBD sinh liên tục
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)` })
    .from(students)
    .where(eq(students.courseId, courseId));
  const idx = Number(n) + 1;
  return { idx, sbd: generateSbd(courseCode, idx) };
}

export const GET = apiHandler(async (
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const cid = Number(id);
  if (!Number.isFinite(cid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const list = await db
    .select()
    .from(students)
    .where(and(eq(students.courseId, cid), isNull(students.deletedAt)))
    .orderBy(asc(students.sbd));
  return NextResponse.json({ students: list });
});

// POST: thêm học viên. Hỗ trợ 3 chế độ:
// - action=manual  → nhận đầy đủ trường
// - action=cccd    → nhận raw QR CCCD → tự parse
// - action=xml     → nhận nội dung XML → import hàng loạt
export const POST = apiHandler(async (
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const session = await getAdminSession();
  if (!session)
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  const cid = Number(id);
  if (!Number.isFinite(cid))
    return NextResponse.json({ error: "id sai" }, { status: 400 });
  const [course] = await db.select().from(courses).where(eq(courses.id, cid));
  if (!course)
    return NextResponse.json({ error: "Không tìm thấy khóa" }, {
      status: 404,
    });
  if (course.isLocked)
    return NextResponse.json(
      { error: "Khóa đã bị khóa, không thể thêm học viên." },
      { status: 400 },
    );

  const body = await readJsonBody(req);
  const action = String(body.action ?? "manual");

  if (action === "xml") {
    const xml = String(body.xml ?? "");
    const parsed = parseStudentsXml(xml);
    if (parsed.students.length === 0) {
      return NextResponse.json(
        { error: "Không có học viên hợp lệ trong XML.", detail: parsed.errors },
        { status: 400 },
      );
    }
    // Bỏ qua trùng CCCD trong khóa
    const existing = await db
      .select({ idNumber: students.idNumber, sbd: students.sbd })
      .from(students)
      .where(eq(students.courseId, cid));
    const existSet = new Set(existing.map((e) => e.idNumber));
    const usedSbd = new Set(existing.map((e) => e.sbd));
    let currentIdx = existing.length;
    const inserted: { sbd: string; fullName: string }[] = [];
    const skipped: string[] = [];
    const failed: string[] = [];

    for (const s of parsed.students) {
      if (existSet.has(s.idNumber)) {
        skipped.push(`${s.fullName} (CCCD ${s.idNumber}) - đã tồn tại`);
        continue;
      }
      let sbd = s.sbd;
      if (!sbd || usedSbd.has(sbd)) {
        do {
          currentIdx++;
          sbd = generateSbd(course.code, currentIdx);
        } while (usedSbd.has(sbd));
      }
      usedSbd.add(sbd);
      existSet.add(s.idNumber);
      // Một dòng hỏng không được làm hỏng cả lô import: ghi lại lỗi và báo
      // về client cùng danh sách đã thêm được.
      try {
        const [row] = await db
          .insert(students)
          .values({
            courseId: cid,
            courseSyncKey: course.syncKey,
            sbd,
            fullName: s.fullName,
            dob: s.dob,
            gender: s.gender ?? null,
            idNumber: s.idNumber,
            licenseClass: s.licenseClass,
            phone: s.phone ?? null,
            address: s.address ?? null,
            source: "xml",
          })
          .returning();
        inserted.push({ sbd: row.sbd, fullName: row.fullName });
      } catch (e) {
        console.error(`[api] Không thêm được học viên từ XML (SBD ${sbd}):`, e);
        failed.push(`${s.fullName} (CCCD ${s.idNumber}): ${errorMessage(e)}`);
      }
    }

    return NextResponse.json({
      ok: failed.length === 0,
      insertedCount: inserted.length,
      inserted,
      skipped,
      failed,
      warnings: parsed.errors,
    });
  }

  if (action === "cccd") {
    const raw = String(body.qr ?? "");
    const p = parseCccdQr(raw);
    if (!p.ok || !p.data) {
      return NextResponse.json({ error: p.error ?? "QR không hợp lệ" }, {
        status: 400,
      });
    }
    // Trùng CCCD?
    const [dup] = await db
      .select()
      .from(students)
      .where(
        and(
          eq(students.courseId, cid),
          eq(students.idNumber, p.data.idNumber),
        ),
      );
    if (dup) {
      return NextResponse.json(
        { error: `Học viên đã tồn tại trong khóa (SBD: ${dup.sbd})` },
        { status: 400 },
      );
    }
    const licenseClass = String(body.licenseClass ?? course.licenseClass ?? "B").toUpperCase();
    const cls = licenseClass === "B1" ? "B1" : "B";
    const { sbd } = await nextSbdIndex(cid, course.code);
    const [row] = await db
      .insert(students)
      .values({
        courseId: cid,
        courseSyncKey: course.syncKey,
        sbd,
        fullName: p.data.fullName,
        dob: p.data.dob,
        gender: p.data.gender,
        idNumber: p.data.idNumber,
        licenseClass: cls,
        phone: body.phone ? String(body.phone) : null,
        address: p.data.address ?? null,
        source: "cccd",
      })
      .returning();
    return NextResponse.json({ ok: true, student: row });
  }

  // manual
  const { fullName, dob, idNumber, licenseClass, gender, phone, address } =
    body;
  if (!fullName || !dob || !idNumber || !licenseClass) {
    return NextResponse.json(
      { error: "Thiếu trường bắt buộc" },
      { status: 400 },
    );
  }
  const cls = String(licenseClass).toUpperCase();
  if (cls !== "B" && cls !== "B1")
    return NextResponse.json(
      { error: "Hạng chỉ được B hoặc B1" },
      { status: 400 },
    );
  const [dup] = await db
    .select()
    .from(students)
    .where(
      and(
        eq(students.courseId, cid),
        eq(students.idNumber, String(idNumber).trim()),
      ),
    );
  if (dup)
    return NextResponse.json(
      { error: `Đã tồn tại học viên với CCCD này (SBD: ${dup.sbd})` },
      { status: 400 },
    );
  const { sbd } = await nextSbdIndex(cid, course.code);
  const [row] = await db
    .insert(students)
    .values({
      courseId: cid,
      courseSyncKey: course.syncKey,
      sbd,
      fullName: String(fullName).trim(),
      dob: String(dob),
      gender: gender ? String(gender) : null,
      idNumber: String(idNumber).trim(),
      licenseClass: cls,
      phone: phone ? String(phone) : null,
      address: address ? String(address) : null,
      source: "manual",
    })
    .returning();
  return NextResponse.json({ ok: true, student: row });
});
