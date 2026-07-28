import { describe, expect, it } from "vitest";
import {
  MAX_SCORE_PER_SCENARIO,
  MAX_TOTAL_SCORE,
  PART_SCORE,
  PASS_SCORE,
  SCENARIOS_PER_EXAM,
  scoreScenario,
} from "../scoring";

const parts = [
  { correctIndex: 0 },
  { correctIndex: 1 },
  { correctIndex: 2 },
  { correctIndex: 3 },
];

describe("scoring constants", () => {
  it("khớp phiếu chấm: 4 ý x 0,25đ = 1đ/tình huống, 10 tình huống = 10đ", () => {
    expect(PART_SCORE).toBe(0.25);
    expect(MAX_SCORE_PER_SCENARIO).toBe(1);
    expect(SCENARIOS_PER_EXAM).toBe(10);
    expect(MAX_TOTAL_SCORE).toBe(10);
    expect(PASS_SCORE).toBeLessThanOrEqual(MAX_TOTAL_SCORE);
  });
});

describe("scoreScenario", () => {
  it("cho điểm tối đa khi đúng cả 4 ý", () => {
    expect(scoreScenario([0, 1, 2, 3], parts)).toBe(1);
  });

  it("cho 0 điểm khi sai cả 4 ý", () => {
    expect(scoreScenario([1, 0, 3, 2], parts)).toBe(0);
  });

  it("chấm từng ý độc lập", () => {
    expect(scoreScenario([0, 0, 2, 0], parts)).toBe(0.5);
    expect(scoreScenario([0, 1, 2, 0], parts)).toBe(0.75);
  });

  it("coi null/undefined/thiếu phần tử là bỏ trống", () => {
    expect(scoreScenario([null, undefined, 2, 3], parts)).toBe(0.5);
    expect(scoreScenario([0], parts)).toBe(0.25);
    expect(scoreScenario([], parts)).toBe(0);
  });

  it("không lỗi khi answers là undefined", () => {
    expect(
      scoreScenario(undefined as unknown as (number | null)[], parts),
    ).toBe(0);
  });

  it("không sai số dấu phẩy động khi cộng dồn 0,25", () => {
    const score = scoreScenario([0, 1, 2, null], parts);
    expect(score).toBe(0.75);
    expect(Number.isInteger(score * 100)).toBe(true);
  });

  it("bỏ qua đáp án thừa so với số ý của tình huống", () => {
    expect(scoreScenario([0, 1, 2, 3, 3], parts)).toBe(1);
  });

  it("chấm được tình huống có ít hơn 4 ý", () => {
    expect(scoreScenario([0, 1], parts.slice(0, 2))).toBe(0.5);
  });

  it("không coi đáp án dạng chuỗi là đúng", () => {
    expect(
      scoreScenario(["0" as unknown as number, 1, 2, 3], parts),
    ).toBe(0.75);
  });
});
