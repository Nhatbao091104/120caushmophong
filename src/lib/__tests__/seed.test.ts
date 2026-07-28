import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "@/test/fake-db";

const fake = new FakeDb();
vi.mock("@/db", () => ({ db: fake }));

const bootstrapSchema = vi.fn(async () => {});
vi.mock("../bootstrap", () => ({ bootstrapSchema }));

const { admins, courses, scenarios } = await import("@/db/schema");
const { hashPassword, verifyPassword } = await import("../auth");

async function freshSeed() {
  vi.resetModules();
  const { ensureSeed } = await import("../seed");
  return ensureSeed;
}

beforeEach(() => {
  fake.seed(scenarios, []);
  fake.seed(admins, []);
  fake.seed(courses, []);
  bootstrapSchema.mockClear();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("ensureSeed", () => {
  it("tạo schema, 120 tình huống, tài khoản admin và khóa mẫu K01", async () => {
    const ensureSeed = await freshSeed();
    await ensureSeed();

    expect(bootstrapSchema).toHaveBeenCalledOnce();
    expect(fake.all(scenarios)).toHaveLength(120);

    const [admin] = fake.all(admins) as { passwordHash: string }[];
    expect(admin).toMatchObject({ username: "admin" });
    expect(verifyPassword("123456", admin.passwordHash)).toBe(true);

    expect(fake.all(courses)).toHaveLength(1);
    expect(fake.all(courses)[0]).toMatchObject({
      code: "K01",
      licenseClass: "B",
    });
  });

  it("chỉ chạy phần seed đúng một lần cho mỗi tiến trình", async () => {
    const ensureSeed = await freshSeed();
    await ensureSeed();
    fake.seed(courses, []);

    await ensureSeed();

    expect(bootstrapSchema).toHaveBeenCalledTimes(2);
    expect(fake.all(courses)).toHaveLength(0);
    expect(fake.all(scenarios)).toHaveLength(120);
  });

  it("nạp lại ngân hàng câu hỏi khi dữ liệu cũ không khớp phiên bản", async () => {
    fake.seed(scenarios, [
      ...Array.from({ length: 120 }, (_, i) => ({
        id: i + 1,
        number: i + 1,
        parts: [{ key: "name", correctIndex: 0, options: ["cu"] }],
      })),
    ]);

    const ensureSeed = await freshSeed();
    await ensureSeed();

    expect(fake.all(scenarios)).toHaveLength(120);
    const [first] = fake.all(scenarios) as { parts: unknown[] }[];
    expect(first.parts).toHaveLength(4);
  });

  it("đặt lại mật khẩu admin khi mật khẩu hiện tại không phải 123456", async () => {
    fake.seed(admins, [
      { id: 1, username: "admin", passwordHash: hashPassword("admin123") },
    ]);

    const ensureSeed = await freshSeed();
    await ensureSeed();

    const [admin] = fake.all(admins) as { passwordHash: string }[];
    expect(verifyPassword("123456", admin.passwordHash)).toBe(true);
    expect(fake.all(admins)).toHaveLength(1);
  });

  it("giữ nguyên khóa học đã có, không tạo thêm K01", async () => {
    fake.seed(courses, [{ id: 5, code: "K09", name: "Khóa K09" }]);

    const ensureSeed = await freshSeed();
    await ensureSeed();

    expect(fake.all(courses)).toHaveLength(1);
    expect(fake.all(courses)[0]).toMatchObject({ code: "K09" });
  });
});
