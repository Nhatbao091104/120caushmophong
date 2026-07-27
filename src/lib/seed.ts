import { db } from "@/db";
import { admins, courses, scenarios } from "@/db/schema";
import { count, eq } from "drizzle-orm";
import { buildScenarios } from "./scenarios-data";
import { hashPassword, verifyPassword } from "./auth";
import { bootstrapSchema } from "./bootstrap";

const SCENARIOS_DATA_VERSION = 6;
const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "123456";
const ADMIN_FULLNAME = "Quản trị viên máy chủ";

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

  // Bước 3: tài khoản admin — luôn đảm bảo admin/123456 đăng nhập được
  const [existing] = await db
    .select()
    .from(admins)
    .where(eq(admins.username, ADMIN_USERNAME));

  if (!existing) {
    // Chưa có admin nào → tạo mới
    await db.insert(admins).values({
      username: ADMIN_USERNAME,
      passwordHash: hashPassword(ADMIN_PASSWORD),
      fullName: ADMIN_FULLNAME,
    });
    console.log(`[seed] Đã tạo tài khoản admin (${ADMIN_USERNAME})`);
  } else if (!verifyPassword(ADMIN_PASSWORD, existing.passwordHash)) {
    // Có admin nhưng password cũ (admin123) hoặc bất kỳ → đổi sang 123456
    await db
      .update(admins)
      .set({ passwordHash: hashPassword(ADMIN_PASSWORD) })
      .where(eq(admins.id, existing.id));
    console.log(`[seed] Đã cập nhật mật khẩu admin → ${ADMIN_PASSWORD}`);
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
