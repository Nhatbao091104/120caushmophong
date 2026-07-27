// 120 tình huống mô phỏng sát hạch lái xe ô tô
// Video và mốc thời gian video được lấy trực tiếp từ taplaixe.vn (nguồn công khai)
// - Video: https://taplaixe.vn/videos/{n}.mp4
// - time1/time2/videoDurationMs: giữ lại để tham khảo thời lượng video, không dùng để chấm điểm
// Cấu trúc 6 chương chuẩn: 29 + 14 + 20 + 10 + 17 + 30 = 120 câu
//
// Mỗi tình huống có 4 câu hỏi trắc nghiệm (4 ý), mỗi ý 0,25 điểm — xem src/lib/parts.ts:
//   1) Nhận biết tên tình huống
//   2) Dấu hiệu nhận biết gián tiếp
//   3) Dấu hiệu nhận biết trực tiếp
//   4) Phương án xử lý

import type { ScenarioPart } from "./parts";
import { PART_LABELS } from "./parts";

export type ScenarioSeed = {
  number: number;
  title: string;
  category: string;
  description: string;
  videoUrl: string;
  time1Ms: number;
  time2Ms: number;
  videoDurationMs: number;
  parts: ScenarioPart[];
  explanation: string;
};

// Timing thực tế trích từ https://taplaixe.vn/assets/scripts/questions.js
// [time1, time2, ttime] (giây) cho từng tình huống 1..120 — giữ lại để tham khảo
const OFFICIAL_TIMING: Array<[number, number, number]> = [
  [10.427, 13.14, 21.3],
  [17.915, 20.133, 33.8],
  [15.076, 18.04, 28.5],
  [10.527, 15.289, 28.8],
  [12.397, 16.473, 27.9],
  [13.171, 16.443, 25.3],
  [10.536, 14.986, 27.5],
  [10.506, 13.45, 28.6],
  [8.241, 10.98, 17.8],
  [11.883, 16.232, 25.7],
  [10.182, 17.72, 27.0],
  [13.393, 15.71, 31.3],
  [11.291, 13.637, 24.5],
  [14.045, 17.787, 28.5],
  [13.056, 15.613, 27.6],
  [11.012, 13.855, 24.7],
  [8.314, 10.798, 23.3],
  [11.322, 14.665, 25.3],
  [12.455, 15.309, 23.3],
  [18.559, 22.084, 31.6],
  [13.387, 16.74, 33.4],
  [13.15, 16.183, 26.9],
  [15.058, 17.852, 26.6],
  [13.673, 16.604, 28.4],
  [10.682, 16.869, 38.9],
  [12.723, 17.44, 37.6],
  [14.349, 17.326, 29.2],
  [12.106, 15.705, 30.3],
  [11.878, 15.359, 28.2],
  [10.688, 15.216, 31.4],
  [9.665, 14.731, 31.9],
  [11.66, 15.577, 23.7],
  [12.517, 15.655, 27.5],
  [8.519, 12.784, 21.2],
  [6.345, 9.574, 21.8],
  [16.705, 19.1, 28.1],
  [17.655, 20.493, 29.7],
  [11.34, 14.469, 26.9],
  [15.049, 18.149, 26.3],
  [9.594, 13.485, 28.3],
  [12.817, 14.602, 27.6],
  [10.43, 13.435, 26.3],
  [9.697, 13.576, 29.8],
  [8.012, 12.063, 21.3],
  [13.0, 15.889, 23.6],
  [20.162, 23.383, 31.3],
  [17.942, 21.293, 29.8],
  [8.2, 10.713, 27.7],
  [10.259, 14.568, 27.6],
  [11.965, 16.281, 29.5],
  [12.304, 17.263, 30.3],
  [15.991, 19.57, 29.4],
  [16.526, 20.354, 29.2],
  [12.677, 16.879, 25.6],
  [10.741, 14.641, 30.2],
  [10.695, 13.374, 21.7],
  [23.932, 30.813, 54.0],
  [17.684, 22.433, 41.2],
  [20.28, 23.469, 33.1],
  [10.725, 14.511, 28.1],
  [20.02, 24.832, 31.7],
  [19.125, 23.219, 31.2],
  [7.767, 11.822, 24.5],
  [13.314, 17.302, 27.5],
  [20.217, 25.019, 37.2],
  [12.773, 16.36, 22.4],
  [16.069, 20.187, 33.3],
  [14.211, 17.395, 27.2],
  [17.995, 20.174, 31.9],
  [30.931, 35.543, 52.4],
  [15.495, 19.72, 32.7],
  [18.188, 22.627, 30.8],
  [18.298, 21.142, 31.3],
  [14.287, 18.538, 32.2],
  [8.292, 11.283, 26.8],
  [9.649, 13.092, 26.8],
  [9.477, 13.249, 26.2],
  [14.652, 17.475, 24.9],
  [12.756, 15.486, 28.0],
  [9.718, 12.381, 20.8],
  [18.472, 21.641, 28.2],
  [9.752, 14.759, 29.5],
  [10.643, 13.462, 24.7],
  [12.615, 16.292, 25.8],
  [19.464, 21.733, 33.7],
  [7.64, 11.841, 25.1],
  [6.69, 11.39, 28.5],
  [14.61, 17.246, 25.6],
  [11.811, 15.396, 24.2],
  [9.905, 13.828, 23.3],
  [9.045, 13.49, 25.4],
  [8.398, 11.663, 19.5],
  [16.479, 19.608, 31.2],
  [20.488, 24.516, 35.3],
  [8.714, 13.469, 22.1],
  [20.636, 23.937, 27.6],
  [22.281, 25.014, 42.3],
  [16.846, 20.592, 33.3],
  [19.499, 22.53, 32.4],
  [11.219, 14.246, 24.8],
  [14.945, 17.261, 30.6],
  [15.27, 18.844, 25.1],
  [19.527, 22.602, 30.6],
  [22.3, 24.791, 27.4],
  [13.788, 16.129, 24.9],
  [19.411, 22.644, 35.0],
  [15.051, 17.94, 35.9],
  [22.995, 25.241, 31.1],
  [12.362, 15.49, 25.2],
  [12.205, 15.249, 23.6],
  [11.565, 14.685, 19.1],
  [7.257, 11.187, 21.4],
  [16.891, 19.934, 24.0],
  [12.154, 16.33, 31.3],
  [11.997, 15.892, 27.6],
  [10.56, 15.126, 24.4],
  [10.937, 13.396, 21.9],
  [10.619, 15.473, 24.1],
  [11.921, 14.562, 30.1],
  [13.733, 16.389, 34.4],
];

