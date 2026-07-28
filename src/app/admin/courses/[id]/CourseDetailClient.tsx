"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import CccdScanner from "./CccdScanner";
import { requestJson } from "@/lib/http";

type Student = {
  id: number;
  sbd: string;
  fullName: string;
  dob: string;
  gender: string | null;
  idNumber: string;
  licenseClass: string;
  phone: string | null;
  address: string | null;
  source: string;
  createdAt: string;
  examCount: number;
  retakeApproved: boolean;
};

type Course = {
  id: number;
  code: string;
  name: string;
  licenseClass: string;
  examDate: string | null;
  isLocked: boolean;
};

type Tab = "list" | "manual" | "xml" | "cccd";

export default function CourseDetailClient({
  course,
  initialStudents,
}: {
  course: Course;
  initialStudents: Student[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("list");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual form
  const [manual, setManual] = useState({
    fullName: "",
    dob: "",
    idNumber: "",
    gender: "Nam",
    licenseClass: course.licenseClass,
    phone: "",
    address: "",
  });

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const data = await requestJson<{ student: Student }>(
        `/api/admin/courses/${course.id}/students`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "manual", ...manual }),
        },
      );
      setNotice(`Đã thêm học viên ${data.student.fullName} — SBD ${data.student.sbd}`);
      setManual({
        fullName: "",
        dob: "",
        idNumber: "",
        gender: "Nam",
        licenseClass: course.licenseClass,
        phone: "",
        address: "",
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    } finally {
      setBusy(false);
    }
  }

  // XML upload
  const [xmlText, setXmlText] = useState("");
  const [uploadResult, setUploadResult] = useState<{
    insertedCount: number;
    skipped: string[];
    warnings: string[];
  } | null>(null);

  async function pickXmlFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setXmlText(await f.text());
  }

  async function uploadXml() {
    if (!xmlText.trim()) {
      setError("Vui lòng chọn file XML hoặc dán nội dung.");
      return;
    }
    setError(null);
    setNotice(null);
    setUploadResult(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/courses/${course.id}/students`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "xml", xml: xmlText }),
      });
      const text = await res.text();
      let data: {
        error?: string;
        detail?: string[];
        insertedCount?: number;
        skipped?: string[];
        failed?: string[];
        warnings?: string[];
      } | null = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
      if (!res.ok || data === null) {
        setError(
          `${data?.error ?? `Máy chủ báo lỗi HTTP ${res.status}.`}${
            data?.detail ? "\n" + data.detail.join("\n") : ""
          }`,
        );
        return;
      }
      // Những dòng không thêm được phải hiện ra, không chỉ đếm số dòng thành công.
      const failed = data.failed ?? [];
      if (failed.length > 0) {
        setError(`Một số học viên không thêm được:\n${failed.join("\n")}`);
      }
      setUploadResult({
        insertedCount: data.insertedCount ?? 0,
        skipped: data.skipped ?? [],
        warnings: data.warnings ?? [],
      });
      setXmlText("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    } finally {
      setBusy(false);
    }
  }

  // CCCD scan
  const [cccdRaw, setCccdRaw] = useState("");
  const [cccdLicense, setCccdLicense] = useState(course.licenseClass);
  async function addCccd(rawOverride?: string) {
    const raw = rawOverride ?? cccdRaw;
    if (!raw.trim()) {
      setError("Chưa có dữ liệu QR CCCD.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const data = await requestJson<{ student: Student }>(
        `/api/admin/courses/${course.id}/students`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "cccd",
            qr: raw,
            licenseClass: cccdLicense,
          }),
        },
      );
      setNotice(
        `Đã tạo học viên ${data.student.fullName} (CCCD ${data.student.idNumber}) — SBD ${data.student.sbd}`,
      );
      setCccdRaw("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    } finally {
      setBusy(false);
    }
  }

  async function removeStudent(s: Student) {
    if (!confirm(`Xóa học viên ${s.fullName} (SBD ${s.sbd})? Toàn bộ phiên thi của học viên này cũng sẽ bị xóa.`)) return;
    setError(null);
    try {
      await requestJson(`/api/admin/courses/${course.id}/students/${s.id}`, {
        method: "DELETE",
      });
    } catch (err) {
      setError(
        `Không xóa được học viên ${s.fullName}: ${err instanceof Error ? err.message : "lỗi"}`,
      );
      return;
    }
    router.refresh();
  }

  async function toggleRetake(s: Student, approve: boolean) {
    setError(null);
    try {
      await requestJson(`/api/admin/courses/${course.id}/students/${s.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ retakeApproved: approve }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi");
    }
  }

  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<students>
  <student>
    <fullName>Nguyễn Văn A</fullName>
    <dob>1990-05-15</dob>
    <idNumber>001199001234</idNumber>
    <licenseClass>B</licenseClass>
    <gender>Nam</gender>
    <phone>0912345678</phone>
    <address>Số 1, Trần Duy Hưng, Cầu Giấy, Hà Nội</address>
  </student>
  <student>
    <fullName>Trần Thị B</fullName>
    <dob>15/08/1992</dob>
    <idNumber>001299005678</idNumber>
    <licenseClass>B1</licenseClass>
    <gender>Nữ</gender>
  </student>
