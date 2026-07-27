// Cấu trúc 4 ý chấm điểm cho mỗi tình huống mô phỏng, theo phiếu chấm:
//   - Nhận biết tên tình huống:               0,25 điểm
//   - Trả lời dấu hiệu nhận biết gián tiếp:    0,25 điểm
//   - Trả lời dấu hiệu nhận biết trực tiếp:    0,25 điểm
//   - Trả lời được phương án xử lý:            0,25 điểm
// Tổng 1 tình huống = 1 điểm. Đề 10 tình huống = 10 điểm.

export type ScenarioPartKey = "name" | "indirect" | "direct" | "solution";

export type ScenarioPart = {
  key: ScenarioPartKey;
  label: string;
  question: string;
  options: string[];
  correctIndex: number;
};

export const PART_KEYS: ScenarioPartKey[] = [
  "name",
  "indirect",
  "direct",
  "solution",
];

export const PART_LABELS: Record<ScenarioPartKey, string> = {
  name: "Nhận biết tên tình huống",
  indirect: "Dấu hiệu nhận biết gián tiếp",
  direct: "Dấu hiệu nhận biết trực tiếp",
  solution: "Phương án xử lý",
};

export const PART_SHORT_LABELS: Record<ScenarioPartKey, string> = {
  name: "Tên T.huống",
  indirect: "D.hiệu gián tiếp",
  direct: "D.hiệu trực tiếp",
  solution: "Xử lý",
};