// Cấu trúc 6 chương chuẩn Cục ĐBVN / taplaixe.vn (tổng 120):
// I: 1-29 (Đường phố, 29 câu)
// II: 30-43 (Nông thôn, 14 câu)
// III: 44-63 (Cao tốc, 20 câu)
// IV: 64-73 (Đường núi, 10 câu)
// V: 74-90 (Quốc lộ, 17 câu)
// VI: 91-120 (Tình huống tai nạn thực tế, 30 câu)
const CHAPTERS: { name: string; from: number; to: number }[] = [
  { name: "Chương 1: Tình huống trong đô thị / đường phố", from: 1, to: 29 },
  { name: "Chương 2: Tình huống trên đường nông thôn", from: 30, to: 43 },
  { name: "Chương 3: Tình huống trên đường cao tốc", from: 44, to: 63 },
  { name: "Chương 4: Tình huống trên đường núi", from: 64, to: 73 },
  { name: "Chương 5: Tình huống trên đường quốc lộ", from: 74, to: 90 },
  { name: "Chương 6: Tình huống gây tai nạn thực tế", from: 91, to: 120 },
];

function chapterOf(n: number): string {
  return CHAPTERS.find((c) => n >= c.from && n <= c.to)!.name;
}

// Tiêu đề đủ cho từng chương (đủ số lượng)
const CITY_TITLES = [
  "Người đi bộ băng qua đường tại ngã tư",
  "Xe máy vượt ẩu từ bên phải",
  "Trẻ em chạy qua đường bất ngờ",
  "Xe buýt dừng đón trả khách phía trước",
  "Xe ô tô con phanh gấp phía trước",
  "Xe đạp điện tạt đầu chuyển hướng",
  "Người đi bộ băng qua khi đèn xanh cho xe",
  "Xe máy đi ngược chiều trong ngõ hẹp",
  "Xe tải rẽ phải bất ngờ tại giao lộ",
  "Xe ô tô mở cửa đột ngột bên trái",
  "Đèn tín hiệu chuyển vàng khi vào giao lộ",
  "Xe máy chở hàng cồng kềnh phía trước",
  "Người bán hàng rong lấn ra lòng đường",
  "Xe cứu thương xin nhường đường phía sau",
  "Xe container ôm cua tại ngã tư nhỏ",
  "Xe máy phanh gấp do có chướng ngại vật",
  "Người già băng qua đường không quan sát",
  "Xe ô tô lùi ra khỏi bãi đỗ ven đường",
  "Xe máy vượt phải khi có vạch cấm",
  "Ngã tư không có đèn tín hiệu giờ cao điểm",
  "Xe bán tải chở tôn dài quá thùng",
  "Người dắt xe qua đường không nhìn",
  "Học sinh tan trường tràn ra đường",
  "Xe máy đi vào làn ô tô đột ngột",
  "Xe tưới nước làm mặt đường trơn trượt",
  "Xe cẩu đang thi công lấn nửa làn đường",
  "Xe taxi tấp vào lề đón khách bất ngờ",
  "Vũng nước lớn có xe máy phóng qua",
  "Rào chắn công trình xuất hiện sau khúc cua",
];