</students>`;

  const tabs: { id: Tab; label: string; disabled?: boolean }[] = [
    { id: "list", label: `Danh sách (${initialStudents.length})` },
    { id: "manual", label: "＋ Thêm thủ công", disabled: course.isLocked },
    { id: "xml", label: "📄 Tải XML", disabled: course.isLocked },
    { id: "cccd", label: "📱 Quét CCCD", disabled: course.isLocked },
  ];

  return (
    <div className="space-y-4">
      {/* Thông tin khóa */}
      <div className="rounded-xl bg-white shadow p-5 flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-800">Khóa học</div>
          <div className="text-xl font-bold">
            {course.code} — {course.name}
          </div>
          <div className="text-sm text-slate-800">
            Hạng: <b>{course.licenseClass}</b> · Ngày thi:{" "}
            <b>{course.examDate ?? "—"}</b> · Trạng thái:{" "}
            <b>{course.isLocked ? "🔒 Đã khóa danh sách" : "🔓 Đang mở"}</b>
          </div>
        </div>
        {course.isLocked && (
          <div className="text-sm text-amber-700 bg-amber-50 border border-amber-300 rounded px-3 py-2 max-w-md">
            Khóa đã bị khóa. Không thể thêm/xóa học viên. Vào{" "}
            <Link href="/admin/courses" className="underline">
              trang khóa
            </Link>{" "}
            để mở khóa.
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-300">
        {tabs.map((t) => (
          <button
            key={t.id}
            disabled={t.disabled}
            onClick={() => {
              setTab(t.id);
              setError(null);
              setNotice(null);
              setUploadResult(null);
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg ${
              tab === t.id
                ? "bg-white border border-b-white border-slate-300 -mb-px"
                : "bg-slate-200 hover:bg-slate-300"
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="text-sm bg-green-50 border border-green-300 text-green-800 rounded px-4 py-2 whitespace-pre-wrap">
          ✓ {notice}
        </div>
      )}
      {error && (
        <div className="text-sm bg-red-50 border border-red-300 text-red-800 rounded px-4 py-2 whitespace-pre-wrap">
          ✕ {error}
        </div>
      )}

      {/* Tab: Danh sách */}
      {tab === "list" && (
        <div className="rounded-xl bg-white shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-100">
              <tr>
                <th className="text-left px-3 py-2">SBD</th>
                <th className="text-left px-3 py-2">Họ tên</th>
                <th className="text-left px-3 py-2">Ngày sinh</th>
                <th className="text-left px-3 py-2">CCCD</th>
                <th className="text-left px-3 py-2">Hạng</th>
                <th className="text-left px-3 py-2">Nguồn</th>
                <th className="text-left px-3 py-2">Lượt thi</th>
                <th className="text-right px-3 py-2">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {initialStudents.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center text-slate-800 py-8">
                    Chưa có học viên nào. Sử dụng các tab bên trên để thêm.
                  </td>
                </tr>
              )}
              {initialStudents.map((s) => (
                <tr key={s.id} className="border-t hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-bold">{s.sbd}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{s.fullName}</div>
                    {s.gender && (
                      <span className="text-xs text-slate-800">
                        {s.gender}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">{s.dob}</td>
                  <td className="px-3 py-2 font-mono">{s.idNumber}</td>
                  <td className="px-3 py-2">{s.licenseClass}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        s.source === "cccd"
                          ? "bg-blue-100 text-blue-800"
                          : s.source === "xml"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {s.source === "cccd"
                        ? "Quét CCCD"
                        : s.source === "xml"
                          ? "Nhập XML"
                          : "Thủ công"}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {s.examCount === 0 ? (
                      <span className="text-xs text-slate-500">Chưa thi</span>
                    ) : s.retakeApproved ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-800">
                          ✓ Đã duyệt thi lại
                        </span>
                        <button
                          onClick={() => toggleRetake(s, false)}
                          className="text-xs px-2 py-0.5 border border-slate-300 rounded hover:bg-slate-50"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-600">
                          Đã thi ({s.examCount})
                        </span>
                        <button
                          onClick={() => toggleRetake(s, true)}
                          className="text-xs px-2 py-0.5 border border-blue-300 text-blue-700 rounded hover:bg-blue-50"
                        >
                          🔓 Duyệt thi lại
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      onClick={() => removeStudent(s)}
                      disabled={course.isLocked}
                      className="text-xs px-2 py-1 border border-red-300 text-red-700 rounded hover:bg-red-50 disabled:opacity-40"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Thêm thủ công */}
      {tab === "manual" && !course.isLocked && (
        <form
          onSubmit={addManual}
          className="rounded-xl bg-white shadow p-6 grid md:grid-cols-3 gap-4"
        >
          <div className="md:col-span-2">
            <label className="text-xs font-medium">Họ và tên *</label>
            <input
              required
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={manual.fullName}
              onChange={(e) =>
                setManual((f) => ({ ...f, fullName: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="text-xs font-medium">Giới tính</label>
            <select
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={manual.gender}
              onChange={(e) =>
                setManual((f) => ({ ...f, gender: e.target.value }))
              }
            >
              <option>Nam</option>
              <option>Nữ</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium">Ngày sinh *</label>
            <input
              type="date"
              required
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={manual.dob}
              onChange={(e) =>
                setManual((f) => ({ ...f, dob: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="text-xs font-medium">CCCD *</label>
            <input
              required
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={manual.idNumber}
              onChange={(e) =>
                setManual((f) => ({ ...f, idNumber: e.target.value }))
              }
              placeholder="12 chữ số"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Hạng *</label>
            <select
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={manual.licenseClass}
              onChange={(e) =>
                setManual((f) => ({ ...f, licenseClass: e.target.value }))
              }
            >
              <option value="B">B - Số sàn</option>
              <option value="B1">B1 - Số tự động</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium">Số điện thoại</label>
            <input
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={manual.phone}
              onChange={(e) =>
                setManual((f) => ({ ...f, phone: e.target.value }))
              }
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-medium">Địa chỉ</label>
            <input
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              value={manual.address}
              onChange={(e) =>
                setManual((f) => ({ ...f, address: e.target.value }))
              }
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              disabled={busy}
              className="px-5 py-2 bg-blue-700 text-white rounded font-semibold disabled:opacity-60"
            >
              {busy ? "Đang thêm..." : "＋ Thêm học viên (tự cấp SBD)"}
            </button>
          </div>
        </form>
      )}

      {/* Tab: XML */}
      {tab === "xml" && !course.isLocked && (
        <div className="rounded-xl bg-white shadow p-6 space-y-4">
          <div>
            <h3 className="font-bold">Nhập hàng loạt học viên từ file XML</h3>
            <p className="text-sm text-slate-800 mt-1">
              Hệ thống tự động cấp SBD theo thứ tự{" "}
              <b>{course.code}-001, {course.code}-002, ...</b>{" "}
              Trùng CCCD sẽ bị bỏ qua.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Chọn file .xml</label>
              <input
                type="file"
                accept=".xml,text/xml,application/xml"
                onChange={pickXmlFile}
                className="mt-1 block w-full text-sm"
              />
              <p className="text-xs text-slate-800 mt-1">
                hoặc dán trực tiếp nội dung XML vào ô bên phải →
              </p>
              <details className="mt-3 text-xs">
                <summary className="cursor-pointer text-blue-700 underline">
                  Xem cấu trúc XML mẫu
                </summary>
                <pre className="mt-2 bg-slate-100 p-3 rounded overflow-auto text-[11px] leading-tight">
                  {sampleXml}
                </pre>
                <a
                  href={
                    "data:application/xml;charset=utf-8," +
                    encodeURIComponent(sampleXml)
                  }
                  download="hoc-vien-mau.xml"
                  className="inline-block mt-2 text-blue-700 underline"
                >
                  ⬇ Tải file mẫu
                </a>
              </details>
            </div>
            <div>
              <label className="text-sm font-medium">Nội dung XML</label>
              <textarea
                className="mt-1 w-full h-56 rounded border border-slate-300 px-3 py-2 font-mono text-xs"
                value={xmlText}
                onChange={(e) => setXmlText(e.target.value)}
                placeholder="Dán nội dung XML tại đây"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              disabled={busy}
              onClick={uploadXml}
              className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded font-semibold disabled:opacity-60"
            >
              {busy ? "Đang xử lý..." : "📤 Import & cấp SBD"}
            </button>
          </div>

          {uploadResult && (
            <div className="rounded border border-green-300 bg-green-50 p-4 text-sm space-y-1">
              <div className="font-bold text-green-800">
                ✓ Đã nhập {uploadResult.insertedCount} học viên mới
              </div>
              {uploadResult.skipped.length > 0 && (
                <div>
                  <div className="text-amber-800 font-semibold">
                    Bỏ qua ({uploadResult.skipped.length}):
                  </div>
                  <ul className="list-disc pl-5 text-xs text-slate-700">
                    {uploadResult.skipped.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {uploadResult.warnings.length > 0 && (
                <div>
                  <div className="text-amber-800 font-semibold">
                    Cảnh báo dữ liệu:
                  </div>
                  <ul className="list-disc pl-5 text-xs text-slate-700">
                    {uploadResult.warnings.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab: CCCD */}
      {tab === "cccd" && !course.isLocked && (
        <div className="rounded-xl bg-white shadow p-6 space-y-4">
          <div>
            <h3 className="font-bold">
              Thêm học viên bằng cách quét QR trên CCCD gắn chip
            </h3>
            <p className="text-sm text-slate-800 mt-1">
              Hệ thống đọc chuỗi QR chuẩn của Bộ Công An (C06):{" "}
              <code className="bg-slate-100 px-1">
                CCCD|CMNDcũ|Họ tên|ddMMyyyy|Giới tính|Địa chỉ|Ngày cấp
              </code>
              . Tự động điền thông tin và cấp SBD.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">
                Hạng thi cho học viên này
              </label>
              <select
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                value={cccdLicense}
                onChange={(e) => setCccdLicense(e.target.value)}
              >
                <option value="B">B - Số sàn</option>
                <option value="B1">B1 - Số tự động</option>
              </select>

              <label className="text-sm font-medium mt-4 block">
                Dữ liệu QR (dán tay hoặc dùng máy quét USB HID)
              </label>
              <textarea
                className="mt-1 w-full h-28 rounded border border-slate-300 px-3 py-2 font-mono text-xs"
                value={cccdRaw}
                onChange={(e) => setCccdRaw(e.target.value)}
                placeholder="001199001234|123456789|NGUYỄN VĂN A|15051990|Nam|Hà Nội|01012023"
              />
              <button
                disabled={busy}
                onClick={() => addCccd()}
                className="mt-3 px-5 py-2 bg-blue-700 text-white rounded font-semibold disabled:opacity-60"
              >
                {busy ? "Đang xử lý..." : "＋ Tạo học viên từ QR"}
              </button>
            </div>

            <div>
              <div className="text-sm font-medium mb-2">
                Hoặc quét bằng camera thiết bị
              </div>
              <CccdScanner
                onResult={(text: string) => {
                  setCccdRaw(text);
                  void addCccd(text);
                }}
              />
              <p className="text-[11px] text-slate-800 mt-2">
                * Trình duyệt yêu cầu quyền truy cập camera. Nếu không có
                camera, hãy dùng máy quét mã vạch USB (chế độ HID) và bấm vào ô
                bên trái, quét — chuỗi sẽ được nhập tự động.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
