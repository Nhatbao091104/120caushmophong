import { XMLBuilder, XMLParser } from "fast-xml-parser";
import { and, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  courses,
  examSessions,
  scenarios,
  students,
  syncLogs,
  syncPeers,
} from "@/db/schema";
import { randomUUID } from "crypto";

// Format XML gói đồng bộ:
// <syncPackage generatedAt="ISO" sourceName="..." since="ISO?" >
//   <courses>
//     <course syncKey="uuid" code="K01" name="..." licenseClass="B"
//             examDate="2026-08-01" isLocked="false"
//             createdAt="ISO" updatedAt="ISO" deletedAt="ISO?" />
//   </courses>
//   <students>
//     <student syncKey courseSyncKey sbd fullName dob gender idNumber
//              licenseClass phone address source createdAt updatedAt deletedAt? />
//   </students>
//   <examSessions>
//     <session syncKey code studentSyncKey courseSyncKey
//              scenarioNumbers="1,4,17,..." pressedTimesMs mcAnswers
//              scenarioScores totalScore maxScore passed
//              startedAt completedAt updatedAt deletedAt? />
//   </examSessions>
// </syncPackage>

export type SyncCounts = {
  courses: number;
  students: number;
  sessions: number;
};

function isoOrNull(d: Date | null | undefined): string | null {
  return d ? new Date(d).toISOString() : null;
}
function boolStr(b: boolean | null | undefined): string {
  return b ? "true" : "false";
}
function numArrStr(a: (number | null)[] | null | undefined): string {
  if (!a || a.length === 0) return "";
  return a.map((v) => (v === null || v === undefined ? "" : String(v))).join(",");
}
// mcAnswers giờ là mảng lồng [tình huống][4 ý] — mỗi tình huống nối bằng ",",
// các tình huống nối với nhau bằng ";"
function numArr2DStr(a: (number | null)[][] | null | undefined): string {
  if (!a || a.length === 0) return "";
  return a.map((row) => numArrStr(row)).join(";");
}
function parseNumArr(s: unknown): (number | null)[] {
  if (typeof s !== "string" || s.length === 0) return [];
  return s.split(",").map((v) => {
    const t = v.trim();
    if (t === "") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  });
}
function parseNumArr2D(s: unknown): (number | null)[][] {
  if (typeof s !== "string" || s.length === 0) return [];
  return s.split(";").map((seg) => parseNumArr(seg));
}
function parseBool(v: unknown): boolean | null {
  if (v === true || v === "true" || v === "1") return true;
  if (v === false || v === "false" || v === "0") return false;
  return null;
}

// -------------------- EXPORT --------------------

export type ExportOptions = {
  since?: Date | null; // nếu có, chỉ export các row updatedAt > since (delta)
  sourceName?: string;
};