const RURAL_TITLES = [
  "Trâu bò băng qua đường liên xã",
  "Xe công nông rẽ vào đường nhánh",
  "Trẻ em chạy xe đạp lấn làn",
  "Xe máy chở nông sản cồng kềnh ban đêm",
  "Đường đất trơn sau cơn mưa",
  "Chợ họp ven đường buổi sáng",
  "Xe máy cày đi chậm không đèn cảnh báo",
  "Người đi bộ gồng gánh sang đường",
  "Đoàn học sinh đi bộ ven đường",
  "Xe ba gác chở vật liệu xây dựng",
  "Chó chạy ngang đường bất ngờ",
  "Xe máy vượt qua cầu hẹp",
  "Đi ban đêm sử dụng đèn chiếu xa",
  "Xe khách dừng đón khách ven đường",
];

const HIGHWAY_TITLES = [
  "Xe phía trước phanh gấp do va chạm",
  "Vật cản rơi ra từ xe tải phía trước",
  "Xe chuyển làn không xi-nhan trên cao tốc",
  "Ô tô đi ngược chiều trên cao tốc",
  "Xe dừng khẩn cấp làn dừng bên phải",
  "Sương mù dày đặc giảm tầm nhìn",
  "Xe tải chậm chiếm làn trái",
  "Xe con vượt phải trên cao tốc",
  "Điểm ra cao tốc có xe giảm tốc đột ngột",
  "Xe container mất lái sang làn khác",
  "Ùn tắc phía trước sau khúc cua",
  "Xe máy đi lạc vào cao tốc",
  "Đá văng từ lốp xe phía trước",
  "Xe nhập làn không quan sát",
  "Xe cấp cứu đi ngược làn khẩn cấp",
  "Xe khách chuyển làn liên tục",
  "Xe lùi trên cao tốc",
  "Mưa lớn đột ngột trên cao tốc",
  "Xe rải nhựa đang thi công làn phải",
  "Xe con dừng ngay giữa làn trái",
];

const MOUNTAIN_TITLES = [
  "Xe container ôm cua vào làn ngược chiều",
  "Đá lăn từ vách núi xuống đường",
  "Sương mù dày trên đèo cao",
  "Xe đi ngược chiều lấn vạch trên đèo",
  "Đường trơn do băng giá buổi sáng",
  "Xe máy phanh gấp trên dốc đứng",
  "Cua tay áo có xe chiều ngược lấn làn",
  "Xe khách xuống dốc mất phanh",
  "Đàn dê chăn thả qua đường đèo",
  "Sạt lở đất chắn một phần đường",
];

