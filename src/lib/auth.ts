import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "admin_session";
const EXAM_COOKIE_NAME = "exam_access";
const IS_PRODUCTION = process.env.NODE_ENV === "production";

let cachedSecret: string | null = null;

// Lấy khóa ký cookie. Ở production bắt buộc có ADMIN_COOKIE_SECRET — không có
// giá trị mặc định trong mã nguồn, vì biết khóa là giả mạo được phiên admin.
function getSecret(): string {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.ADMIN_COOKIE_SECRET;
  if (fromEnv && fromEnv.length >= 16) {
    cachedSecret = fromEnv;
    return cachedSecret;
  }
  if (IS_PRODUCTION) {
    throw new Error(
      "Thiếu biến môi trường ADMIN_COOKIE_SECRET (tối thiểu 16 ký tự). " +
        "Hãy đặt một chuỗi ngẫu nhiên dài trong Environment Variables trước khi chạy production.",
    );
  }
  // Dev: khóa ngẫu nhiên theo tiến trình.
  cachedSecret = randomBytes(32).toString("hex");
  return cachedSecret;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, 64);
  const hashBuf = Buffer.from(hash, "hex");
  if (derived.length !== hashBuf.length) return false;
  return timingSafeEqual(derived, hashBuf);
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("hex");
}

function signatureMatches(payload: string, sig: string): boolean {
  const expected = Buffer.from(sign(payload), "utf8");
  const actual = Buffer.from(sig, "utf8");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

export function createSessionToken(adminId: number, username: string): string {
  const expires = Date.now() + 1000 * 60 * 60 * 12; // 12h
  const payload = JSON.stringify({ id: adminId, u: username, e: expires });
  const b64 = Buffer.from(payload).toString("base64url");
  const sig = sign(b64);
  return `${b64}.${sig}`;
}

export type AdminSession = { id: number; username: string; expires: number };

export function parseSessionToken(token: string | undefined): AdminSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  if (!signatureMatches(b64, sig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString());
    if (typeof parsed.e !== "number" || parsed.e < Date.now()) return null;
    return { id: parsed.id, username: parsed.u, expires: parsed.e };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  return parseSessionToken(store.get(COOKIE_NAME)?.value);
}

export async function setAdminCookie(token: string) {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: IS_PRODUCTION,
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearAdminCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;
export const EXAM_ACCESS_COOKIE_NAME = EXAM_COOKIE_NAME;

// ------- Quyền truy cập phiên thi của học viên -------
// Phiên thi chỉ được nhận dạng bằng id tuần tự, nên nếu không có vé truy cập
// thì bất kỳ ai cũng đoán được id để xem hồ sơ/điểm hoặc nộp bài hộ người khác.
// Vé là chuỗi ký HMAC gắn với đúng sessionId, phát khi học viên vào thi.

export function createExamAccessToken(sessionId: number): string {
  const expires = Date.now() + 1000 * 60 * 60 * 6; // 6h
  const payload = Buffer.from(
    JSON.stringify({ s: sessionId, e: expires }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function examAccessTokenAllows(
  token: string | undefined,
  sessionId: number,
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [b64, sig] = parts;
  if (!signatureMatches(b64, sig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString());
    if (typeof parsed.e !== "number" || parsed.e < Date.now()) return false;
    return parsed.s === sessionId;
  } catch {
    return false;
  }
}

export async function setExamAccessCookie(sessionId: number) {
  const store = await cookies();
  store.set(EXAM_COOKIE_NAME, createExamAccessToken(sessionId), {
    httpOnly: true,
    sameSite: "lax",
    secure: IS_PRODUCTION,
    path: "/",
    maxAge: 60 * 60 * 6,
  });
}

// Học viên xem được phiên thi của chính mình; quản trị viên xem được tất cả.
export async function canAccessExamSession(sessionId: number): Promise<boolean> {
  const store = await cookies();
  if (examAccessTokenAllows(store.get(EXAM_COOKIE_NAME)?.value, sessionId))
    return true;
  return (await getAdminSession()) !== null;
}
