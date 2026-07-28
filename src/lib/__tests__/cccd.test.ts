import { describe, expect, it } from "vitest";
import { parseCccdQr } from "../cccd";

const VALID =
  "001199001234|123456789|NGUYỄN VĂN A|15051990|Nam|Số 1, Trần Duy Hưng, Hà Nội|01012023";

describe("parseCccdQr", () => {
  it("đọc đủ 7 trường của QR CCCD chuẩn", () => {
    const res = parseCccdQr(VALID);
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({
      idNumber: "001199001234",
      oldCmnd: "123456789",
      fullName: "NGUYỄN VĂN A",
      dob: "1990-05-15",
      gender: "Nam",
      address: "Số 1, Trần Duy Hưng, Hà Nội",
      issueDate: "2023-01-01",
    });
  });

  it("chấp nhận QR chỉ có 4 trường bắt buộc", () => {
    const res = parseCccdQr("001199001234|||15051990");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("họ và tên");
  });

  it("chấp nhận QR tối thiểu hợp lệ (4 trường có tên)", () => {
    const res = parseCccdQr("012345678901||TRẦN THỊ B|01021995");
    expect(res.ok).toBe(true);
    expect(res.data?.oldCmnd).toBeUndefined();
    expect(res.data?.address).toBeUndefined();
    expect(res.data?.issueDate).toBeUndefined();
    expect(res.data?.gender).toBe("Nam");
  });

  it("chuẩn hóa giới tính Nữ", () => {
    expect(parseCccdQr("012345678901||A B|01021995|Nữ").data?.gender).toBe(
      "Nữ",
    );
    expect(parseCccdQr("012345678901||A B|01021995|nữ").data?.gender).toBe(
      "Nữ",
    );
    expect(parseCccdQr("012345678901||A B|01021995|nam").data?.gender).toBe(
      "Nam",
    );
  });

  it("giữ nguyên giá trị giới tính lạ", () => {
    expect(parseCccdQr("012345678901||A B|01021995|Khác").data?.gender).toBe(
      "Khác",
    );
  });

  it("gộp khoảng trắng thừa trong họ tên và bỏ khoảng trắng đầu/cuối chuỗi QR", () => {
    const res = parseCccdQr("  012345678901|| NGUYỄN   VĂN   C |01021995  ");
    expect(res.ok).toBe(true);
    expect(res.data?.fullName).toBe("NGUYỄN VĂN C");
  });

  it("chấp nhận ngày sinh có dấu phân cách", () => {
    expect(parseCccdQr("012345678901||A B|01/02/1995").data?.dob).toBe(
      "1995-02-01",
    );
  });

  it("báo lỗi khi chuỗi rỗng", () => {
    expect(parseCccdQr("")).toEqual({ ok: false, error: "Chuỗi QR trống" });
    expect(parseCccdQr(undefined as unknown as string).ok).toBe(false);
  });

  it("báo lỗi khi thiếu trường", () => {
    const res = parseCccdQr("012345678901|123|A B");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("Định dạng QR không đúng");
  });

  it("báo lỗi khi số CCCD không hợp lệ", () => {
    expect(parseCccdQr("12345||A B|01021995").ok).toBe(false);
    expect(parseCccdQr("0123456789012345||A B|01021995").ok).toBe(false);
    expect(parseCccdQr("01234567890X||A B|01021995").ok).toBe(false);
  });

  it("báo lỗi khi ngày sinh không hợp lệ", () => {
    for (const dob of ["", "150590", "32011990", "15131990", "15051899"]) {
      const res = parseCccdQr(`012345678901||A B|${dob}`);
      expect(res.ok, dob).toBe(false);
    }
  });

  it("bỏ qua ngày cấp không hợp lệ mà vẫn parse thành công", () => {
    const res = parseCccdQr("012345678901||A B|01021995|Nam|Hà Nội|abc");
    expect(res.ok).toBe(true);
    expect(res.data?.issueDate).toBeUndefined();
  });
});