const NATIONAL_TITLES = [
  "Xe container vượt đôi trên quốc lộ",
  "Xe tải chở gỗ dài quá thùng",
  "Ô tô con vượt xe khi đèn ngược chiều",
  "Người dân bán hàng lấn ra quốc lộ",
  "Xe khách dừng bắt khách giữa đường",
  "Xe máy tạt đầu ô tô để rẽ",
  "Đoàn xe quân sự đi ngược chiều",
  "Xe cứu hỏa đang làm nhiệm vụ phía trước",
  "Xe đi qua đường giao đường sắt có barrier",
  "Xe tải chở hàng nghiêng đổ ra đường",
  "Người điều khiển xe kéo qua giao lộ",
  "Xe bồn xăng phanh gấp phía trước",
  "Xe đầu kéo rẽ trái tại ngã ba",
  "Đường có công trình sửa chữa ban đêm",
  "Xe ngược chiều pha đèn chói mắt ban đêm",
  "Xe hai bánh chở tôn sắc nhọn",
  "Xe con vượt xe tải ở đoạn hạn chế tầm nhìn",
];

const ACCIDENT_TITLES = [
  "Va chạm liên hoàn phía trước",
  "Xe máy ngã do trơn trượt trước đầu xe",
  "Xe ô tô mất lái lao vào dải phân cách",
  "Người bị nạn nằm trên đường",
  "Xe tải lật ngang chắn ngang đường",
  "Đám cháy xe phía trước",
  "Xe container húc đuôi xe con",
  "Xe máy lao vào đuôi ô tô đang dừng",
  "Va chạm giao lộ khi không nhường đường",
  "Xe khách lật ngang bên đường",
  "Xe con đâm vào rào chắn",
  "Xe máy đối đầu do vượt ẩu",
  "Xe ba gác lật đổ hàng xuống đường",
  "Xe tải rơi hàng chèn lấn làn",
  "Ô tô đâm đuôi khi phanh gấp",
  "Xe khách va chạm với xe máy tại vạch dừng",
  "Xe tải mất phanh lao xuống dốc",
  "Xe cẩu đổ đè lên phương tiện phía dưới",
  "Xe con va chạm với người đi xe đạp",
  "Xe máy va chạm khi vượt bên phải xe tải",
  "Xe ô tô lao xuống rãnh do đánh lái đột ngột",
  "Xe khách đâm vào barrier trên cao tốc",
  "Xe máy vượt đèn đỏ bị ô tô tông",
  "Xe container ép làn khiến xe máy ngã",
  "Xe tải quay đầu bị xe con húc thẳng",
  "Xe máy điện tự bốc cháy giữa đường",
  "Xe con va chạm với xe ngược chiều tại cầu hẹp",
  "Xe khách vượt xe khác lấn làn gây tai nạn",
  "Xe con va vào cột đèn do trơn trượt",
  "Va chạm giữa xe tải và xe máy tại ngã tư",
];

function pickTitle(n: number): string {
  if (n <= 29) return CITY_TITLES[n - 1];
  if (n <= 43) return RURAL_TITLES[n - 30];
  if (n <= 63) return HIGHWAY_TITLES[n - 44];
  if (n <= 73) return MOUNTAIN_TITLES[n - 64];
  if (n <= 90) return NATIONAL_TITLES[n - 74];
  return ACCIDENT_TITLES[n - 91];
}
// Toàn bộ tiêu đề (dùng làm phương án nhiễu cho câu "nhận biết tên tình huống")
const ALL_TITLES = [
  ...CITY_TITLES,
  ...RURAL_TITLES,
  ...HIGHWAY_TITLES,
  ...MOUNTAIN_TITLES,
  ...NATIONAL_TITLES,
  ...ACCIDENT_TITLES,
];

