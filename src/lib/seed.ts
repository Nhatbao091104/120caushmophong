import { db } from "@/db";
import { admins, courses, scenarios } from "@/db/schema";
import { count, eq } from "drizzle-orm";
import { buildScenarios } from "./scenarios-data";
import { hashPassword } from "./auth";
import { bootstrapSchema } from "./bootstrap";
import { randomBytes } from "crypto";

const SCENARIOS_DATA_VERSION = 6;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_FULLNAME = "Quản trị viên máy chủ";

// Mật khẩu admin ban đầu lấy từ ADMIN_INITIAL_PASSWORD. Nếu không đặt thì sinh
// ngẫu nhiên và in ra log một lần duy nhất — không dùng mật khẩu mặc định
// cố định, và không bao giờ đặt lại mật khẩu của tài khoản đã tồn tại.
function initialAdminPassword(): { password: string; generated: boolean } {
  const fromEnv = process.env.ADMIN_INITIAL_PASSWORD;
  if (fromEnv && fromEnv.length >= 8) return { password: fromEnv, generated: false };
  return { password: randomBytes(12).toString("base64url"), generated: true };
}

let seededOnce = false;

export async function ensureSeed() {
  // bootstrapSchema sẽ kiểm tra bảng có tồn tại không (cache thông minh)
  await bootstrapSchema();
  if (seededOnce) return;

  // Bước 2: seed 120 tình huống mô phỏng
  const [{ n: scenarioCount }] = await db
    .select({ n: count() })
    .from(scenarios);
  const fresh = buildScenarios();

  let needReseed = Number(scenarioCount) < 120;
  if (!needReseed) {
    const [check] = await db
      .select()
      .from(scenarios)
      .where(eq(scenarios.number, 1));
    if (
      !check ||
      JSON.stringify(check.parts) !== JSON.stringify(fresh[0].parts)
    ) {
      needReseed = true;
    }
  }
  if (needReseed) {
    await db.delete(scenarios);
    for (let i = 0; i < fresh.length; i += 40) {
      const chunk = fresh.slice(i, i + 40);
      await db.insert(scenarios).values(chunk);
    }
    console.log(
      `[seed] Đã cập nhật ngân hàng câu hỏi phiên bản ${SCENARIOS_DATA_VERSION}`,
    );
  }

  // Bước 3: tài khoản admin — chỉ tạo khi chưa tồn tại
  const [existing] = await db
    .select()
    .from(admins)
    .where(eq(admins.username, ADMIN_USERNAME));

  if (!existing) {
    const { password, generated } = initialAdminPassword();
    await db.insert(admins).values({
      username: ADMIN_USERNAME,
      passwordHash: hashPassword(password),
      fullName: ADMIN_FULLNAME,
    });
    console.log(
      `[seed] Đã tạo tài khoản admin (${ADMIN_USERNAME})` +
        (generated
          ? ` với mật khẩu ngẫu nhiên: ${password} — hãy đăng nhập và đổi ngay.`
          : ` (mật khẩu lấy từ ADMIN_INITIAL_PASSWORD)`),
    );
  }

  // Bước 4: khóa mẫu K01
  const [{ n: courseCount }] = await db.select({ n: count() }).from(courses);
  if (Number(courseCount) === 0) {
    const today = new Date().toISOString().slice(0, 10);
    await db.insert(courses).values({
      code: "K01",
      name: "Khóa sát hạch mẫu K01 (Hạng B/B1)",
      licenseClass: "B",
      examDate: today,
    });
  }

  seededOnce = true;
}
