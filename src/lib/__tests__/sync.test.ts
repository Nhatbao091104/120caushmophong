import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "@/test/fake-db";

const fake = new FakeDb();
vi.mock("@/db", () => ({ db: fake }));

const { courses, examSessions, scenarios, students, syncLogs, syncPeers } =
  await import("@/db/schema");
const { buildSyncXml, logSync, mergeSyncXml, runPeerSync } = await import(
  "../sync"
);

const T0 = new Date("2026-01-01T00:00:00.000Z");
const T1 = new Date("2026-02-01T00:00:00.000Z");
const T2 = new Date("2026-03-01T00:00:00.000Z");

const course = {
  id: 1,
  syncKey: "course-key",
  code: "K01",
  name: "Khóa K01",
  licenseClass: "B",
  examDate: "2026-08-01",
  isLocked: false,
  createdAt: T0,
  updatedAt: T1,
  deletedAt: null,
};

const student = {
  id: 1,
  syncKey: "student-key",
  courseId: 1,
  courseSyncKey: "course-key",
  sbd: "K01-001",
  fullName: "Nguyễn Văn A",
  dob: "1990-05-15",
  gender: "Nam",
  idNumber: "012345678901",
  licenseClass: "B",
  phone: null,
  address: null,
  source: "manual",
  retakeApproved: false,
  createdAt: T0,
  updatedAt: T1,
  deletedAt: null,
};

const session = {
  id: 1,
  syncKey: "session-key",
  code: "MP-000001-1234",
  studentId: 1,
  studentSyncKey: "student-key",
  courseId: 1,
  courseSyncKey: "course-key",
  scenarioIds: [11, 12],
  scenarioNumbers: [1, 2],
  pressedTimesMs: [1200, null],
  mcAnswers: [
    [0, 1, 2, 3],
    [0, null, 2, 3],
  ],
  scenarioScores: [1, 0.75],
  totalScore: 1.75,
  maxScore: 10,
  passed: false,
  startedAt: T1,
  completedAt: T1,
  updatedAt: T1,
  deletedAt: null,
};

beforeEach(() => {
  fake.seed(courses, []);
  fake.seed(students, []);
  fake.seed(examSessions, []);
  fake.seed(scenarios, []);
  fake.seed(syncLogs, []);
  fake.seed(syncPeers, []);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildSyncXml", () => {
  it("xuất toàn bộ dữ liệu thành gói XML kèm số lượng bản ghi", async () => {
    fake.seed(courses, [course]);
    fake.seed(students, [student]);
    fake.seed(examSessions, [session]);

    const { xml, counts } = await buildSyncXml({ sourceName: "may-chu-1" });

    expect(counts).toEqual({ courses: 1, students: 1, sessions: 1 });
    expect(xml).toContain('sourceName="may-chu-1"');
    expect(xml).toContain('syncKey="course-key"');
    expect(xml).toContain('sbd="K01-001"');
    // mcAnswers: các ý nối bằng "," — các tình huống nối bằng ";"
    expect(xml).toContain('mcAnswers="0,1,2,3;0,,2,3"');
    expect(xml).toContain('pressedTimesMs="1200,"');
    expect(xml).toContain('passed="false"');
  });

  it("chỉ xuất bản ghi mới hơn mốc since (đồng bộ delta)", async () => {
    fake.seed(courses, [course, { ...course, id: 2, syncKey: "cu", updatedAt: T0 }]);

    const { xml, counts } = await buildSyncXml({ since: T1 });

    expect(counts.courses).toBe(0);
    expect(xml).toContain('since="2026-02-01T00:00:00.000Z"');

    const after = await buildSyncXml({ since: new Date("2025-12-01") });
    expect(after.counts.courses).toBe(2);
  });

  it("để trống các trường tuỳ chọn khi phiên thi chưa hoàn thành", async () => {
    fake.seed(students, [student]);
    fake.seed(examSessions, [
      {
        ...session,
        totalScore: null,
        passed: null,
        completedAt: null,
        pressedTimesMs: null,
        mcAnswers: null,
      },
    ]);

    const { xml } = await buildSyncXml();
    expect(xml).toContain('totalScore=""');
    expect(xml).toContain('passed=""');
    expect(xml).toContain('completedAt=""');
    expect(xml).toContain('mcAnswers=""');
  });
});

