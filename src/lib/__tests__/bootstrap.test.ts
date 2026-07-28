import { beforeEach, describe, expect, it, vi } from "vitest";

type ExecuteResult = { rows: Record<string, string>[] };

const execute = vi.fn<(query: unknown) => Promise<ExecuteResult>>();
vi.mock("@/db", () => ({ db: { execute } }));

async function freshBootstrap() {
  vi.resetModules();
  const { bootstrapSchema } = await import("../bootstrap");
  return bootstrapSchema;
}

function statements(): string[] {
  return execute.mock.calls.map((call) =>
    String(
      (call[0] as { queryChunks: { value?: string[] }[] }).queryChunks
        .map((c) => (Array.isArray(c.value) ? c.value.join("") : ""))
        .join(""),
    ).replace(/\s+/g, " "),
  );
}

beforeEach(() => {
  execute.mockReset();
  execute.mockResolvedValue({ rows: [] });
});

describe("bootstrapSchema", () => {
  it("tạo đầy đủ bảng, index và dọn phiên thi mồ côi", async () => {
    const bootstrapSchema = await freshBootstrap();
    await bootstrapSchema();

    const sqlText = statements().join("\n");
    for (const table of [
      "courses",
      "students",
      "admins",
      "scenarios",
      "exam_sessions",
      "sync_peers",
      "sync_logs",
    ]) {
      expect(sqlText).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(sqlText).toContain(
      "ALTER TABLE students ADD COLUMN IF NOT EXISTS retake_approved",
    );
    expect(sqlText).toContain("UPDATE exam_sessions");
    expect(sqlText).not.toContain("DROP TABLE scenarios");
  });

  it("chỉ kiểm tra nhanh ở các lần gọi sau khi schema đã sẵn sàng", async () => {
    const bootstrapSchema = await freshBootstrap();
    await bootstrapSchema();
    const firstRun = execute.mock.calls.length;

    execute.mockResolvedValue({ rows: [{ table_name: "scenarios" }] });
    await bootstrapSchema();

    expect(execute.mock.calls.length).toBe(firstRun + 1);
    expect(statements().at(-1)).toContain("information_schema.tables");
  });

  it("tạo lại schema nếu kiểm tra cho thấy bảng đã biến mất", async () => {
    const bootstrapSchema = await freshBootstrap();
    await bootstrapSchema();
    const firstRun = execute.mock.calls.length;

    await bootstrapSchema();

    expect(execute.mock.calls.length).toBeGreaterThan(firstRun + 1);
  });

  it("chạy lại bootstrap khi truy vấn kiểm tra lỗi", async () => {
    const bootstrapSchema = await freshBootstrap();
    await bootstrapSchema();
    const firstRun = execute.mock.calls.length;

    execute.mockRejectedValueOnce(new Error("mat ket noi"));
    await bootstrapSchema();

    expect(execute.mock.calls.length).toBeGreaterThan(firstRun + 1);
  });

  it("xóa bảng scenarios cũ khi thiếu cột parts", async () => {
    execute.mockImplementation(async (query) => {
      const text = String(
        (query as { queryChunks: { value?: string[] }[] }).queryChunks
          .map((c) => (Array.isArray(c.value) ? c.value.join("") : ""))
          .join(""),
      );
      if (text.includes("information_schema.columns")) {
        return { rows: [{ column_name: "number" }] };
      }
      return { rows: [] };
    });

    const bootstrapSchema = await freshBootstrap();
    await bootstrapSchema();

    expect(statements().join("\n")).toContain("DROP TABLE scenarios");
  });
});
