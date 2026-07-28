import { afterEach, describe, expect, it, vi } from "vitest";

type CookieOptions = Record<string, unknown>;

const store = {
  jar: new Map<string, string>(),
  options: new Map<string, CookieOptions>(),
  get(name: string) {
    const value = store.jar.get(name);
    return value === undefined ? undefined : { name, value };
  },
  set(name: string, value: string, options: CookieOptions) {
    store.jar.set(name, value);
    store.options.set(name, options);
  },
  delete(name: string) {
    store.jar.delete(name);
  },
};

vi.mock("next/headers", () => ({
  cookies: async () => store,
}));

const {
  ADMIN_COOKIE_NAME,
  clearAdminCookie,
  createSessionToken,
  getAdminSession,
  hashPassword,
  parseSessionToken,
  setAdminCookie,
  verifyPassword,
} = await import("../auth");

afterEach(() => {
  store.jar.clear();
  store.options.clear();
  vi.useRealTimers();
});

describe("hashPassword / verifyPassword", () => {
  it("xác thực đúng mật khẩu đã băm", () => {
    const stored = hashPassword("123456");
    expect(verifyPassword("123456", stored)).toBe(true);
  });

  it("từ chối mật khẩu sai", () => {
    expect(verifyPassword("sai", hashPassword("123456"))).toBe(false);
  });

  it("sinh salt ngẫu nhiên nên 2 lần băm khác nhau", () => {
    expect(hashPassword("123456")).not.toBe(hashPassword("123456"));
  });

  it("từ chối chuỗi lưu trữ sai định dạng", () => {
    expect(verifyPassword("123456", "")).toBe(false);
    expect(verifyPassword("123456", "khong-co-salt")).toBe(false);
    expect(verifyPassword("123456", "salt:")).toBe(false);
  });

  it("từ chối khi độ dài hash không khớp", () => {
    const [salt] = hashPassword("123456").split(":");
    expect(verifyPassword("123456", `${salt}:abcd`)).toBe(false);
  });
});

describe("createSessionToken / parseSessionToken", () => {
  it("tạo và đọc lại được phiên đăng nhập", () => {
    const session = parseSessionToken(createSessionToken(7, "admin"));
    expect(session).toMatchObject({ id: 7, username: "admin" });
    expect(session!.expires).toBeGreaterThan(Date.now());
  });

  it("trả null với token trống hoặc sai cấu trúc", () => {
    expect(parseSessionToken(undefined)).toBeNull();
    expect(parseSessionToken("")).toBeNull();
    expect(parseSessionToken("khong-co-cham")).toBeNull();
    expect(parseSessionToken("a.b.c")).toBeNull();
  });

  it("trả null khi chữ ký không hợp lệ", () => {
    const [b64] = createSessionToken(1, "admin").split(".");
    expect(parseSessionToken(`${b64}.deadbeef`)).toBeNull();
  });

  it("trả null khi payload bị sửa (chữ ký không còn khớp)", () => {
    const token = createSessionToken(1, "admin");
    const forged = Buffer.from(
      JSON.stringify({ id: 999, u: "hacker", e: Date.now() + 10000 }),
    ).toString("base64url");
    expect(parseSessionToken(`${forged}.${token.split(".")[1]}`)).toBeNull();
  });

  it("trả null khi token đã hết hạn", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const token = createSessionToken(1, "admin");
    vi.setSystemTime(new Date("2026-01-02T00:00:00Z"));
    expect(parseSessionToken(token)).toBeNull();
  });
});

describe("cookie phiên admin", () => {
  it("ghi cookie httpOnly có hạn 12 giờ", async () => {
    await setAdminCookie(createSessionToken(1, "admin"));
    expect(store.options.get(ADMIN_COOKIE_NAME)).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
  });

  it("đọc phiên từ cookie và xóa được cookie", async () => {
    await setAdminCookie(createSessionToken(3, "admin"));
    await expect(getAdminSession()).resolves.toMatchObject({
      id: 3,
      username: "admin",
    });
    await clearAdminCookie();
    await expect(getAdminSession()).resolves.toBeNull();
  });

  it("trả null khi chưa đăng nhập", async () => {
    await expect(getAdminSession()).resolves.toBeNull();
  });
});
