import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  real,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { randomUUID } from "crypto";
import type { ScenarioPart } from "@/lib/parts";

const newUUID = () => randomUUID();
const now = () => new Date();

// Khóa học
export const courses = pgTable(
  "courses",
  {
    id: serial("id").primaryKey(),
    syncKey: text("sync_key").notNull().$defaultFn(newUUID),
    code: text("code").notNull(),
    name: text("name").notNull(),
    licenseClass: text("license_class").notNull().default("B"),
    examDate: text("exam_date"),
    isLocked: boolean("is_locked").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().$defaultFn(now),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().$defaultFn(now),
    deletedAt: timestamp("deleted_at", { mode: "date" }),
  },
  (t) => ({
    codeIdx: uniqueIndex("courses_code_idx").on(t.code),
    syncKeyIdx: uniqueIndex("courses_sync_key_idx").on(t.syncKey),
  }),
);

// Học viên
export const students = pgTable(
  "students",
  {
    id: serial("id").primaryKey(),
    syncKey: text("sync_key").notNull().$defaultFn(newUUID),
    courseId: integer("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    courseSyncKey: text("course_sync_key").notNull().default(""),
    sbd: text("sbd").notNull(),
    fullName: text("full_name").notNull(),
    dob: text("dob").notNull(),
    gender: text("gender"),
    idNumber: text("id_number").notNull(),
    licenseClass: text("license_class").notNull(),
    phone: text("phone"),
    address: text("address"),
    source: text("source").notNull().default("manual"),
    // Học viên chỉ được thi 1 lần; admin bật cờ này để cho phép thi thêm 1 lượt nữa
    retakeApproved: boolean("retake_approved").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().$defaultFn(now),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().$defaultFn(now),
    deletedAt: timestamp("deleted_at", { mode: "date" }),
  },
  (t) => ({
    sbdInCourseIdx: uniqueIndex("students_sbd_course_idx").on(t.courseId, t.sbd),
    syncKeyIdx: uniqueIndex("students_sync_key_idx").on(t.syncKey),
  }),
);

// Admin
export const admins = pgTable(
  "admins",
  {
    id: serial("id").primaryKey(),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().$defaultFn(now),
  },
  (t) => ({
    usernameIdx: uniqueIndex("admins_username_idx").on(t.username),
  }),
);

// 120 tình huống mô phỏng
export const scenarios = pgTable(
  "scenarios",
  {
    id: serial("id").primaryKey(),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    videoUrl: text("video_url").notNull(),
    time1Ms: integer("time1_ms").notNull(),
    time2Ms: integer("time2_ms").notNull(),
    videoDurationMs: integer("video_duration_ms").notNull(),
    // 4 câu hỏi trắc nghiệm (4 ý), mỗi ý 0,25 điểm — xem src/lib/parts.ts
    parts: jsonb("parts").notNull().$type<ScenarioPart[]>(),
    explanation: text("explanation").notNull(),
  },
  (t) => ({
    numIdx: uniqueIndex("scenarios_number_idx").on(t.number),
  }),
);

// Phiên thi
export const examSessions = pgTable(
  "exam_sessions",
  {
    id: serial("id").primaryKey(),
    syncKey: text("sync_key").notNull().$defaultFn(newUUID),
    code: text("code").notNull(),
    studentId: integer("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    studentSyncKey: text("student_sync_key").notNull().default(""),
    courseId: integer("course_id").references(() => courses.id, { onDelete: "set null" }),
    courseSyncKey: text("course_sync_key"),
    scenarioNumbers: jsonb("scenario_numbers").notNull().$type<number[]>().default([]),
    scenarioIds: jsonb("scenario_ids").notNull().$type<number[]>().default([]),
    pressedTimesMs: jsonb("pressed_times_ms").$type<(number | null)[]>(),
    // Đáp án trắc nghiệm: [tình huống][ý 1..4] — mỗi tình huống có 4 câu (0,25đ/câu)
    mcAnswers: jsonb("mc_answers").$type<(number | null)[][]>(),
    scenarioScores: jsonb("scenario_scores").$type<number[]>(),
    totalScore: real("total_score"),
    maxScore: real("max_score").notNull().default(10),
    passed: boolean("passed"),
    startedAt: timestamp("started_at", { mode: "date" }).notNull().$defaultFn(now),
    completedAt: timestamp("completed_at", { mode: "date" }),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().$defaultFn(now),
    deletedAt: timestamp("deleted_at", { mode: "date" }),
  },
  (t) => ({
    syncKeyIdx: uniqueIndex("exam_sessions_sync_key_idx").on(t.syncKey),
  }),
);

// Peer đồng bộ
export const syncPeers = pgTable(
  "sync_peers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    baseUrl: text("base_url").notNull(),
    token: text("token").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    lastPushedAt: timestamp("last_pushed_at", { mode: "date" }),
    lastPulledAt: timestamp("last_pulled_at", { mode: "date" }),
    lastPullCursor: timestamp("last_pull_cursor", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().$defaultFn(now),
  },
  (t) => ({
    nameIdx: uniqueIndex("sync_peers_name_idx").on(t.name),
  }),
);

// Log đồng bộ
export const syncLogs = pgTable("sync_logs", {
  id: serial("id").primaryKey(),
  peerId: integer("peer_id").references(() => syncPeers.id, { onDelete: "set null" }),
  direction: text("direction").notNull(),
  status: text("status").notNull(),
  courses: integer("courses").notNull().default(0),
  students: integer("students").notNull().default(0),
  sessions: integer("sessions").notNull().default(0),
  message: text("message"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().$defaultFn(now),
});