async function roundTrip() {
  const { xml } = await buildSyncXml();
  fake.seed(courses, []);
  fake.seed(students, []);
  fake.seed(examSessions, []);
  return xml;
}

describe("mergeSyncXml", () => {
  it("nhập mới khóa học, học viên và phiên thi từ gói XML", async () => {
    fake.seed(courses, [course]);
    fake.seed(students, [student]);
    fake.seed(examSessions, [session]);
    fake.seed(scenarios, [
      { id: 91, number: 1 },
      { id: 92, number: 2 },
    ]);
    const xml = await roundTrip();

    const report = await mergeSyncXml(xml);

    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.counts).toEqual({ courses: 1, students: 1, sessions: 1 });
    expect(report.inserted).toEqual({ courses: 1, students: 1, sessions: 1 });
    expect(fake.all(courses)[0]).toMatchObject({ code: "K01" });
    expect(fake.all(students)[0]).toMatchObject({ sbd: "K01-001" });
    // scenarioNumbers được ánh xạ sang id tình huống của máy hiện tại
    expect(fake.all(examSessions)[0]).toMatchObject({
      scenarioIds: [91, 92],
      mcAnswers: [
        [0, 1, 2, 3],
        [0, null, 2, 3],
      ],
      totalScore: 1.75,
      passed: false,
    });
  });

  it("last-write-wins: cập nhật khi bản ghi remote mới hơn", async () => {
    fake.seed(courses, [{ ...course, name: "Tên mới", updatedAt: T2 }]);
    const xml = await roundTrip();
    fake.seed(courses, [course]);

    const report = await mergeSyncXml(xml);

    expect(report.updated.courses).toBe(1);
    expect(fake.all(courses)[0]).toMatchObject({ name: "Tên mới" });
  });

  it("last-write-wins: bỏ qua khi bản ghi local mới hơn hoặc bằng", async () => {
    fake.seed(courses, [course]);
    const xml = await roundTrip();
    fake.seed(courses, [{ ...course, name: "Tên local", updatedAt: T2 }]);

    const report = await mergeSyncXml(xml);

    expect(report.skipped.courses).toBe(1);
    expect(report.updated.courses).toBe(0);
    expect(fake.all(courses)[0]).toMatchObject({ name: "Tên local" });
  });

  it("đồng bộ cả xóa mềm (deletedAt)", async () => {
    fake.seed(courses, [{ ...course, deletedAt: T2, updatedAt: T2 }]);
    const xml = await roundTrip();

    await mergeSyncXml(xml);

    expect(fake.all(courses)[0].deletedAt).toEqual(T2);
  });

  it("bỏ qua học viên khi không tìm thấy khóa học tương ứng", async () => {
    fake.seed(courses, []);
    fake.seed(students, [student]);
    const xml = await roundTrip();

    const report = await mergeSyncXml(xml);

    expect(report.skipped.students).toBe(1);
    expect(report.warnings[0]).toContain("không tìm thấy khóa");
    expect(fake.all(students)).toHaveLength(0);
  });

  it("bỏ qua học viên khi SBD đã tồn tại với syncKey khác", async () => {
    fake.seed(courses, [course]);
    fake.seed(students, [{ ...student, syncKey: "khac" }]);
    const xml = await roundTrip();
    fake.seed(courses, [course]);
    fake.seed(students, [student]);

    const report = await mergeSyncXml(xml);

    expect(report.skipped.students).toBe(1);
    expect(report.warnings[0]).toContain("đã tồn tại");
  });

  it("bỏ qua phiên thi khi không tìm thấy học viên", async () => {
    const report = await mergeSyncXml(
      `<syncPackage><examSessions><session syncKey="s1" code="MP-1" studentSyncKey="khong-ton-tai" /></examSessions></syncPackage>`,
    );

    expect(report.counts.sessions).toBe(1);
    expect(report.skipped.sessions).toBe(1);
    expect(report.warnings[0]).toContain("không tìm thấy học viên");
    expect(fake.all(examSessions)).toHaveLength(0);
  });

  it("báo lỗi khi XML không chứa <syncPackage>", async () => {
    const report = await mergeSyncXml("<other></other>");
    expect(report.errors[0]).toContain("<syncPackage>");
    expect(report.counts).toEqual({ courses: 0, students: 0, sessions: 0 });
  });

  it("tự cấp syncKey khi gói XML thiếu", async () => {
    const report = await mergeSyncXml(
      `<syncPackage><courses><course code="K02" name="Khóa K02" /></courses></syncPackage>`,
    );

    expect(report.inserted.courses).toBe(1);
    expect(fake.all(courses)[0].syncKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("gói rỗng không thay đổi gì", async () => {
    const report = await mergeSyncXml(
      '<syncPackage generatedAt="2026-01-01T00:00:00.000Z"></syncPackage>',
    );
    expect(report.counts).toEqual({ courses: 0, students: 0, sessions: 0 });
    expect(report.errors).toEqual([]);
  });
});

const peer = {
  id: 1,
  name: "May chu trung tam",
  baseUrl: "https://peer.example.com/",
  token: "secret-token",
  enabled: true,
  lastPushedAt: null,
  lastPulledAt: null,
  lastPullCursor: null,
  createdAt: T0,
};

const emptyPackage =
  '<syncPackage generatedAt="2026-01-01T00:00:00.000Z"></syncPackage>';

describe("runPeerSync", () => {
  it("báo lỗi khi không tìm thấy peer", async () => {
    const result = await runPeerSync(404);
    expect(result.push.ok).toBe(false);
    expect(result.pull.message).toBe("Không tìm thấy peer");
  });

  it("đẩy và kéo dữ liệu, cập nhật mốc đồng bộ và ghi log", async () => {
    fake.seed(syncPeers, [peer]);
    fake.seed(courses, [course]);
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => emptyPackage,
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await runPeerSync(1);

    expect(result.push.ok).toBe(true);
    expect(result.push.counts.courses).toBe(1);
    expect(result.pull.ok).toBe(true);

    const [pushCall, pullCall] = fetchMock.mock.calls as unknown as [
      [string, { headers: Record<string, string> }],
      [string, { headers: Record<string, string> }],
    ];
    // Không được nhân đôi dấu "/" khi baseUrl có sẵn dấu ở cuối
    expect(pushCall[0]).toBe("https://peer.example.com/api/sync/push");
    expect(pushCall[1].headers["x-sync-token"]).toBe("secret-token");
    expect(pullCall[0]).toBe("https://peer.example.com/api/sync/pull");

    const stored = fake.all(syncPeers)[0];
    expect(stored.lastPushedAt).toBeInstanceOf(Date);
    expect(stored.lastPulledAt).toBeInstanceOf(Date);
    expect(fake.all(syncLogs)).toHaveLength(2);
  });

  it("kéo delta theo lastPullCursor", async () => {
    fake.seed(syncPeers, [{ ...peer, lastPullCursor: T1 }]);
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => emptyPackage,
    }));
    vi.stubGlobal("fetch", fetchMock);

    await runPeerSync(1);

    const pullUrl = (fetchMock.mock.calls[1] as unknown as [string])[0];
    expect(pullUrl).toContain(
      `since=${encodeURIComponent(T1.toISOString())}`,
    );
  });

  it("ghi nhận lỗi HTTP của cả push và pull", async () => {
    fake.seed(syncPeers, [peer]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 500,
        text: async () => "loi may chu",
      })),
    );

    const result = await runPeerSync(1);

    expect(result.push.ok).toBe(false);
    expect(result.push.message).toContain("HTTP 500");
    expect(result.pull.ok).toBe(false);
    expect(result.pull.message).toContain("HTTP 500");
    expect(
      fake.all(syncLogs).every((l) => l.status === "error"),
    ).toBe(true);
    expect(fake.all(syncPeers)[0].lastPushedAt).toBeNull();
  });
});

describe("logSync", () => {
  it("ghi nhật ký đồng bộ", async () => {
    await logSync(
      "push",
      "success",
      { courses: 1, students: 2, sessions: 3 },
      "xong",
      9,
    );
    expect(fake.all(syncLogs)[0]).toMatchObject({
      peerId: 9,
      direction: "push",
      status: "success",
      courses: 1,
      students: 2,
      sessions: 3,
      message: "xong",
    });
  });

  it("mặc định peerId và message là null", async () => {
    await logSync("pull", "error", { courses: 0, students: 0, sessions: 0 });
    expect(fake.all(syncLogs)[0]).toMatchObject({
      peerId: null,
      message: null,
    });
  });
});
