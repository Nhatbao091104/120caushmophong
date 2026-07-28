import { describe, expect, it } from "vitest";
import { PART_KEYS, PART_LABELS, PART_SHORT_LABELS } from "../parts";
import { PARTS_PER_SCENARIO } from "../scoring";

describe("cấu trúc 4 ý chấm điểm", () => {
  it("có đúng 4 ý theo thứ tự phiếu chấm", () => {
    expect(PART_KEYS).toEqual(["name", "indirect", "direct", "solution"]);
    expect(PART_KEYS).toHaveLength(PARTS_PER_SCENARIO);
  });

  it("mọi ý đều có nhãn dài và nhãn ngắn", () => {
    for (const key of PART_KEYS) {
      expect(PART_LABELS[key]?.trim()).toBeTruthy();
      expect(PART_SHORT_LABELS[key]?.trim()).toBeTruthy();
    }
    expect(Object.keys(PART_LABELS).sort()).toEqual([...PART_KEYS].sort());
    expect(Object.keys(PART_SHORT_LABELS).sort()).toEqual([...PART_KEYS].sort());
  });
});
