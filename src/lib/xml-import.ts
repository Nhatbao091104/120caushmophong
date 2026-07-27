import { XMLParser } from "fast-xml-parser";

// Định dạng XML mong đợi:
// <students>
//   <student>
//     <fullName>Nguyễn Văn A</fullName>
//     <dob>1990-05-15</dob>              (yyyy-mm-dd hoặc dd/mm/yyyy)
//     <idNumber>012345678901</idNumber>  (CCCD)
//     <licenseClass>B</licenseClass>     (B hoặc B1)
//     <gender>Nam</gender>               (Nam | Nữ, không bắt buộc)
//     <phone>0912345678</phone>          (không bắt buộc)
//     <address>Hà Nội</address>          (không bắt buộc)
//     <sbd>001</sbd>                     (không bắt buộc; nếu trống hệ thống tự cấp)
//   </student>
//   ...
// </students>

export type ImportStudent = {
  sbd?: string;
  fullName: string;
  dob: string;
  gender?: string;
  idNumber: string;
  licenseClass: "B" | "B1";
  phone?: string;
  address?: string;
};

export type ImportResult = {
  ok: boolean;
  students: ImportStudent[];
  errors: string[];
};

function normalizeDob(v: string): string | null {
  if (!v) return null;
  const t = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  // Chấp nhận dd/mm/yyyy hoặc dd-mm-yyyy
  const m = t.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, "0");
    const mm = m[2].padStart(2, "0");
    return `${m[3]}-${mm}-${dd}`;
  }
  return null;
}

function normalizeLicense(v: string): "B" | "B1" | null {
  const t = String(v ?? "")
    .trim()
    .toUpperCase();
  if (t === "B" || t === "B1") return t;
  return null;
}

export function parseStudentsXml(xml: string): ImportResult {
  const errors: string[] = [];
  const list: ImportStudent[] = [];
  if (!xml || typeof xml !== "string" || xml.trim().length === 0) {
    return { ok: false, students: [], errors: ["File XML rỗng."] };
  }
  let parsed: unknown;
  try {
    const parser = new XMLParser({
      ignoreAttributes: false,
      trimValues: true,
      parseTagValue: false,
    });
    parsed = parser.parse(xml);
  } catch (e) {
    return {
      ok: false,
      students: [],
      errors: [`Không thể đọc XML: ${e instanceof Error ? e.message : "lỗi"}`],
    };
  }

  // Chấp nhận cả <students><student>...</student></students>
  // hoặc dạng list phẳng
  const root = (parsed as Record<string, unknown>) ?? {};
  const container = (root.students ?? root) as Record<string, unknown>;
  let items = container?.student as unknown;
  if (!items) items = (root as Record<string, unknown>).student;
  if (!items) {
    return {
      ok: false,
      students: [],
      errors: [
        "Không tìm thấy phần tử <student> nào trong XML. Cần cấu trúc <students><student>...</student></students>.",
      ],
    };
  }
  const arr = Array.isArray(items) ? items : [items];
  arr.forEach((raw, idx) => {
    const s = raw as Record<string, unknown>;
    const row = idx + 1;
    const fullName = String(s.fullName ?? s.name ?? "").trim();
    const dob = normalizeDob(String(s.dob ?? s.birthday ?? ""));
    const idNumber = String(s.idNumber ?? s.cccd ?? s.cmnd ?? "").trim();
    const lic = normalizeLicense(
      String(s.licenseClass ?? s.hang ?? s.license ?? ""),
    );
    const sbd = s.sbd ? String(s.sbd).trim() : undefined;
    const gender = s.gender ? String(s.gender).trim() : undefined;
    const phone = s.phone ? String(s.phone).trim() : undefined;
    const address = s.address ? String(s.address).trim() : undefined;

    if (!fullName) errors.push(`Học viên #${row}: thiếu <fullName>`);
    if (!dob) errors.push(`Học viên #${row}: <dob> không hợp lệ`);
    if (!idNumber || !/^\d{9,12}$/.test(idNumber))
      errors.push(
        `Học viên #${row}: <idNumber> phải là 9-12 chữ số (nhận được "${idNumber}")`,
      );
    if (!lic)
      errors.push(
        `Học viên #${row}: <licenseClass> chỉ chấp nhận B hoặc B1 (nhận được "${s.licenseClass}")`,
      );

    if (fullName && dob && idNumber && lic) {
      list.push({
        sbd,
        fullName,
        dob,
        gender,
        idNumber,
        licenseClass: lic,
        phone,
        address,
      });
    }
  });

  return { ok: errors.length === 0, students: list, errors };
}

export function generateSbd(courseCode: string, index: number): string {
  // K01-001, K01-002, ...
  const prefix = courseCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "K";
  return `${prefix}-${String(index).padStart(3, "0")}`;
}
