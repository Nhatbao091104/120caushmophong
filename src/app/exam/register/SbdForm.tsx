"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type CourseOpt = { code: string; name: string; licenseClass: string };

export default function SbdForm({ courses }: { courses: CourseOpt[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [courseCode, setCourseCode] = useState(courses[0]?.code ?? "");
  const [sbd, setSbd] = useState("");
  const [idNumber, setIdNumber] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!courseCode || !sbd) {
      setError("Vui lòng chọn khóa học và nhập số báo danh.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/exam/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseCode, sbd, idNumber }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không thể vào thi");
      router.push(`/exam/${data.sessionId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="text-sm font-medium">Khóa học *</label>
        {courses.length > 0 ? (
          <select
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
          >
            {courses.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name} (Hạng {c.licenseClass})
              </option>
            ))}
          </select>
        ) : (
          <input
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            placeholder="VD: K01"
          />
        )}
      </div>
      <div>
        <label className="text-sm font-medium">Số báo danh (SBD) *</label>
        <input
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono uppercase tracking-wider"
          value={sbd}
          onChange={(e) => setSbd(e.target.value.toUpperCase())}
          placeholder="VD: K01-001"
          required
        />
      </div>
      <div>
        <label className="text-sm font-medium">
          Số CCCD (để xác thực, không bắt buộc)
        </label>
        <input
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
          value={idNumber}
          onChange={(e) => setIdNumber(e.target.value)}
          placeholder="12 chữ số trên CCCD"
        />
      </div>
      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error}
        </div>
      )}
      <button
        disabled={loading}
        className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold py-3 rounded-lg"
      >
        {loading ? "Đang tạo đề thi..." : "🎓 Bắt đầu thi mô phỏng"}
      </button>
      <p className="text-xs text-slate-500 text-center">
        Đề thi 10 tình huống ngẫu nhiên từ ngân hàng 120 câu. Chỉ áp dụng cho
        hạng <b>B</b> (số sàn) và <b>B1</b> (số tự động).
      </p>
    </form>
  );
}
