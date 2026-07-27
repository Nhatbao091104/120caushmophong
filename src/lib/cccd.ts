// Parser dữ liệu QR code trên CCCD gắn chip của Việt Nam
// Format chuẩn (Bộ Công An - C06): các trường ngăn cách bởi ký tự '|'
// Trường tự: <CCCD>|<CMND cũ>|<Họ tên>|<Ngày sinh ddMMyyyy>|<Giới tính>|<Địa chỉ>|<Ngày cấp ddMMyyyy>
// Ví dụ:
//   001199001234|123456789|NGUYỄN VĂN A|15051990|Nam|Số 1, Trần Duy Hưng, Hà Nội|01012023

export type CccdParseResult = {
  ok: boolean;
  error?: string;
  data?: {
    idNumber: string; // Số CCCD 12 số
    oldCmnd?: string;
    fullName: string;
    dob: string; // yyyy-mm-dd
    gender: string; // Nam | Nữ
    address?: string;
    issueDate?: string; // yyyy-mm-dd
  };
};

function ddmmyyyyToIso(s: string | undefined): string | undefined {
  if (!s) return undefined;
  const t = s.trim();
  // Chấp nhận cả 8 chữ số ddMMyyyy hoặc dd/MM/yyyy
  const digits = t.replace(/\D/g, "");
  if (digits.length !== 8) return undefined;
  const dd = digits.slice(0, 2);
  const mm = digits.slice(2, 4);
  const yyyy = digits.slice(4, 8);
  const d = Number(dd),
    m = Number(mm),
    y = Number(yyyy);
  if (
    !Number.isFinite(d) ||
    !Number.isFinite(m) ||
    !Number.isFinite(y) ||
    d < 1 ||
    d > 31 ||
    m < 1 ||
    m > 12 ||
    y < 1900 ||
    y > 2100
  ) {
    return undefined;
  }
  return `${yyyy}-${mm}-${dd}`;
}

export function parseCccdQr(raw: string): CccdParseResult {
  if (!raw || typeof raw !== "string") {
    return { ok: false, error: "Chuỗi QR trống" };
  }
  const text = raw.trim();
  const parts = text.split("|");
  if (parts.length < 4) {
    return {
      ok: false,
      error:
        "Định dạng QR không đúng chuẩn CCCD Việt Nam (thiếu ít nhất 4 trường ngăn cách bởi |).",
    };
  }
  const [idNumber, oldCmnd, fullName, dobRaw, gender, address, issueRaw] = [
    parts[0]?.trim() ?? "",
    parts[1]?.trim() ?? "",
    parts[2]?.trim() ?? "",
    parts[3]?.trim() ?? "",
    parts[4]?.trim() ?? "",
    parts[5]?.trim() ?? "",
    parts[6]?.trim() ?? "",
  ];
  if (!/^\d{9,12}$/.test(idNumber)) {
    return {
      ok: false,
      error: `Số CCCD/CMND không hợp lệ: "${idNumber}" (phải là 9-12 chữ số).`,
    };
  }
  if (!fullName) {
    return { ok: false, error: "Thiếu họ và tên trên QR." };
  }
  const dob = ddmmyyyyToIso(dobRaw);
  if (!dob) {
    return {
      ok: false,
      error: `Ngày sinh không hợp lệ: "${dobRaw}" (mong đợi ddMMyyyy).`,
    };
  }
  const normalizedGender = gender
    ? gender.toLowerCase().startsWith("n") && gender.toLowerCase().includes("ữ")
      ? "Nữ"
      : gender.toLowerCase().startsWith("n")
        ? "Nam"
        : gender
    : "";
  return {
    ok: true,
    data: {
      idNumber,
      oldCmnd: oldCmnd || undefined,
      fullName: fullName.replace(/\s+/g, " ").trim(),
      dob,
      gender: normalizedGender || "Nam",
      address: address || undefined,
      issueDate: ddmmyyyyToIso(issueRaw),
    },
  };
}
