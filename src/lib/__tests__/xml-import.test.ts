import { describe, expect, it } from "vitest";
import { generateSbd, parseStudentsXml } from "../xml-import";

const xml = (inner: string) => `<students>${inner}</students>`;
const student = `
  <student>
    <fullName>Nguyễn Văn A</fullName>
    <dob>1990-05-15</dob>
    <idNumber>012345678901</idNumber>
    <licenseClass>B</licenseClass>
    <gender>Nam</gender>
    <phone>0912345678</phone>
    <address>Hà Nội</address>
    <sbd>001</sbd>
  </student>`;

describe("parseStudentsXml", () => {
  it("đọc được 1 học viên đầy đủ trường", () => {
    const res = parseStudentsXml(xml(student));
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.students).toEqual([
      {
        sbd: "001",
        fullName: "Nguyễn Văn A",
        dob: "1990-05-15",
        gender: "Nam",
        idNumber: "012345678901",
        licenseClass: "B",
        phone: "0912345678",
        address: "Hà Nội",
      },
    ]);
  });

  it("đọc được nhiều học viên", () => {
    const res = parseStudentsXml(xml(student + student));
    expect(res.ok).toBe(true);
    expect(res.students).toHaveLength(2);
  });

  it("chấp nhận tên trường thay thế (name/birthday/cccd/hang)", () => {
    const res = parseStudentsXml(
      xml(`<student>
        <name>Trần Thị B</name>
        <birthday>01/02/1995</birthday>
        <cccd>012345678901</cccd>
        <hang>b1</hang>
      </student>`),
    );
    expect(res.ok).toBe(true);
    expect(res.students[0]).toMatchObject({
      fullName: "Trần Thị B",
      dob: "1995-02-01",
      licenseClass: "B1",
    });
  });

  it("để trống các trường không bắt buộc", () => {
    const res = parseStudentsXml(
      xml(`<student>
        <fullName>Lê C</fullName>
        <dob>1-2-1995</dob>
        <idNumber>123456789</idNumber>
        <licenseClass>B</licenseClass>
      </student>`),
    );
    expect(res.ok).toBe(true);
    expect(res.students[0]).toEqual({
      sbd: undefined,
      fullName: "Lê C",
      dob: "1995-02-01",
      gender: undefined,
      idNumber: "123456789",
      licenseClass: "B",
      phone: undefined,
      address: undefined,
    });
  });

  it("báo lỗi khi XML rỗng", () => {
    expect(parseStudentsXml("")).toEqual({
      ok: false,
      students: [],
      errors: ["File XML rỗng."],
    });
    expect(parseStudentsXml("   ").ok).toBe(false);
    expect(parseStudentsXml(undefined as unknown as string).ok).toBe(false);
  });

  it("báo lỗi khi không có phần tử <student>", () => {
    const res = parseStudentsXml("<students></students>");
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain("<student>");
  });

  it("báo lỗi từng dòng cho học viên thiếu/sai dữ liệu", () => {
    const res = parseStudentsXml(
      xml(`<student>
        <dob>khong-hop-le</dob>
        <idNumber>12</idNumber>
        <licenseClass>C</licenseClass>
      </student>`),
    );
    expect(res.ok).toBe(false);
    expect(res.students).toEqual([]);
    expect(res.errors).toHaveLength(4);
    expect(res.errors.every((e) => e.startsWith("Học viên #1"))).toBe(true);
  });

  it("giữ lại học viên hợp lệ và báo lỗi học viên sai", () => {
    const res = parseStudentsXml(
      xml(student + `<student><fullName>Thiếu dữ liệu</fullName></student>`),
    );
    expect(res.ok).toBe(false);
    expect(res.students).toHaveLength(1);
    expect(res.errors.some((e) => e.startsWith("Học viên #2"))).toBe(true);
  });

  it("báo lỗi khi XML không parse được", () => {
    const res = parseStudentsXml("<students><student>");
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toMatch(/Không thể đọc XML|<student>/);
  });
});

describe("generateSbd", () => {
  it("sinh SBD dạng <MÃ KHÓA>-<số 3 chữ số>", () => {
    expect(generateSbd("K01", 1)).toBe("K01-001");
    expect(generateSbd("k01", 23)).toBe("K01-023");
  });

  it("loại bỏ ký tự đặc biệt trong mã khóa", () => {
    expect(generateSbd("K-01 /a", 5)).toBe("K01A-005");
  });

  it("dùng tiền tố K khi mã khóa không có ký tự hợp lệ", () => {
    expect(generateSbd("###", 7)).toBe("K-007");
    expect(generateSbd("", 7)).toBe("K-007");
  });

  it("không cắt bớt số thứ tự lớn hơn 999", () => {
    expect(generateSbd("K01", 1234)).toBe("K01-1234");
  });
});