export async function buildSyncXml(opts: ExportOptions = {}): Promise<{
  xml: string;
  counts: SyncCounts;
  generatedAt: Date;
}> {
  const { since, sourceName = "local" } = opts;
  const generatedAt = new Date();

  const filterC = since ? gt(courses.updatedAt, since) : undefined;
  const filterS = since ? gt(students.updatedAt, since) : undefined;
  const filterE = since ? gt(examSessions.updatedAt, since) : undefined;

  const cRows = await db
    .select()
    .from(courses)
    .where(filterC ?? sql`true`);
  const sRows = await db
    .select()
    .from(students)
    .where(filterS ?? sql`true`);
  const eRows = await db
    .select()
    .from(examSessions)
    .where(filterE ?? sql`true`);

  const pkg = {
    "?xml": { "@_version": "1.0", "@_encoding": "UTF-8" },
    syncPackage: {
      "@_generatedAt": generatedAt.toISOString(),
      "@_sourceName": sourceName,
      ...(since ? { "@_since": since.toISOString() } : {}),
      courses: {
        course: cRows.map((c) => ({
          "@_syncKey": c.syncKey,
          "@_code": c.code,
          "@_name": c.name,
          "@_licenseClass": c.licenseClass,
          "@_examDate": c.examDate ?? "",
          "@_isLocked": boolStr(c.isLocked),
          "@_createdAt": c.createdAt.toISOString(),
          "@_updatedAt": c.updatedAt.toISOString(),
          ...(c.deletedAt
            ? { "@_deletedAt": c.deletedAt.toISOString() }
            : {}),
        })),
      },
      students: {
        student: sRows.map((s) => ({
          "@_syncKey": s.syncKey,
          "@_courseSyncKey": s.courseSyncKey,
          "@_sbd": s.sbd,
          "@_fullName": s.fullName,
          "@_dob": s.dob,
          "@_gender": s.gender ?? "",
          "@_idNumber": s.idNumber,
          "@_licenseClass": s.licenseClass,
          "@_phone": s.phone ?? "",
          "@_address": s.address ?? "",
          "@_source": s.source,
          "@_createdAt": s.createdAt.toISOString(),
          "@_updatedAt": s.updatedAt.toISOString(),
          ...(s.deletedAt
            ? { "@_deletedAt": s.deletedAt.toISOString() }
            : {}),
        })),
      },
      examSessions: {
        session: eRows.map((e) => ({
          "@_syncKey": e.syncKey,
          "@_code": e.code,
          "@_studentSyncKey": e.studentSyncKey,
          "@_courseSyncKey": e.courseSyncKey ?? "",
          "@_scenarioNumbers": (e.scenarioNumbers ?? []).join(","),
          "@_pressedTimesMs": numArrStr(e.pressedTimesMs),
          "@_mcAnswers": numArr2DStr(e.mcAnswers),
          "@_scenarioScores": (e.scenarioScores ?? []).join(","),
          "@_totalScore": e.totalScore ?? "",
          "@_maxScore": e.maxScore,
          "@_passed":
            e.passed === null || e.passed === undefined ? "" : boolStr(e.passed),
          "@_startedAt": e.startedAt.toISOString(),
          "@_completedAt": e.completedAt
            ? e.completedAt.toISOString()
            : "",
          "@_updatedAt": e.updatedAt.toISOString(),
          ...(e.deletedAt
            ? { "@_deletedAt": e.deletedAt.toISOString() }
            : {}),
        })),
      },
    },
  };

  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    format: true,
    suppressEmptyNode: false,
  });
  const xml = builder.build(pkg);
  return {
    xml,
    generatedAt,
    counts: {
      courses: cRows.length,
      students: sRows.length,
      sessions: eRows.length,
    },
  };
}

// -------------------- IMPORT / MERGE --------------------

// Chiến lược: LAST-WRITE-WINS theo updatedAt.
// - Nếu record với cùng syncKey đã tồn tại → so sánh updatedAt.
//   Nếu remote.updatedAt > local.updatedAt → cập nhật.
// - Nếu chưa có → insert (giữ nguyên syncKey, generate id mới cục bộ).
// - Xử lý deletedAt: nếu remote.deletedAt set và mới hơn → soft delete cục bộ.
// - Nếu remote không có courseSyncKey / studentSyncKey khớp → bỏ qua với cảnh báo.

export type MergeReport = {
  counts: SyncCounts;
  warnings: string[];
  errors: string[];
  inserted: SyncCounts;
  updated: SyncCounts;
  skipped: SyncCounts;
};

function newReport(): MergeReport {
  return {
    counts: { courses: 0, students: 0, sessions: 0 },
    warnings: [],
    errors: [],
    inserted: { courses: 0, students: 0, sessions: 0 },
    updated: { courses: 0, students: 0, sessions: 0 },
    skipped: { courses: 0, students: 0, sessions: 0 },
  };
}

