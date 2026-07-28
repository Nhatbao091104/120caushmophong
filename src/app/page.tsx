import Link from "next/link";
import {
  Car,
  Gauge,
  GraduationCap,
  Printer,
  RefreshCw,
  ShieldCheck,
  Video,
  Database,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import { db } from "@/db";
import { scenarios, examSessions, students } from "@/db/schema";
import { count, isNull } from "drizzle-orm";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

const CHAPTERS = [
  { no: "1", name: "Đường phố / đô thị", range: "TH 1–29", n: 29 },
  { no: "2", name: "Đường nông thôn", range: "TH 30–43", n: 14 },
  { no: "3", name: "Đường cao tốc", range: "TH 44–63", n: 20 },
  { no: "4", name: "Đường núi", range: "TH 64–73", n: 10 },
  { no: "5", name: "Đường quốc lộ", range: "TH 74–90", n: 17 },
  { no: "6", name: "Tai nạn thực tế", range: "TH 91–120", n: 30 },
];

export default async function Home() {
  let stats: { scenarios: number; students: number; sessions: number } | null =
    null;
  let dbError: string | null = null;
  try {
    await ensureSeed();
    const [scRow] = await db.select({ n: count() }).from(scenarios);
    const [sesRow] = await db
      .select({ n: count() })
      .from(examSessions)
      .where(isNull(examSessions.deletedAt));
    const [stRow] = await db
      .select({ n: count() })
      .from(students)
      .where(isNull(students.deletedAt));
    stats = {
      scenarios: Number(scRow.n),
      sessions: Number(sesRow.n),
      students: Number(stRow.n),
    };
  } catch (e) {
    console.error("[home] Không đọc được thống kê từ cơ sở dữ liệu:", e);
    dbError = e instanceof Error ? e.message : String(e);
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* Nền nhựa đường + họa tiết mờ */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, #fff 0 2px, transparent 2px 22px)",
        }}
      />
      <div className="pointer-events-none absolute -top-40 right-0 h-[420px] w-[560px] rounded-full bg-blue-700/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-0 h-[300px] w-[420px] rounded-full bg-amber-500/10 blur-3xl" />

      {/* Thanh đầu trang */}
      <header className="relative z-10 border-b border-white/10">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/20">
              <Car className="h-6 w-6" strokeWidth={2.4} />
            </div>
            <div>
              <div className="font-display text-lg font-extrabold leading-tight">
                Sát hạch mô phỏng
              </div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                Trung tâm GPLX · 120 tình huống
              </div>
            </div>
          </div>
          <nav className="flex items-center gap-2 text-sm">
            <Link
              href="/admin/sync"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/15 hover:bg-white/10 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Đồng bộ
            </Link>
            <Link
              href="/admin/login"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/15 hover:bg-white/10 transition"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Máy chủ
            </Link>
          </nav>
        </div>
      </header>

      {/* HERO — lệch trái, bên phải là cụm đèn + LED */}
      <main className="relative z-10 mx-auto max-w-6xl px-6 pt-14 pb-10">
        {dbError && (
          <div className="mb-8 flex items-start gap-3 rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
            <div>
              <div className="font-bold">
                Không kết nối được cơ sở dữ liệu PostgreSQL.
              </div>
              <div className="mt-1 text-red-300/90">
                Vui lòng kiểm tra biến <code className="bg-black/30 px-1 rounded">DATABASE_URL</code> trong
                file <code className="bg-black/30 px-1 rounded">.env</code> và đảm bảo PostgreSQL đang chạy.
                Chi tiết: <span className="font-mono text-xs">{dbError}</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr] items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <Gauge className="h-3.5 w-3.5" />
              Chuẩn Cục Đường bộ Việt Nam · Hạng B & B1
            </div>
            <h1 className="font-display mt-5 text-5xl md:text-6xl font-extrabold leading-[1.02]">
              Mô phỏng{" "}
              <span className="relative inline-block text-amber-400">
                120 tình huống
                <span className="absolute -bottom-1 left-0 h-1.5 w-full bg-amber-400/30" />
              </span>{" "}
              giao thông
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white">
              Hệ thống thi thử bằng <b className="text-white">video thực tế</b>,
              trả lời trắc nghiệm 4 ý cho mỗi tình huống, tự động chấm điểm,
              in phiếu điểm và biên bản đề thi — vận hành bởi máy chủ
              quản trị trung tâm.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/exam/register"
                className="group flex items-center gap-2 rounded-lg bg-amber-400 px-6 py-3 font-display font-bold text-slate-950 shadow-lg shadow-amber-400/25 transition hover:bg-amber-300 hover:-translate-y-0.5"
              >
                <GraduationCap className="h-5 w-5" />
                Học viên nhập SBD vào thi
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </Link>
              <Link
                href="/admin/login"
                className="flex items-center gap-2 rounded-lg border border-white/20 px-6 py-3 font-semibold text-white transition hover:bg-white/10 hover:-translate-y-0.5"
              >
                <ShieldCheck className="h-5 w-5" />
                Quản trị máy chủ
              </Link>
            </div>
          </div>

          {/* Cụm đèn tín hiệu + bảng LED */}
          <div className="relative">
            <div className="rounded-xl border border-white/10 bg-slate-900/80 p-6 shadow-2xl backdrop-blur">
              <div className="flex items-center gap-5">
                {/* Đèn tín hiệu */}
                <div className="flex flex-col gap-2 rounded-lg bg-slate-950 p-3 border border-white/10">
                  <span className="tl-red h-6 w-6 rounded-full bg-red-500" />
                  <span className="tl-yellow h-6 w-6 rounded-full bg-yellow-400" />
                  <span className="tl-green h-6 w-6 rounded-full bg-green-500" />
                </div>
                {/* LED thống kê */}
                <div className="flex-1 space-y-3 font-mono">
                  <LedRow
                    label="Ngân hàng tình huống"
                    value={stats ? `${stats.scenarios}/120` : "——"}
                  />
                  <LedRow
                    label="Học viên đã đăng ký"
                    value={stats ? String(stats.students) : "——"}
                  />
                  <LedRow
                    label="Lượt thi mô phỏng"
                    value={stats ? String(stats.sessions) : "——"}
                  />
                </div>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400">
                <div className="rounded border border-white/10 bg-white/5 py-2">
                  <Video className="mx-auto mb-1 h-4 w-4 text-amber-400" />
                  Video thực tế
                </div>
                <div className="rounded border border-white/10 bg-white/5 py-2">
                  <Printer className="mx-auto mb-1 h-4 w-4 text-amber-400" />
                  In phiếu điểm
                </div>
                <div className="rounded border border-white/10 bg-white/5 py-2">
                  <Database className="mx-auto mb-1 h-4 w-4 text-amber-400" />
                  Đồng bộ 2 chiều
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Vạch kẻ đường động ngăn cách */}
        <div className="road-line mt-14 h-2 rounded-full opacity-80" />

        {/* CHƯƠNG — dạng biển báo số hiệu tuyến */}
        <section className="mt-12">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-2xl font-extrabold">
              Cấu trúc ngân hàng <span className="text-amber-400">120 câu</span>
            </h2>
            <div className="hidden sm:block text-xs text-slate-400">
              6 chương · bốc ngẫu nhiên 10 tình huống mỗi đề
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHAPTERS.map((c, i) => (
              <div
                key={c.no}
                className="group relative overflow-hidden rounded-lg border border-white/10 bg-slate-900/70 p-5 transition hover:-translate-y-1 hover:border-amber-400/50 hover:shadow-xl hover:shadow-black/40"
                style={{ transitionDelay: `${i * 15}ms` }}
              >
                <div className="flex items-start justify-between">
                  <div className="grid h-11 w-11 place-items-center rounded-md bg-blue-700 font-display text-xl font-extrabold text-white shadow-md">
                    {c.no}
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl font-extrabold text-amber-400">
                      {c.n}
                    </div>
                    <div className="text-[10px] uppercase tracking-widest text-slate-500">
                      tình huống
                    </div>
                  </div>
                </div>
                <div className="mt-3 font-semibold text-white">
                  {c.name}
                </div>
                <div className="mt-0.5 font-mono text-xs text-slate-400">
                  {c.range}
                </div>
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-amber-400 transition-transform duration-300 group-hover:scale-x-100" />
              </div>
            ))}
          </div>
        </section>

        {/* QUY TẮC CHẤM ĐIỂM — dạng biển quy định */}
        <section className="mt-14 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <div className="rounded-lg border-4 border-blue-700 bg-blue-950/40 p-6">
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-4 border-red-500 bg-white">
                <Gauge className="h-7 w-7 text-red-600" strokeWidth={2.4} />
              </div>
              <h3 className="font-display text-xl font-extrabold">
                Quy tắc chấm điểm
              </h3>
            </div>
            <div className="mt-4 space-y-2 text-sm text-white">
              <ScoreRow text="Nhận biết tên tình huống" />
              <ScoreRow text="Dấu hiệu nhận biết gián tiếp" />
              <ScoreRow text="Dấu hiệu nhận biết trực tiếp" />
              <ScoreRow text="Phương án xử lý" />
            </div>
            <div className="mt-4 rounded bg-slate-950/60 px-3 py-2 text-xs text-white">
              Mỗi tình huống có <b className="text-amber-400">4 câu trắc nghiệm</b>{" "}
              (4 ý), mỗi câu đúng được <b>0,25đ</b> → tối đa{" "}
              <b className="text-amber-400">1đ/tình huống</b>. Đề gồm 10 tình
              huống — Tổng <b>10đ</b> — đạt <b>≥ 6đ</b>.
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-slate-900/70 p-6">
            <h3 className="font-display text-xl font-extrabold">
              Quy trình sát hạch trên phần mềm
            </h3>
            <ol className="mt-4 space-y-4">
              {[
                [
                  "Admin tạo khóa & danh sách học viên",
                  "Nhập tay, nạp file XML hàng loạt hoặc quét QR căn cước công dân — hệ thống tự cấp số báo danh.",
                ],
                [
                  "Học viên nhập SBD để vào phòng thi",
                  "Chỉ học viên có tên trong khóa đang mở mới được thi (mỗi học viên chỉ thi 1 lần, muốn thi lại phải được admin duyệt); đề gồm 10 tình huống bốc ngẫu nhiên.",
                ],
                [
                  "Xem video & trả lời trắc nghiệm",
                  "Xem video mô phỏng tình huống, sau đó trả lời 4 câu hỏi trắc nghiệm (0,25đ/câu) về tình huống vừa xem.",
                ],
                [
                  "Chấm điểm & in kết quả",
                  "Phiếu điểm học viên và biên bản đề thi được in trực tiếp; kết quả đồng bộ 2 chiều giữa các máy chủ.",
                ],
              ].map(([t, d], i) => (
                <li key={i} className="flex gap-4">
                  <div className="font-display grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-400 text-base font-extrabold text-slate-950">
                    {i + 1}
                  </div>
                  <div>
                    <div className="font-semibold text-white">{t}</div>
                    <div className="text-sm text-slate-400">{d}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Đường dưới cùng có xe chạy */}
        <div className="relative mt-16 h-16">
          <div className="absolute inset-x-0 top-1/2 h-10 -translate-y-1/2 rounded bg-slate-800">
            <div className="road-line absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 opacity-70" />
          </div>
          <div className="drive-by absolute top-1/2 -translate-y-[130%] text-4xl drop-shadow-lg">
            🚗
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-6">
        <div className="mx-auto max-w-6xl px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} Trung tâm sát hạch lái xe — Phần mềm mô
            phỏng 120 tình huống.
          </div>
          <div className="flex gap-4">
            <Link href="/exam/register" className="hover:text-amber-400 transition">
              Vào thi
            </Link>
            <Link href="/admin/sync" className="hover:text-amber-400 transition">
              Đồng bộ
            </Link>
            <Link href="/admin/login" className="hover:text-amber-400 transition">
              Máy chủ
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LedRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-1.5">
      <span className="text-[11px] uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className="led-blink text-lg font-bold text-green-400 drop-shadow-[0_0_6px_rgba(74,222,128,0.6)]">
        {value}
      </span>
    </div>
  );
}

function ScoreRow({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-7 w-14 shrink-0 place-items-center rounded bg-blue-600 font-display text-xs font-extrabold text-white">
        0,25đ
      </span>
      <span>{text}</span>
    </div>
  );
}