// Hàm random deterministic (mulberry32) — cùng seed luôn cho cùng thứ tự
function seededShuffle<T>(arr: T[], seed: number): T[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function withShuffledCorrect(
  n: number,
  seedBase: number,
  options: string[],
  correctIndex: number,
): { options: string[]; correctIndex: number } {
  const correctValue = options[correctIndex];
  const shuffled = seededShuffle(options, n * 31 + seedBase);
  return { options: shuffled, correctIndex: shuffled.indexOf(correctValue) };
}

// ── Ý 1: Nhận biết tên tình huống ───────────────────────────────────────
function buildNamePart(n: number, title: string): ScenarioPart {
  const distractors = seededShuffle(
    ALL_TITLES.filter((t) => t !== title),
    n * 8191 + 41,
  ).slice(0, 3);
  const { options, correctIndex } = withShuffledCorrect(
    n,
    101,
    [title, ...distractors],
    0,
  );
  return {
    key: "name",
    label: PART_LABELS.name,
    question: "Tên gọi chính xác của tình huống mô phỏng trong video này là gì?",
    options,
    correctIndex,
  };
}

// ── Ý 2: Dấu hiệu nhận biết gián tiếp (cảnh báo sớm/gián tiếp) ─────────
const INDIRECT_BANK: Record<string, { correct: string; wrong: string[] }> = {
  city: {
    correct:
      "Biển báo khu vực đông dân cư/trường học và vỉa hè có nhiều người qua lại phía trước",
    wrong: [
      "Biển báo hết đường cao tốc phía trước",
      "Biển báo đường đèo dốc nguy hiểm",
      "Cột mốc chỉ dẫn khoảng cách giữa các tỉnh",
    ],
  },
  rural: {
    correct:
      "Biển báo đường qua khu dân cư nông thôn, khu vực có gia súc thả rông ven đường",
    wrong: [
      "Biển báo làn khẩn cấp trên cao tốc",
      "Biển báo hầm chui dân sinh",
      "Vạch sơn phân làn trên đường đôi cao tốc",
    ],
  },
  highway: {
    correct:
      "Biển báo hạn chế tốc độ, biển báo nhập làn/lối ra phía trước trên cao tốc",
    wrong: [
      "Biển báo chợ họp ven đường",
      "Biển báo đường đèo dốc quanh co",
      "Biển báo cấm súc vật kéo xe",
    ],
  },
  mountain: {
    correct:
      "Biển báo đường đèo dốc quanh co, biển báo nguy hiểm khúc cua liên tiếp",
    wrong: [
      "Biển báo giao lộ có đèn tín hiệu trong đô thị",
      "Biển báo trạm thu phí cao tốc",
      "Vạch sang đường cho người đi bộ trong khu dân cư",
    ],
  },
  national: {
    correct:
      "Biển báo giao nhau với đường khác, biển cấm vượt phía trước trên quốc lộ",
    wrong: [
      "Biển báo bắt đầu đường cao tốc",
      "Biển báo đường một chiều trong nội thành",
      "Biển báo khu vực đông dân cư nông thôn",
    ],
  },
  accident: {
    correct:
      "Vệt phanh, mảnh vỡ trên mặt đường và các xe phía trước có dấu hiệu giảm tốc/dừng bất thường",
    wrong: [
      "Biển báo giới hạn chiều cao cầu vượt",
      "Biển chỉ dẫn trạm dừng nghỉ",
      "Vạch sơn báo hiệu làn xe buýt nhanh",
    ],
  },
};

function categoryKey(n: number): keyof typeof INDIRECT_BANK {
  if (n <= 29) return "city";
  if (n <= 43) return "rural";
  if (n <= 63) return "highway";
  if (n <= 73) return "mountain";
  if (n <= 90) return "national";
  return "accident";
}

function buildIndirectPart(n: number): ScenarioPart {
  const b = INDIRECT_BANK[categoryKey(n)];
  const { options, correctIndex } = withShuffledCorrect(
    n,
    202,
    [b.correct, ...b.wrong],
    0,
  );
  return {
    key: "indirect",
    label: PART_LABELS.indirect,
    question:
      "Trước khi nguy hiểm trực tiếp xuất hiện, dấu hiệu gián tiếp nào giúp bạn chủ động đề phòng?",
    options,
    correctIndex,
  };
}

// ── Ý 3: Dấu hiệu nhận biết trực tiếp (cảnh báo ngay trước nguy hiểm) ──
const DIRECT_BANK: Record<string, { correct: string; wrong: string[] }> = {
  city: {
    correct: "Người đi bộ hoặc phương tiện bất ngờ bước/băng xuống lòng đường",
    wrong: [
      "Đèn tín hiệu giao thông chuyển sang màu xanh",
      "Biển chỉ dẫn tên đường xuất hiện phía trước",
      "Vạch sơn phân làn rõ nét trên mặt đường",
    ],
  },
  rural: {
    correct: "Gia súc hoặc người dân bất ngờ băng ngang đường ngay trước xe",
    wrong: [
      "Cột điện ven đường có dây điện chùng",
      "Ruộng lúa hai bên đường đang vào vụ",
      "Cổng chào của thôn/xã phía trước",
    ],
  },
  highway: {
    correct: "Xe phía trước phanh gấp hoặc đổi làn đột ngột ngay trước mặt",
    wrong: [
      "Biển báo tên trạm dừng nghỉ sắp tới",
      "Cây xanh phân cách giữa hai chiều xe chạy",
      "Đèn chiếu sáng cao áp dọc tuyến đường",
    ],
  },
  mountain: {
    correct: "Xe ngược chiều lấn làn ngay tại khúc cua khuất tầm nhìn",
    wrong: [
      "Sương sớm bao phủ đỉnh núi xa",
      "Biển chỉ dẫn địa danh du lịch trên đèo",
      "Vách đá có cây cối um tùm hai bên",
    ],
  },
  national: {
    correct:
      "Xe máy hoặc người đi bộ băng qua đường không quan sát ngay trước đầu xe",
    wrong: [
      "Trạm cân xe tải bên lề đường",
      "Biển quảng cáo lớn ven quốc lộ",
      "Dải phân cách cứng giữa hai chiều đường",
    ],
  },
  accident: {
    correct:
      "Va chạm hoặc vật cản bất ngờ xuất hiện ngay trong làn đường đang đi",
    wrong: [
      "Xe cứu hộ đang đứng chờ ở trạm dừng",
      "Biển báo tốc độ tối đa cho phép",
      "Đèn cảnh báo công trình thi công từ xa",
    ],
  },
};

function buildDirectPart(n: number): ScenarioPart {
  const b = DIRECT_BANK[categoryKey(n)];
  const { options, correctIndex } = withShuffledCorrect(
    n,
    303,
    [b.correct, ...b.wrong],
    0,
  );
  return {
    key: "direct",
    label: PART_LABELS.direct,
    question:
      "Dấu hiệu trực tiếp nào cho thấy nguy hiểm sắp/đang xảy ra ngay trước mắt?",
    options,
    correctIndex,
  };
}

// ── Ý 4: Phương án xử lý ────────────────────────────────────────────────
function buildSolutionPart(
  n: number,
  title: string,
): { part: ScenarioPart; explanation: string } {
  const cityBank = [
    {
      q: `Khi gặp tình huống "${title}", người lái xe cần xử lý như thế nào?`,
      o: [
        "Giảm tốc độ, quan sát và sẵn sàng phanh dừng",
        "Tăng ga vượt nhanh qua khu vực nguy hiểm",
        "Giữ nguyên tốc độ, bấm còi cảnh báo",
        "Chuyển làn đột ngột sang trái để tránh",
      ],
      c: 0,
      e: "Trong khu đô thị đông đúc, người lái cần chủ động giảm tốc, quan sát toàn diện và sẵn sàng dừng xe để bảo đảm an toàn cho người tham gia giao thông khác.",
    },
    {
      q: "Khi đèn tín hiệu chuyển vàng lúc xe sắp đến vạch dừng, bạn phải làm gì?",
      o: [
        "Dừng lại trước vạch dừng, trừ khi đã đi quá vạch",
        "Tăng tốc để vượt qua giao lộ trước khi đèn đỏ",
        "Bấm còi ra hiệu cho xe khác nhường đường",
        "Chuyển sang làn phải rồi tiếp tục đi thẳng",
      ],
      c: 0,
      e: "Đèn vàng báo hiệu phải dừng trước vạch dừng, trừ trường hợp xe đã vượt qua vạch dừng thì được đi tiếp.",
    },
  ];
  const ruralBank = [
    {
      q: `Đối với tình huống "${title}", cách xử lý an toàn nhất là:`,
      o: [
        "Giảm tốc, quan sát cả hai bên và chuẩn bị dừng",
        "Duy trì tốc độ, bám sát mép đường",
        "Bấm còi liên tục để xua đuổi",
        "Vượt nhanh sang làn ngược chiều",
      ],
      c: 0,
      e: "Trên đường nông thôn, tình hình giao thông không đồng đều, bắt buộc phải giảm tốc, quan sát và sẵn sàng dừng.",
    },
    {
      q: "Khi đi qua khu vực chợ ven đường, người lái xe nên:",
      o: [
        "Đi ở tốc độ thấp nhất có thể, sẵn sàng phanh",
        "Giữ nguyên tốc độ cho phép",
        "Bấm còi to để người dân tránh",
        "Chạy sát dải phân cách",
      ],
      c: 0,
      e: "Khu vực chợ mật độ người và phương tiện đông, tầm nhìn hạn chế nên phải đi thật chậm và sẵn sàng phanh.",
    },
  ];
  const highwayBank = [
    {
      q: `Trên đường cao tốc, khi gặp "${title}", bạn cần:`,
      o: [
        "Bật đèn cảnh báo, giảm tốc từ từ, giữ khoảng cách",
        "Đánh lái gấp sang phải để tránh",
        "Phanh gấp hết mức để dừng lại",
        "Tăng tốc vượt lên trước tình huống",
      ],
      c: 0,
      e: "Trên cao tốc, phản ứng đúng là bật cảnh báo, giảm tốc êm, giữ khoảng cách an toàn và tuyệt đối không phanh gấp hay đánh lái đột ngột.",
    },
    {
      q: "Khoảng cách an toàn tối thiểu khi chạy 100 km/h trên cao tốc là:",
      o: ["100 m", "30 m", "55 m", "70 m"],
      c: 0,
      e: "Theo Thông tư 31/2019/TT-BGTVT, tại tốc độ 100 km/h khoảng cách an toàn tối thiểu là 100 m.",
    },
  ];
  const mountainBank = [
    {
      q: `Khi đổ đèo và gặp "${title}", bạn nên:`,
      o: [
        "Về số thấp, sử dụng phanh động cơ, giảm tốc",
        "Đi số N (mo) để tiết kiệm nhiên liệu",
        "Đạp phanh liên tục để giữ tốc độ",
        "Tăng tốc để nhanh qua đoạn nguy hiểm",
      ],
      c: 0,
      e: "Khi xuống đèo phải về số thấp, dùng phanh động cơ để tránh cháy phanh, tuyệt đối không để số N.",
    },
    {
      q: "Khi lên dốc đường đèo gặp xe xuống dốc, quy tắc nhường đường là:",
      o: [
        "Xe xuống dốc phải nhường đường cho xe lên dốc",
        "Xe lên dốc phải nhường đường cho xe xuống dốc",
        "Xe nào lớn hơn được đi trước",
        "Xe đến giao điểm trước được ưu tiên",
      ],
      c: 0,
      e: "Quy tắc: xe xuống dốc phải nhường đường cho xe lên dốc vì xe lên dốc khó khởi động lại.",
    },
  ];
  const nationalBank = [
    {
      q: `Trên quốc lộ, xử lý an toàn cho tình huống "${title}" là:`,
      o: [
        "Không được vượt, giảm tốc, giữ khoảng cách",
        "Vượt phải để nhanh chóng thoát khỏi tình huống",
        "Bấm còi liên tục và giữ tốc độ",
        "Bật đèn pha chớp liên tục để cảnh báo",
      ],
      c: 0,
      e: "Khi tầm nhìn hạn chế hoặc có nguy hiểm phía trước trên quốc lộ, tuyệt đối không được vượt, phải giảm tốc và giữ khoảng cách an toàn.",
    },
    {
      q: "Khi gặp xe ưu tiên đang làm nhiệm vụ (còi hụ, đèn xanh đỏ), bạn phải:",
      o: [
        "Nhường đường bằng cách đi chậm sát lề phải",
        "Bám theo sau để đi nhanh hơn",
        "Đi thẳng, không cần nhường",
        "Dừng ngay giữa đường",
      ],
      c: 0,
      e: "Phải nhanh chóng nhường đường cho xe ưu tiên bằng cách giảm tốc và đi sát lề phải, không được bám theo sau.",
    },
  ];
  const accidentBank = [
    {
      q: `Khi chứng kiến "${title}", người lái xe cần:`,
      o: [
        "Dừng xe ở vị trí an toàn, bật cảnh báo, hỗ trợ hoặc báo 113/115",
        "Tăng ga vượt qua tránh liên lụy",
        "Ghi hình rồi tiếp tục di chuyển",
        "Đỗ xe ngay tại hiện trường để xem",
      ],
      c: 0,
      e: "Theo Luật Trật tự ATGT đường bộ, người chứng kiến tai nạn phải dừng xe an toàn, hỗ trợ nạn nhân, bảo vệ hiện trường và báo cho lực lượng chức năng.",
    },
    {
      q: "Khi gặp tai nạn phía trước, việc đầu tiên phải làm là:",
      o: [
        "Bật đèn cảnh báo, giảm tốc, chọn nơi an toàn dừng lại",
        "Đi tiếp thật nhanh khỏi khu vực",
        "Bấm còi liên tục để cảnh báo xe sau",
        "Đánh lái đột ngột tránh hiện trường",
      ],
      c: 0,
      e: "Ưu tiên đầu tiên là bật đèn cảnh báo, giảm tốc dần và dừng xe tại nơi an toàn, tránh gây tai nạn thứ cấp.",
    },
  ];
  const banks: Record<string, typeof cityBank> = {
    city: cityBank,
    rural: ruralBank,
    highway: highwayBank,
    mountain: mountainBank,
    national: nationalBank,
    accident: accidentBank,
  };
  const bank = banks[categoryKey(n)];
  const item = bank[(n - 1) % bank.length];
  const { options, correctIndex } = withShuffledCorrect(n, 404, item.o, item.c);
  return {
    part: {
      key: "solution",
      label: PART_LABELS.solution,
      question: item.q,
      options,
      correctIndex,
    },
    explanation: item.e,
  };
}

export function buildScenarios(): ScenarioSeed[] {
  const list: ScenarioSeed[] = [];
  for (let n = 1; n <= 120; n++) {
    const title = pickTitle(n);
    const category = chapterOf(n);
    const [t1, t2, tt] = OFFICIAL_TIMING[n - 1];
    const { part: solutionPart, explanation } = buildSolutionPart(n, title);
    const parts: ScenarioPart[] = [
      buildNamePart(n, title),
      buildIndirectPart(n),
      buildDirectPart(n),
      solutionPart,
    ];
    const desc =
      `Tình huống mô phỏng số ${n} thuộc ${category}. ` +
      `Bạn đang lái xe ô tô và quan sát thấy: ${title.toLowerCase()}. ` +
      `Xem video mô phỏng thực tế, sau đó trả lời 4 câu hỏi trắc nghiệm về tình huống này ` +
      `(mỗi câu 0,25 điểm — tổng 1 điểm/tình huống).`;
    list.push({
      number: n,
      title,
      category,
      description: desc,
      videoUrl: `https://taplaixe.vn/videos/${n}.mp4`,
      time1Ms: Math.round(t1 * 1000),
      time2Ms: Math.round(t2 * 1000),
      videoDurationMs: Math.round(tt * 1000),
      parts,
      explanation,
    });
  }
  return list;
}