export async function mergeSyncXml(xml: string): Promise<MergeReport> {
  const report = newReport();
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    trimValues: true,
    parseTagValue: false,
    parseAttributeValue: false,
  });

  let parsed: unknown;
  try {
    parsed = parser.parse(xml);
  } catch (e) {
    report.errors.push(
      `Không đọc được XML: ${e instanceof Error ? e.message : "lỗi"}`,
    );
    return report;
  }

  const root = parsed as Record<string, unknown>;
  const pkg = (root.syncPackage ?? {}) as Record<string, unknown>;
  if (!pkg || Object.keys(pkg).length === 0) {
    report.errors.push(
      "XML không chứa <syncPackage>. Kiểm tra định dạng file.",
    );
    return report;
  }

  // COURSES
  const coursesNode = (pkg.courses ?? {}) as Record<string, unknown>;
  const cArr = normalizeToArray(coursesNode.course);
  report.counts.courses = cArr.length;
  for (const raw of cArr) {
    try {
      const c = raw as Record<string, string>;
      const syncKey = c["@_syncKey"] || randomUUID();
      const remoteUpdated = new Date(c["@_updatedAt"] || Date.now());
      const remoteDeleted = c["@_deletedAt"]
        ? new Date(c["@_deletedAt"])
        : null;
      const [existing] = await db
        .select()
        .from(courses)
        .where(eq(courses.syncKey, syncKey));
      if (!existing) {
        await db.insert(courses).values({
          syncKey,
          code: c["@_code"],
          name: c["@_name"],
          licenseClass: c["@_licenseClass"] || "B",
          examDate: c["@_examDate"] || null,
          isLocked: c["@_isLocked"] === "true",
          createdAt: new Date(c["@_createdAt"] || Date.now()),
          updatedAt: remoteUpdated,
          deletedAt: remoteDeleted,
        });
        report.inserted.courses++;
      } else if (remoteUpdated.getTime() > existing.updatedAt.getTime()) {
        await db
          .update(courses)
          .set({
            code: c["@_code"],
            name: c["@_name"],
            licenseClass: c["@_licenseClass"] || "B",
            examDate: c["@_examDate"] || null,
            isLocked: c["@_isLocked"] === "true",
            updatedAt: remoteUpdated,
            deletedAt: remoteDeleted,
          })
          .where(eq(courses.id, existing.id));
        report.updated.courses++;
      } else {
        report.skipped.courses++;
      }
    } catch (e) {
      report.errors.push(
        `Course lỗi: ${e instanceof Error ? e.message : "lỗi"}`,
      );
    }
  }

  // STUDENTS
  const studentsNode = (pkg.students ?? {}) as Record<string, unknown>;
  const sArr = normalizeToArray(studentsNode.student);
  report.counts.students = sArr.length;
  for (const raw of sArr) {
    try {
      const s = raw as Record<string, string>;
      const syncKey = s["@_syncKey"] || randomUUID();
      const courseSyncKey = s["@_courseSyncKey"];
      // Tìm course theo syncKey
      const [course] = await db
        .select()
        .from(courses)
        .where(eq(courses.syncKey, courseSyncKey));
      if (!course) {
        report.warnings.push(
          `Học viên "${s["@_fullName"]}" (SBD ${s["@_sbd"]}): không tìm thấy khóa syncKey=${courseSyncKey}, bỏ qua.`,
        );
        report.skipped.students++;
        continue;
      }
      const remoteUpdated = new Date(s["@_updatedAt"] || Date.now());
      const remoteDeleted = s["@_deletedAt"]
        ? new Date(s["@_deletedAt"])
        : null;
      const [existing] = await db
        .select()
        .from(students)
        .where(eq(students.syncKey, syncKey));
      const payload = {
        courseId: course.id,
        courseSyncKey: course.syncKey,
        sbd: s["@_sbd"],
        fullName: s["@_fullName"],
        dob: s["@_dob"],
        gender: s["@_gender"] || null,
        idNumber: s["@_idNumber"],
        licenseClass: s["@_licenseClass"] || "B",
        phone: s["@_phone"] || null,
        address: s["@_address"] || null,
        source: s["@_source"] || "manual",
        updatedAt: remoteUpdated,
        deletedAt: remoteDeleted,
      };
      if (!existing) {
        // Kiểm tra trùng SBD (unique courseId+sbd). Nếu đã có SBD nhưng khác syncKey → cảnh báo và bỏ qua
        const [dup] = await db
          .select()
          .from(students)
          .where(
            and(eq(students.courseId, course.id), eq(students.sbd, s["@_sbd"])),
          );
        if (dup) {
          report.warnings.push(
            `SBD "${s["@_sbd"]}" đã tồn tại trong khóa ${course.code} với học viên khác. Bỏ qua ${s["@_fullName"]}.`,
          );
          report.skipped.students++;
          continue;
        }
        await db.insert(students).values({
          syncKey,
          ...payload,
          createdAt: new Date(s["@_createdAt"] || Date.now()),
        });
        report.inserted.students++;
      } else if (remoteUpdated.getTime() > existing.updatedAt.getTime()) {
        await db
          .update(students)
          .set(payload)
          .where(eq(students.id, existing.id));
        report.updated.students++;
      } else {
        report.skipped.students++;
      }
    } catch (e) {
      report.errors.push(
        `Student lỗi: ${e instanceof Error ? e.message : "lỗi"}`,
      );
    }
  }

  // SESSIONS
  const sessionsNode = (pkg.examSessions ?? {}) as Record<string, unknown>;
  const eArr = normalizeToArray(sessionsNode.session);
  report.counts.sessions = eArr.length;
  for (const raw of eArr) {
    try {
      const e = raw as Record<string, string>;
      const syncKey = e["@_syncKey"] || randomUUID();
      const studentSyncKey = e["@_studentSyncKey"];
      const courseSyncKey = e["@_courseSyncKey"];
      const [student] = await db
        .select()
        .from(students)
        .where(eq(students.syncKey, studentSyncKey));
      if (!student) {
        report.warnings.push(
          `Phiên thi ${e["@_code"]}: không tìm thấy học viên syncKey=${studentSyncKey}, bỏ qua.`,
        );
        report.skipped.sessions++;
        continue;
      }
      let courseId: number | null = student.courseId;
      if (courseSyncKey) {
        const [c] = await db
          .select()
          .from(courses)
          .where(eq(courses.syncKey, courseSyncKey));
        if (c) courseId = c.id;
      }
      const remoteUpdated = new Date(e["@_updatedAt"] || Date.now());
      const remoteDeleted = e["@_deletedAt"]
        ? new Date(e["@_deletedAt"])
        : null;
      const scenarioNumbers = (e["@_scenarioNumbers"] || "")
        .split(",")
        .map((v) => Number(v))
        .filter((v) => Number.isFinite(v));
      const pressedTimesMs = parseNumArr(e["@_pressedTimesMs"]);
      const mcAnswers = parseNumArr2D(e["@_mcAnswers"]);
      const scenarioScores = (e["@_scenarioScores"] || "")
        .split(",")
        .map((v) => Number(v))
        .filter((v) => Number.isFinite(v));
      const totalScore =
        e["@_totalScore"] === "" || e["@_totalScore"] === undefined
          ? null
          : Number(e["@_totalScore"]);
      const maxScore = Number(e["@_maxScore"] || 10);
      const passed = parseBool(e["@_passed"]);
      const startedAt = new Date(e["@_startedAt"] || Date.now());
      const completedAt = e["@_completedAt"]
        ? new Date(e["@_completedAt"])
        : null;
      const [existing] = await db
        .select()
        .from(examSessions)
        .where(eq(examSessions.syncKey, syncKey));
      const payload: {
        code: string;
        studentId: number;
        studentSyncKey: string;
        courseId: number | null;
        courseSyncKey: string | null;
        scenarioNumbers: number[];
        scenarioIds: number[];
        pressedTimesMs: (number | null)[];
        mcAnswers: (number | null)[][];
        scenarioScores: number[];
        totalScore: number | null;
        maxScore: number;
        passed: boolean | null;
        startedAt: Date;
        completedAt: Date | null;
        updatedAt: Date;
        deletedAt: Date | null;
      } = {
        code: e["@_code"],
        studentId: student.id,
        studentSyncKey: student.syncKey,
        courseId,
        courseSyncKey: courseSyncKey || null,
        scenarioNumbers,
        scenarioIds: [], // sẽ khôi phục dưới đây
        pressedTimesMs,
        mcAnswers,
        scenarioScores,
        totalScore,
        maxScore,
        passed,
        startedAt,
        completedAt,
        updatedAt: remoteUpdated,
        deletedAt: remoteDeleted,
      };
      // Map scenarioNumbers → scenarioIds trong máy hiện tại
      if (scenarioNumbers.length > 0) {
        const scRows = await db
          .select({ id: scenarios.id, number: scenarios.number })
          .from(scenarios)
          .where(inArray(scenarios.number, scenarioNumbers));
        const map = new Map(scRows.map((r) => [r.number, r.id]));
        payload.scenarioIds = scenarioNumbers.map((n) => map.get(n) ?? 0);
      }
      if (!existing) {
        await db.insert(examSessions).values(payload);
        report.inserted.sessions++;
      } else if (remoteUpdated.getTime() > existing.updatedAt.getTime()) {
        await db
          .update(examSessions)
          .set(payload)
          .where(eq(examSessions.id, existing.id));
        report.updated.sessions++;
      } else {
        report.skipped.sessions++;
      }
    } catch (err) {
      report.errors.push(
        `Session lỗi: ${err instanceof Error ? err.message : "lỗi"}`,
      );
    }
  }

  return report;
}

