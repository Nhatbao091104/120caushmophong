import { describe, expect, it } from "vitest";
import { buildScenarios } from "../scenarios-data";
import { PART_KEYS, PART_LABELS } from "../parts";
import { PARTS_PER_SCENARIO, scoreScenario } from "../scoring";

const scenarios = buildScenarios();

describe("buildScenarios", () => {
  it("sinh đúng 120 tình huống đánh số 1..120", () => {
    expect(scenarios).toHaveLength(120);
    expect(scenarios.map((s) => s.number)).toEqual(
      Array.from({ length: 120 }, (_, i) => i + 1),
    );
  });

  it("mỗi tình huống có 4 ý đúng thứ tự và nhãn chuẩn", () => {
    for (const s of scenarios) {
      expect(s.parts).toHaveLength(PARTS_PER_SCENARIO);
      expect(s.parts.map((p) => p.key)).toEqual(PART_KEYS);
      for (const p of s.parts) {
        expect(p.label).toBe(PART_LABELS[p.key]);
      }
    }
  });

  it("mỗi ý có 4 lựa chọn khác nhau và correctIndex hợp lệ", () => {
    for (const s of scenarios) {
      for (const p of s.parts) {
        expect(p.options).toHaveLength(4);
        expect(new Set(p.options).size).toBe(4);
        expect(p.options.every((o) => o.trim().length > 0)).toBe(true);
        expect(p.correctIndex).toBeGreaterThanOrEqual(0);
        expect(p.correctIndex).toBeLessThan(p.options.length);
        expect(p.question.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("không đặt đáp án đúng cố định ở cùng một vị trí", () => {
    const positions = new Set(
      scenarios.flatMap((s) => s.parts.map((p) => p.correctIndex)),
    );
    expect(positions.size).toBeGreaterThan(1);
  });

  it("sinh dữ liệu ổn định giữa các lần gọi (seed tất định)", () => {
    expect(buildScenarios()).toEqual(scenarios);
  });

  it("có đủ metadata video và thời lượng dương", () => {
    for (const s of scenarios) {
      expect(s.videoUrl).toBe(`https://taplaixe.vn/videos/${s.number}.mp4`);
      expect(s.time1Ms).toBeGreaterThan(0);
      expect(s.time2Ms).toBeGreaterThan(s.time1Ms);
      expect(s.videoDurationMs).toBeGreaterThanOrEqual(s.time2Ms);
      expect(s.title.trim().length).toBeGreaterThan(0);
      expect(s.category.trim().length).toBeGreaterThan(0);
      expect(s.description).toContain(`số ${s.number}`);
      expect(s.explanation.trim().length).toBeGreaterThan(0);
    }
  });

  it("chia đúng 6 chương theo cấu trúc 29 + 14 + 20 + 10 + 17 + 30", () => {
    const counts = new Map<string, number>();
    for (const s of scenarios) {
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    expect([...counts.values()].sort((a, b) => a - b)).toEqual([
      10, 14, 17, 20, 29, 30,
    ]);
  });

  it("chấm được điểm tối đa khi chọn đúng đáp án của mọi ý", () => {
    for (const s of scenarios) {
      const answers = s.parts.map((p) => p.correctIndex);
      expect(scoreScenario(answers, s.parts)).toBe(1);
    }
  });
});
