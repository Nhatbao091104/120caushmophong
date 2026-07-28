import { db } from "@/db";
import { sql } from "drizzle-orm";

let didBootstrap = false;

export async function bootstrapSchema(): Promise<void> {
  if (didBootstrap) {
    try {
      const r = await db.execute<{ table_name: string }>(
        sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'scenarios'`,
      );
      if (r.rows.length > 0) return;
    } catch (e) {
      // Không truy vấn được catalog (thường là mất kết nối DB) — ghi log rồi thử
      // chạy lại bootstrap; nếu DB vẫn hỏng, lỗi sẽ nổi lên từ runBootstrap().
      console.error("[bootstrap] Không kiểm tra được bảng 'scenarios':", e);
    }
    didBootstrap = false;
  }
  await runBootstrap();
  didBootstrap = true;
}

async function runBootstrap() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS courses (
      id SERIAL PRIMARY KEY,
      sync_key TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      license_class TEXT NOT NULL DEFAULT 'B',
      exam_date TEXT,
      is_locked BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT now(),
      updated_at TIMESTAMP NOT NULL DEFAULT now(),
      deleted_at TIMESTAMP
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS courses_code_idx ON courses (code)`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS courses_sync_key_idx ON courses (sync_key)`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      sync_key TEXT NOT NULL,
      course_id INTEGER NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
      course_sync_key TEXT NOT NULL DEFAULT '',
      sbd TEXT NOT NULL,
      full_name TEXT NOT NULL,
      dob TEXT NOT NULL,
      gender TEXT,
      id_number TEXT NOT NULL,
      license_class TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      retake_approved BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT now(),
      updated_at TIMESTAMP NOT NULL DEFAULT now(),
      deleted_at TIMESTAMP
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS students_sbd_course_idx ON students (course_id, sbd)`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS students_sync_key_idx ON students (sync_key)`);
  // Cơ sở dữ liệu cũ (tạo trước khi có tính năng duyệt thi lại) sẽ thiếu
  // cột này — thêm vào nếu chưa có.
  await db.execute(sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS retake_approved BOOLEAN NOT NULL DEFAULT false`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS admins_username_idx ON admins (username)`);

  // Bảng scenarios phiên bản cũ (trước khi có 4 ý câu hỏi/tình huống) sẽ thiếu
  // cột `parts`. Nội dung bảng này do hệ thống tự sinh lại hoàn toàn (ensureSeed),
  // không chứa dữ liệu người dùng nhập, nên có thể xóa bảng cũ an toàn để tạo
  // lại đúng cấu trúc mới bên dưới.
  try {
    const cols = await db.execute<{ column_name: string }>(
      sql`SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'scenarios'`,
    );
    if (cols.rows.length > 0 && !cols.rows.some((c) => c.column_name === "parts")) {
      await db.execute(sql`DROP TABLE scenarios`);
    }
  } catch (e) {
    // Bảng chưa tồn tại thì CREATE TABLE bên dưới sẽ tạo mới, nhưng mọi lỗi khác
    // (mất kết nối, thiếu quyền DROP) cần hiện ra thay vì bị nuốt.
    console.error(
      "[bootstrap] Không kiểm tra/xóa được bảng 'scenarios' phiên bản cũ:",
      e,
    );
  }

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS scenarios (
      id SERIAL PRIMARY KEY,
      number INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      video_url TEXT NOT NULL,
      time1_ms INTEGER NOT NULL,
      time2_ms INTEGER NOT NULL,
      video_duration_ms INTEGER NOT NULL,
      parts JSONB NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS scenarios_number_idx ON scenarios (number)`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS exam_sessions (
      id SERIAL PRIMARY KEY,
      sync_key TEXT NOT NULL,
      code TEXT NOT NULL,
      student_id INTEGER NOT NULL REFERENCES students (id) ON DELETE CASCADE,
      student_sync_key TEXT NOT NULL DEFAULT '',
      course_id INTEGER REFERENCES courses (id) ON DELETE SET NULL,
      course_sync_key TEXT,
      scenario_numbers JSONB NOT NULL DEFAULT '[]',
      scenario_ids JSONB NOT NULL DEFAULT '[]',
      pressed_times_ms JSONB,
      mc_answers JSONB,
      scenario_scores JSONB,
      total_score REAL,
      max_score REAL NOT NULL DEFAULT 10,
      passed BOOLEAN,
      started_at TIMESTAMP NOT NULL DEFAULT now(),
      completed_at TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT now(),
      deleted_at TIMESTAMP
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS exam_sessions_sync_key_idx ON exam_sessions (sync_key)`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sync_peers (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      base_url TEXT NOT NULL,
      token TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT true,
      last_pushed_at TIMESTAMP,
      last_pulled_at TIMESTAMP,
      last_pull_cursor TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS sync_peers_name_idx ON sync_peers (name)`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sync_logs (
      id SERIAL PRIMARY KEY,
      peer_id INTEGER REFERENCES sync_peers (id) ON DELETE SET NULL,
      direction TEXT NOT NULL,
      status TEXT NOT NULL,
      courses INTEGER NOT NULL DEFAULT 0,
      students INTEGER NOT NULL DEFAULT 0,
      sessions INTEGER NOT NULL DEFAULT 0,
      message TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  // Tự dọn dữ liệu mồ côi: những phiên thi thuộc về học viên đã bị xóa (từ
  // trước khi có bản sửa xóa-học-viên-thì-xóa-luôn-phiên-thi) nhưng bản thân
  // phiên thi đó chưa được đánh dấu xóa. Chạy mỗi lần khởi động server, không
  // ảnh hưởng gì nếu không có dữ liệu mồ côi.
  await db.execute(sql`
    UPDATE exam_sessions
    SET deleted_at = now(), updated_at = now()
    WHERE deleted_at IS NULL
      AND student_id IN (SELECT id FROM students WHERE deleted_at IS NOT NULL)
  `);
}