function normalizeToArray(x: unknown): unknown[] {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  return [x];
}

// -------------------- LOG --------------------

// Ghi nhật ký đồng bộ. Hàm này được gọi cả trong khối catch, nên một lỗi khi
// ghi log không được phép che mất lỗi gốc — chỉ ghi ra console và đi tiếp.
export async function logSync(
  direction: "push" | "pull" | "export" | "import",
  status: "success" | "error",
  counts: SyncCounts,
  message?: string,
  peerId?: number | null,
) {
  try {
    await db.insert(syncLogs).values({
      peerId: peerId ?? null,
      direction,
      status,
      courses: counts.courses,
      students: counts.students,
      sessions: counts.sessions,
      message: message ?? null,
    });
  } catch (e) {
    console.error(
      `[sync] Không ghi được nhật ký đồng bộ (${direction}/${status}: ${message ?? ""}):`,
      e,
    );
  }
}

// -------------------- PEER SYNC --------------------

export type PeerSyncResult = {
  push: { ok: boolean; counts: SyncCounts; message?: string };
  pull: {
    ok: boolean;
    counts: SyncCounts;
    report?: MergeReport;
    message?: string;
  };
};

export async function runPeerSync(peerId: number): Promise<PeerSyncResult> {
  const [peer] = await db
    .select()
    .from(syncPeers)
    .where(eq(syncPeers.id, peerId));
  if (!peer) {
    return {
      push: { ok: false, counts: emptyCounts(), message: "Không tìm thấy peer" },
      pull: { ok: false, counts: emptyCounts(), message: "Không tìm thấy peer" },
    };
  }

  const result: PeerSyncResult = {
    push: { ok: false, counts: emptyCounts() },
    pull: { ok: false, counts: emptyCounts() },
  };

  // PUSH: gửi tất cả bản ghi cập nhật kể từ lastPushedAt
  try {
    const { xml, counts, generatedAt } = await buildSyncXml({
      since: peer.lastPushedAt ?? undefined,
      sourceName: "peer-push",
    });
    const res = await fetch(
      `${peer.baseUrl.replace(/\/$/, "")}/api/sync/push`,
      {
        method: "POST",
        headers: {
          "content-type": "application/xml",
          "x-sync-token": peer.token,
        },
        body: xml,
      },
    );
    const bodyText = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${bodyText.slice(0, 300)}`);
    }
    await db
      .update(syncPeers)
      .set({ lastPushedAt: generatedAt })
      .where(eq(syncPeers.id, peer.id));
    await logSync("push", "success", counts, `Đã gửi tới ${peer.name}`, peer.id);
    result.push = { ok: true, counts };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "lỗi";
    console.error(`[sync] Push tới peer ${peer.name} thất bại:`, e);
    await logSync("push", "error", emptyCounts(), msg, peer.id);
    result.push = { ok: false, counts: emptyCounts(), message: msg };
  }

  // PULL: kéo dữ liệu từ peer về (delta theo lastPullCursor)
  try {
    const since = peer.lastPullCursor
      ? peer.lastPullCursor.toISOString()
      : "";
    const url =
      `${peer.baseUrl.replace(/\/$/, "")}/api/sync/pull` +
      (since ? `?since=${encodeURIComponent(since)}` : "");
    const res = await fetch(url, {
      headers: { "x-sync-token": peer.token, accept: "application/xml" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    const xml = await res.text();
    const generatedAt = new Date();
    const report = await mergeSyncXml(xml);
    await db
      .update(syncPeers)
      .set({ lastPulledAt: generatedAt, lastPullCursor: generatedAt })
      .where(eq(syncPeers.id, peer.id));
    await logSync(
      "pull",
      report.errors.length > 0 ? "error" : "success",
      report.counts,
      `Từ ${peer.name}: nhận ${report.counts.courses}C/${report.counts.students}S/${report.counts.sessions}E; mới ${report.inserted.courses}/${report.inserted.students}/${report.inserted.sessions}; cập nhật ${report.updated.courses}/${report.updated.students}/${report.updated.sessions}`,
      peer.id,
    );
    result.pull = {
      ok: report.errors.length === 0,
      counts: report.counts,
      report,
      // Kèm lý do khi merge có bản ghi lỗi, tránh báo "✕" mà không rõ nguyên nhân.
      message:
        report.errors.length > 0
          ? report.errors.slice(0, 5).join("; ")
          : undefined,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "lỗi";
    console.error(`[sync] Pull từ peer ${peer.name} thất bại:`, e);
    await logSync("pull", "error", emptyCounts(), msg, peer.id);
    result.pull = { ok: false, counts: emptyCounts(), message: msg };
  }

  return result;
}

function emptyCounts(): SyncCounts {
  return { courses: 0, students: 0, sessions: 0 };
}

// Silence unused imports
void or;
void isNotNull;
void isNull;
