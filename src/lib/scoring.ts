// Chấm điểm phần thi mô phỏng 120 tình huống giao thông.
//
// Mỗi tình huống có 4 câu hỏi trắc nghiệm (4 ý), theo đúng phiếu chấm:
//   - Nhận biết tên tình huống:               0,25 điểm
//   - Dấu hiệu nhận biết gián tiếp:            0,25 điểm
//   - Dấu hiệu nhận biết trực tiếp:            0,25 điểm
//   - Phương án xử lý:                         0,25 điểm
// → Tối đa 1 điểm/tình huống. Đề 10 tình huống/lượt thi → tối đa 10 điểm.
//
// Chọn đúng ý nào thì được trọn 0,25đ của ý đó; sai hoặc bỏ trống thì 0đ —
// các ý được chấm độc lập với nhau trong cùng 1 tình huống.

export const PART_SCORE = 0.25;
export const PARTS_PER_SCENARIO = 4;
export const MAX_SCORE_PER_SCENARIO = PART_SCORE * PARTS_PER_SCENARIO; // 1
export const SCENARIOS_PER_EXAM = 10;
export const MAX_TOTAL_SCORE = MAX_SCORE_PER_SCENARIO * SCENARIOS_PER_EXAM; // 10

// Điểm đạt: đề trước có ngưỡng 35/60 (~58%). Chọn mốc tròn gần nhất là 6/10
// (60%) để dễ áp dụng. Trung tâm sát hạch có thể đổi hằng số này nếu quy chế
// yêu cầu mốc khác (ví dụ 5/10).
export const PASS_SCORE = 6;

/**
 * Chấm điểm 1 tình huống dựa trên đáp án 4 ý mà học viên chọn.
 * @param answers  mảng 4 phần tử: đáp án đã chọn cho từng ý (null = bỏ trống)
 * @param parts    4 câu hỏi (theo đúng thứ tự) của tình huống, mỗi câu có correctIndex
 */
export function scoreScenario(
  answers: (number | null | undefined)[],
  parts: { correctIndex: number }[],
): number {
  let total = 0;
  for (let i = 0; i < parts.length; i++) {
    const a = answers?.[i];
    if (a !== null && a !== undefined && a === parts[i].correctIndex) {
      total += PART_SCORE;
    }
  }
  // Tránh sai số dấu phẩy động khi cộng dồn nhiều lần 0,25
  return Math.round(total * 100) / 100;
}
