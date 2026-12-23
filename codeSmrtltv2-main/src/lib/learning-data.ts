import type { PlacementResult } from "./placement";

export type Difficulty = "A" | "B" | "C" | "D" | "E";
export type QuizPhase = "normal" | "challenge";
export type AnswerMode = "choice" | "type" | "line" | "complete" | "match" | "select" | "image-choice" | "image-select";
export type QuizImageAsset = { id: string; src: string; name: string };
export type QuizVisualElement = { assetId: string; x: number; y: number; size: number };

export type CurriculumLevel = {
  id: number;
  title: string;
  shortTitle: string;
  competency: string;
  lessons: string[];
  completed: number;
  semester?: 1 | 2;
  lessonSlugs?: string[];
  total: number;
  color: string;
  icon: string;
};

export type QuizQuestion = {
  id: number;
  phase: QuizPhase;
  difficulty: Difficulty;
  skill: string;
  prompt: string;
  illustration?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  answerMode?: AnswerMode;
  imageAssets?: QuizImageAsset[];
  visualElements?: QuizVisualElement[];
  optionImageIds?: Array<string | null>;
};

export type SurveyQuestion = QuizQuestion & { level: number };

export function isAnswerModeCompatible(question: QuizQuestion, mode: AnswerMode): boolean {
  if (mode === "choice") return true;
  if (mode === "image-choice" || mode === "image-select") {
    if (question.options.length !== 4
      || !question.optionImageIds
      || question.optionImageIds.length !== question.options.length) return false;
    const assetIds = new Set((question.imageAssets ?? []).map((asset) => asset.id));
    if (question.optionImageIds.some((assetId) => !assetId || !assetIds.has(assetId))
      || new Set(question.optionImageIds).size !== question.optionImageIds.length) return false;
    const answers = mode === "image-select" ? question.correctAnswer.split("|") : [question.correctAnswer];
    return answers.length > 0
      && answers.every((answer) => question.options.includes(answer))
      && new Set(answers).size === answers.length;
  }

  const answer = Number(question.correctAnswer.trim());
  if (!Number.isSafeInteger(answer)) return false;
  if (mode === "type") return Math.abs(answer) <= 999999;
  if (answer < 0 || answer > 999) return false;
  if (mode === "select") {
    const arithmetic = question.prompt.match(/(\d+)\s*([+\-−×÷x*])\s*(\d+)/);
    if (!arithmetic) return false;
    const left = Number(arithmetic[1]);
    const right = Number(arithmetic[3]);
    const result = arithmetic[2] === "+" ? left + right
      : ["×", "x", "*"].includes(arithmetic[2]) ? left * right
        : arithmetic[2] === "÷" ? left / right
          : left - right;
    if (result !== answer) return false;
  }
  if (mode === "line") {
    const numericOptions = question.options
      .map((option) => Number(option.trim()))
      .filter((option) => Number.isFinite(option) && Math.abs(option) <= 999);
    return Math.max(5, answer, ...numericOptions) + 2 <= 20;
  }
  return true;
}

export const curriculum: CurriculumLevel[] = [
  {
    id: 1,
    semester: 1,
    title: "Chủ đề 1: Ôn tập và bổ sung",
    shortTitle: "Ôn tập & bổ sung",
    competency: "Ôn tập các số đến 100, tia số, thành phần phép cộng trừ và tính không nhớ",
    lessons: [
      "Bài 1: Ôn tập các số đến 100",
      "Bài 2: Tia số. Số liền trước, số liền sau",
      "Bài 3: Các thành phần của phép cộng, phép trừ",
      "Bài 4: Hơn, kém nhau bao nhiêu",
      "Bài 5: Ôn tập phép cộng, phép trừ (không nhớ) trong phạm vi 100",
      "Bài 6: Luyện tập chung",
      "Bài 7: Luyện tập thêm: Phép cộng, trừ không nhớ",
      "Bài 8: Kiểm tra Chủ đề 1",
    ],
    lessonSlugs: [
      "level-1-bai-1-on-tap-cac-so-den-100",
      "level-1-bai-2-tia-so-so-lien-truoc-so-lien-sau",
      "level-1-bai-3-cac-thanh-phan-cua-phep-cong-phep-tru",
      "level-1-bai-4-hon-kem-nhau-bao-nhieu",
      "level-1-bai-5-on-tap-phep-cong-phep-tru-khong-nho-trong-pham-vi-100",
      "level-1-bai-6-luyen-tap-chung",
      "level-1-bai-7-luyen-tap-them-phep-cong-tru-khong-nho",
      "level-1-bai-8-kiem-tra-chu-de-1",
    ],
    completed: 0,
    total: 8,
    color: "#ec4899",
    icon: "shapes",
  },
  {
    id: 2,
    semester: 1,
    title: "Chủ đề 2: Phép cộng, phép trừ trong phạm vi 20",
    shortTitle: "Cộng, trừ phạm vi 20",
    competency: "Thực hiện phép cộng, trừ qua 10 và giải toán thêm bớt, nhiều hơn, ít hơn",
    lessons: [
      "Bài 9: Phép cộng (qua 10) trong phạm vi 20",
      "Bài 10: Bảng cộng (qua 10)",
      "Bài 11: Bài toán về thêm, bớt một số đơn vị",
      "Bài 12: Luyện tập chung",
      "Bài 13: Phép trừ (qua 10) trong phạm vi 20",
      "Bài 14: Bảng trừ (qua 10)",
      "Bài 15: Bài toán về nhiều hơn, ít hơn một số đơn vị",
      "Bài 16: Luyện tập chung",
      "Bài 17: Ôn tập chuyên đề phép cộng (qua 10)",
      "Bài 18: Ôn tập chuyên đề phép trừ (qua 10)",
      "Bài 19: Kiểm tra Chủ đề 2",
    ],
    lessonSlugs: [
      "level-2-bai-9-phep-cong-qua-10-trong-pham-vi-20",
      "level-2-bai-10-bang-cong-qua-10",
      "level-2-bai-11-bai-toan-ve-them-bot-mot-so-don-vi",
      "level-2-bai-12-luyen-tap-chung",
      "level-2-bai-13-phep-tru-qua-10-trong-pham-vi-20",
      "level-2-bai-14-bang-tru-qua-10",
      "level-2-bai-15-bai-toan-ve-nhieu-hon-it-hon-mot-so-don-vi",
      "level-2-bai-16-luyen-tap-chung",
      "level-2-bai-17-on-tap-chuyen-de-phep-cong-qua-10",
      "level-2-bai-18-on-tap-chuyen-de-phep-tru-qua-10",
      "level-2-bai-19-kiem-tra-chu-de-2",
    ],
    completed: 0,
    total: 11,
    color: "#f43f5e",
    icon: "plus",
  },
  {
    id: 3,
    semester: 1,
    title: "Chủ đề 3: Làm quen với khối lượng, dung tích",
    shortTitle: "Khối lượng & dung tích",
    competency: "Nhận biết, đọc viết, so sánh và tính toán với đơn vị kg và lít",
    lessons: [
      "Bài 20: Ki-lô-gam",
      "Bài 21: Lít",
      "Bài 22: Thực hành và trải nghiệm với các đơn vị ki-lô-gam, lít",
      "Bài 23: Luyện tập chung",
      "Bài 24: Luyện tập thêm về Khối lượng và Dung tích",
      "Bài 25: Kiểm tra Chủ đề 3",
    ],
    lessonSlugs: [
      "level-3-bai-20-ki-lo-gam",
      "level-3-bai-21-lit",
      "level-3-bai-22-thuc-hanh-va-trai-nghiem-voi-cac-don-vi-ki-lo-gam-lit",
      "level-3-bai-23-luyen-tap-chung",
      "level-3-bai-24-luyen-tap-them-ve-khoi-luong-va-dung-tich",
      "level-3-bai-25-kiem-tra-chu-de-3",
    ],
    completed: 0,
    total: 6,
    color: "#f59e0b",
    icon: "abacus",
  },
  {
    id: 4,
    semester: 1,
    title: "Chủ đề 4: Phép cộng, phép trừ (có nhớ) trong phạm vi 100",
    shortTitle: "Cộng, trừ có nhớ ≤ 100",
    competency: "Tính toán và giải toán có nhớ trong phạm vi 100",
    lessons: [
      "Bài 26: Phép cộng (có nhớ) số có hai chữ số với số có một chữ số",
      "Bài 27: Phép cộng (có nhớ) số có hai chữ số với số có hai chữ số",
      "Bài 28: Luyện tập chung",
      "Bài 29: Phép trừ (có nhớ) số có hai chữ số cho số có một chữ số",
      "Bài 30: Phép trừ (có nhớ) số có hai chữ số cho số có hai chữ số",
      "Bài 31: Luyện tập chung",
      "Bài 32: Ôn tập phép cộng có nhớ",
      "Bài 33: Ôn tập phép trừ có nhớ",
      "Bài 34: Kiểm tra Giữa Học kì 1",
    ],
    lessonSlugs: [
      "level-4-bai-26-phep-cong-co-nho-so-co-hai-chu-so-voi-so-co-mot-chu-so",
      "level-4-bai-27-phep-cong-co-nho-so-co-hai-chu-so-voi-so-co-hai-chu-so",
      "level-4-bai-28-luyen-tap-chung",
      "level-4-bai-29-phep-tru-co-nho-so-co-hai-chu-so-cho-so-co-mot-chu-so",
      "level-4-bai-30-phep-tru-co-nho-so-co-hai-chu-so-cho-so-co-hai-chu-so",
      "level-4-bai-31-luyen-tap-chung",
      "level-4-bai-32-on-tap-phep-cong-co-nho",
      "level-4-bai-33-on-tap-phep-tru-co-nho",
      "level-4-bai-34-kiem-tra-giua-hoc-ki-1",
    ],
    completed: 0,
    total: 9,
    color: "#8b5cf6",
    icon: "math",
  },
  {
    id: 5,
    semester: 1,
    title: "Chủ đề 5: Làm quen với hình phẳng",
    shortTitle: "Hình phẳng",
    competency: "Nhận biết điểm, đoạn thẳng, đường cong, đường gấp khúc và hình tứ giác",
    lessons: [
      "Bài 35: Điểm, đoạn thẳng, đường thẳng, đường cong, ba điểm thẳng hàng",
      "Bài 36: Đường gấp khúc. Hình tứ giác",
      "Bài 37: Thực hành gấp, cắt, ghép, xếp hình. Vẽ đoạn thẳng",
      "Bài 38: Luyện tập chung",
      "Bài 39: Kiểm tra Chủ đề 5",
    ],
    lessonSlugs: [
      "level-5-bai-35-iem-doan-thang-duong-thang-duong-cong-ba-diem-thang-hang",
      "level-5-bai-36-uong-gap-khuc-hinh-tu-giac",
      "level-5-bai-37-thuc-hanh-gap-cat-ghep-xep-hinh-ve-doan-thang",
      "level-5-bai-38-luyen-tap-chung",
      "level-5-bai-39-kiem-tra-chu-de-5",
    ],
    completed: 0,
    total: 5,
    color: "#06b6d4",
    icon: "shapes",
  },
  {
    id: 6,
    semester: 1,
    title: "Chủ đề 6: Ngày – giờ, giờ – phút, ngày – tháng",
    shortTitle: "Ngày, giờ, tháng",
    competency: "Xem đồng hồ, xem lịch ngày tháng và tính khoảng thời gian",
    lessons: [
      "Bài 40: Ngày - giờ, giờ - phút",
      "Bài 41: Ngày - tháng",
      "Bài 42: Thực hành và trải nghiệm xem đồng hồ, xem lịch",
      "Bài 43: Luyện tập chung",
      "Bài 44: Kiểm tra Chủ đề 6",
    ],
    lessonSlugs: [
      "level-6-bai-40-ngay-gio-gio-phut",
      "level-6-bai-41-ngay-thang",
      "level-6-bai-42-thuc-hanh-va-trai-nghiem-xem-dong-ho-xem-lich",
      "level-6-bai-43-luyen-tap-chung",
      "level-6-bai-44-kiem-tra-chu-de-6",
    ],
    completed: 0,
    total: 5,
    color: "#eab308",
    icon: "clock",
  },
  {
    id: 7,
    semester: 1,
    title: "Chủ đề 7: Ôn tập Học kì 1",
    shortTitle: "Ôn tập Học kì 1",
    competency: "Tổng hợp kiến thức số học, hình phẳng và đo lường Học kì 1",
    lessons: [
      "Bài 45: Ôn tập phép cộng, phép trừ trong phạm vi 20, 100",
      "Bài 46: Ôn tập hình phẳng",
      "Bài 47: Ôn tập đo lường",
      "Bài 48: Ôn tập chung",
      "Bài 49: Luyện tập tổng hợp Học kì 1",
      "Bài 50: Kiểm tra Cuối Học kì 1",
    ],
    lessonSlugs: [
      "level-7-bai-45-on-tap-phep-cong-phep-tru-trong-pham-vi-20-100",
      "level-7-bai-46-on-tap-hinh-phang",
      "level-7-bai-47-on-tap-do-luong",
      "level-7-bai-48-on-tap-chung",
      "level-7-bai-49-luyen-tap-tong-hop-hoc-ki-1",
      "level-7-bai-50-kiem-tra-cuoi-hoc-ki-1",
    ],
    completed: 0,
    total: 6,
    color: "#10b981",
    icon: "target",
  },
  {
    id: 8,
    semester: 2,
    title: "Chủ đề 8: Phép nhân, phép chia",
    shortTitle: "Phép nhân, phép chia",
    competency: "Hiểu thừa số, tích, số bị chia, thương và thuộc bảng nhân, chia 2 và 5",
    lessons: [
      "Bài 51: Phép nhân",
      "Bài 52: Thừa số, tích",
      "Bài 53: Bảng nhân 2",
      "Bài 54: Bảng nhân 5",
      "Bài 55: Phép chia",
      "Bài 56: Số bị chia, số chia, thương",
      "Bài 57: Bảng chia 2",
      "Bài 58: Bảng chia 5",
      "Bài 59: Luyện tập chung",
      "Bài 60: Luyện tập Bảng nhân, bảng chia 2",
      "Bài 61: Luyện tập Bảng nhân, bảng chia 5",
      "Bài 62: Kiểm tra Chủ đề 8",
    ],
    lessonSlugs: [
      "level-8-bai-51-phep-nhan",
      "level-8-bai-52-thua-so-tich",
      "level-8-bai-53-bang-nhan-2",
      "level-8-bai-54-bang-nhan-5",
      "level-8-bai-55-phep-chia",
      "level-8-bai-56-so-bi-chia-so-chia-thuong",
      "level-8-bai-57-bang-chia-2",
      "level-8-bai-58-bang-chia-5",
      "level-8-bai-59-luyen-tap-chung",
      "level-8-bai-60-luyen-tap-bang-nhan-bang-chia-2",
      "level-8-bai-61-luyen-tap-bang-nhan-bang-chia-5",
      "level-8-bai-62-kiem-tra-chu-de-8",
    ],
    completed: 0,
    total: 12,
    color: "#6366f1",
    icon: "math",
  },
  {
    id: 9,
    semester: 2,
    title: "Chủ đề 9: Làm quen với hình khối",
    shortTitle: "Hình khối",
    competency: "Nhận dạng và phân biệt đồ vật có dạng khối trụ, khối cầu",
    lessons: [
      "Bài 63: Khối trụ, khối cầu",
      "Bài 64: Luyện tập chung",
      "Bài 65: Thực hành và kiểm tra về Hình khối",
    ],
    lessonSlugs: [
      "level-9-bai-63-khoi-tru-khoi-cau",
      "level-9-bai-64-luyen-tap-chung",
      "level-9-bai-65-thuc-hanh-va-kiem-tra-ve-hinh-khoi",
    ],
    completed: 0,
    total: 3,
    color: "#14b8a6",
    icon: "shapes",
  },
  {
    id: 10,
    semester: 2,
    title: "Chủ đề 10: Các số trong phạm vi 1 000",
    shortTitle: "Các số đến 1 000",
    competency: "Đọc, viết, phân tích trăm-chục-đơn vị và so sánh số đến 1000",
    lessons: [
      "Bài 66: Đơn vị, chục, trăm, nghìn",
      "Bài 67: Các số tròn trăm, tròn chục",
      "Bài 68: So sánh các số tròn trăm, tròn chục",
      "Bài 69: Số có ba chữ số",
      "Bài 70: Viết số thành tổng các trăm, chục, đơn vị",
      "Bài 71: So sánh các số có ba chữ số",
      "Bài 72: Luyện tập chung",
      "Bài 73: Ôn tập chuyên đề Các số có ba chữ số",
      "Bài 74: Kiểm tra Chủ đề 10",
    ],
    lessonSlugs: [
      "level-10-bai-66-on-vi-chuc-tram-nghin",
      "level-10-bai-67-cac-so-tron-tram-tron-chuc",
      "level-10-bai-68-so-sanh-cac-so-tron-tram-tron-chuc",
      "level-10-bai-69-so-co-ba-chu-so",
      "level-10-bai-70-viet-so-thanh-tong-cac-tram-chuc-don-vi",
      "level-10-bai-71-so-sanh-cac-so-co-ba-chu-so",
      "level-10-bai-72-luyen-tap-chung",
      "level-10-bai-73-on-tap-chuyen-de-cac-so-co-ba-chu-so",
      "level-10-bai-74-kiem-tra-chu-de-10",
    ],
    completed: 0,
    total: 9,
    color: "#3b82f6",
    icon: "numbers",
  },
  {
    id: 11,
    semester: 2,
    title: "Chủ đề 11: Độ dài và đơn vị đo độ dài. Tiền Việt Nam",
    shortTitle: "Độ dài & Tiền Việt Nam",
    competency: "Đo, đổi đơn vị dm, m, km và nhận biết, tính toán với tiền Việt Nam",
    lessons: [
      "Bài 75: Đề-xi-mét. Mét. Ki-lô-mét",
      "Bài 76: Giới thiệu tiền Việt Nam",
      "Bài 77: Thực hành và trải nghiệm đo độ dài",
      "Bài 78: Luyện tập chung",
      "Bài 79: Luyện tập thêm về Tiền Việt Nam",
      "Bài 80: Kiểm tra Giữa Học kì 2",
    ],
    lessonSlugs: [
      "level-11-bai-75-e-xi-met-met-ki-lo-met",
      "level-11-bai-76-gioi-thieu-tien-viet-nam",
      "level-11-bai-77-thuc-hanh-va-trai-nghiem-do-do-dai",
      "level-11-bai-78-luyen-tap-chung",
      "level-11-bai-79-luyen-tap-them-ve-tien-viet-nam",
      "level-11-bai-80-kiem-tra-giua-hoc-ki-2",
    ],
    completed: 0,
    total: 6,
    color: "#f97316",
    icon: "abacus",
  },
  {
    id: 12,
    semester: 2,
    title: "Chủ đề 12: Phép cộng, phép trừ trong phạm vi 1 000",
    shortTitle: "Cộng, trừ ≤ 1 000",
    competency: "Đặt tính, tính nhẩm cộng trừ có nhớ và không nhớ trong phạm vi 1000",
    lessons: [
      "Bài 81: Phép cộng (không nhớ) trong phạm vi 1000",
      "Bài 82: Phép cộng (có nhớ) trong phạm vi 1000",
      "Bài 83: Phép trừ (không nhớ) trong phạm vi 1000",
      "Bài 84: Phép trừ (có nhớ) trong phạm vi 1000",
      "Bài 85: Luyện tập chung",
      "Bài 86: Ôn tập Phép cộng, trừ phạm vi 1000",
      "Bài 87: Kiểm tra Chủ đề 12",
    ],
    lessonSlugs: [
      "level-12-bai-81-phep-cong-khong-nho-trong-pham-vi-1000",
      "level-12-bai-82-phep-cong-co-nho-trong-pham-vi-1000",
      "level-12-bai-83-phep-tru-khong-nho-trong-pham-vi-1000",
      "level-12-bai-84-phep-tru-co-nho-trong-pham-vi-1000",
      "level-12-bai-85-luyen-tap-chung",
      "level-12-bai-86-on-tap-phep-cong-tru-pham-vi-1000",
      "level-12-bai-87-kiem-tra-chu-de-12",
    ],
    completed: 0,
    total: 7,
    color: "#a855f7",
    icon: "plus",
  },
  {
    id: 13,
    semester: 2,
    title: "Chủ đề 13: Làm quen với yếu tố thống kê, xác suất",
    shortTitle: "Thống kê & xác suất",
    competency: "Thu thập, phân loại, đọc biểu đồ tranh và đánh giá chắc chắn/có thể/không thể",
    lessons: [
      "Bài 88: Thu thập, phân loại, kiểm đếm số liệu",
      "Bài 89: Biểu đồ tranh",
      "Bài 90: Chắc chắn, có thể, không thể",
      "Bài 91: Thực hành và trải nghiệm thu thập, phân loại, kiểm đếm số liệu",
      "Bài 92: Kiểm tra Chủ đề 13",
    ],
    lessonSlugs: [
      "level-13-bai-88-thu-thap-phan-loai-kiem-dem-so-lieu",
      "level-13-bai-89-bieu-do-tranh",
      "level-13-bai-90-chac-chan-co-the-khong-the",
      "level-13-bai-91-thuc-hanh-va-trai-nghiem-thu-thap-phan-loai-kiem-dem-so-lieu",
      "level-13-bai-92-kiem-tra-chu-de-13",
    ],
    completed: 0,
    total: 5,
    color: "#0ea5e9",
    icon: "target",
  },
  {
    id: 14,
    semester: 2,
    title: "Chủ đề 14: Ôn tập cuối năm",
    shortTitle: "Ôn tập cuối năm",
    competency: "Tổng hợp toàn bộ kiến thức Toán lớp 2 và đánh giá năng lực cuối năm",
    lessons: [
      "Bài 93: Ôn tập các số trong phạm vi 1000",
      "Bài 94: Ôn tập phép cộng, phép trừ trong phạm vi 100",
      "Bài 95: Ôn tập phép cộng, phép trừ trong phạm vi 1000",
      "Bài 96: Ôn tập phép nhân, phép chia",
      "Bài 97: Ôn tập hình học",
      "Bài 98: Ôn tập đo lường",
      "Bài 99: Ôn tập kiểm đếm số liệu và lựa chọn khả năng",
      "Bài 100: Ôn tập chung và Đánh giá năng lực cuối năm",
    ],
    lessonSlugs: [
      "level-14-bai-93-on-tap-cac-so-trong-pham-vi-1000",
      "level-14-bai-94-on-tap-phep-cong-phep-tru-trong-pham-vi-100",
      "level-14-bai-95-on-tap-phep-cong-phep-tru-trong-pham-vi-1000",
      "level-14-bai-96-on-tap-phep-nhan-phep-chia",
      "level-14-bai-97-on-tap-hinh-hoc",
      "level-14-bai-98-on-tap-do-luong",
      "level-14-bai-99-on-tap-kiem-dem-so-lieu-va-lua-chon-kha-nang",
      "level-14-bai-100-on-tap-chung-va-anh-gia-nang-luc-cuoi-nam",
    ],
    completed: 0,
    total: 8,
    color: "#22c55e",
    icon: "sparkles",
  },
];

export const curriculumLessonTitles = curriculum.flatMap((level) => level.lessons);

export function lessonForMapPad(lessonNumber: number) {
  const requested = Number.isFinite(lessonNumber) ? Math.round(lessonNumber) : 1;
  const target = Math.max(1, Math.min(curriculumLessonTitles.length, requested));
  let start = 0;

  for (const levelMeta of curriculum) {
    const end = start + levelMeta.lessons.length;
    if (target <= end) {
      const lessonIndex = target - start - 1;
      return {
        level: levelMeta.id,
        levelMeta,
        lessonIndex,
        lessonTitle: levelMeta.lessons[lessonIndex],
      };
    }
    start = end;
  }

  const levelMeta = curriculum[curriculum.length - 1] ?? curriculum[0];
  if (!levelMeta) throw new Error("Curriculum is empty");
  const lessonIndex = Math.max(0, levelMeta.lessons.length - 1);
  return { level: levelMeta.id, levelMeta, lessonIndex, lessonTitle: levelMeta.lessons[lessonIndex] };
}

export function advanceCurriculumProgress(
  placement: PlacementResult,
  completedLevelId: number,
  completedLessonIndex: number,
  lessonsToAdvance = 1,
): PlacementResult | null {
  const currentLevelIndex = curriculum.findIndex((level) => level.id === placement.level);
  const completedLevelIndex = curriculum.findIndex((level) => level.id === completedLevelId);
  if (
    currentLevelIndex < 0
    || completedLevelIndex < 0
    || !Number.isInteger(placement.lessonIndex)
    || placement.lessonIndex < 0
    || !Number.isInteger(completedLessonIndex)
    || completedLessonIndex < 0
    || completedLessonIndex >= curriculum[completedLevelIndex].lessons.length
    || !Number.isInteger(lessonsToAdvance)
    || lessonsToAdvance < 1
  ) {
    return null;
  }

  const currentLevel = curriculum[currentLevelIndex];
  if (placement.lessonIndex > currentLevel.lessons.length) return null;
  const lessonOffset = (levelIndex: number, lessonIndex: number) =>
    curriculum.slice(0, levelIndex).reduce((sum, level) => sum + level.lessons.length, 0) + lessonIndex;
  const currentOffset = lessonOffset(currentLevelIndex, placement.lessonIndex);
  const completedOffset = lessonOffset(completedLevelIndex, completedLessonIndex);
  if (completedOffset !== currentOffset) return null;

  const nextOffset = Math.min(curriculumLessonTitles.length, currentOffset + lessonsToAdvance);
  let start = 0;
  for (const levelMeta of curriculum) {
    const end = start + levelMeta.lessons.length;
    if (nextOffset < end) {
      return { ...placement, level: levelMeta.id, lessonIndex: nextOffset - start };
    }
    start = end;
  }

  const lastLevel = curriculum[curriculum.length - 1];
  return lastLevel
    ? { ...placement, level: lastLevel.id, lessonIndex: lastLevel.lessons.length }
    : null;
}

export const questions: QuizQuestion[] = [
  {
    id: 2,
    phase: "normal",
    difficulty: "A",
    skill: "So sánh",
    prompt: "Điền dấu thích hợp: 7  ☐  5",
    options: [">", "<", "=", "+"],
    correctAnswer: ">",
    explanation: "7 lớn hơn 5 nên ta điền dấu >.",
  },
  {
    id: 3,
    phase: "normal",
    difficulty: "A",
    skill: "Thứ tự số",
    prompt: "Số nào đứng ngay sau số 8?",
    options: ["6", "7", "9", "10"],
    correctAnswer: "9",
    explanation: "Dãy số tăng dần là 7, 8, 9 nên số sau 8 là 9.",
  },
  {
    id: 4,
    phase: "normal",
    difficulty: "B",
    skill: "Cơ bản",
    prompt: "3 + 2 bằng bao nhiêu?",
    options: ["4", "5", "6", "7"],
    correctAnswer: "5",
    explanation: "Có 3 quả táo, thêm 2 quả nên có tất cả 5 quả.",
  },
  {
    id: 5,
    phase: "normal",
    difficulty: "B",
    skill: "Cơ bản",
    prompt: "8 − 3 bằng bao nhiêu?",
    options: ["4", "5", "6", "7"],
    correctAnswer: "5",
    explanation: "Từ 8 bớt đi 3, ta còn 5.",
  },
  {
    id: 6,
    phase: "normal",
    difficulty: "B",
    skill: "Vận dụng",
    prompt: "Điền số còn thiếu: 4 + ☐ = 9",
    options: ["3", "4", "5", "6"],
    correctAnswer: "5",
    explanation: "Vì 9 − 4 = 5 nên số cần điền là 5.",
  },
  {
    id: 7,
    phase: "challenge",
    difficulty: "B",
    skill: "Giải quyết vấn đề",
    prompt: "Lan có 3 viên bi, mẹ cho thêm 4 viên. Lan có tất cả bao nhiêu viên bi?",
    options: ["6 viên", "7 viên", "8 viên", "9 viên"],
    correctAnswer: "7 viên",
    explanation: "Ta thực hiện phép cộng 3 + 4 = 7 viên bi.",
  },
  {
    id: 8,
    phase: "challenge",
    difficulty: "C",
    skill: "Vận dụng",
    prompt: "10 − ☐ = 4. Số thích hợp là số nào?",
    options: ["4", "5", "6", "7"],
    correctAnswer: "6",
    explanation: "Vì 10 − 6 = 4 nên số cần điền là 6.",
  },
  {
    id: 9,
    phase: "challenge",
    difficulty: "D",
    skill: "Tìm quy luật",
    prompt: "Chọn số tiếp theo của dãy: 2, 4, 6, ☐",
    options: ["7", "8", "9", "10"],
    correctAnswer: "8",
    explanation: "Mỗi số tăng thêm 2: 2, 4, 6, 8.",
  },
  {
    id: 10,
    phase: "challenge",
    difficulty: "D",
    skill: "Bài toán ngược",
    prompt: "Hoa có một số nhãn vở. Mẹ cho thêm 3 chiếc thì Hoa có 8 chiếc. Ban đầu Hoa có bao nhiêu nhãn vở?",
    options: ["3 chiếc", "4 chiếc", "5 chiếc", "6 chiếc"],
    correctAnswer: "5 chiếc",
    explanation: "Số nhãn vở ban đầu là 8 − 3 = 5 chiếc.",
  },
  {
    id: 11,
    phase: "challenge",
    difficulty: "E",
    skill: "Suy luận logic bắc cầu",
    prompt: "An có ít hơn Bình 3 viên bi, Bình có ít hơn Minh 2 viên bi. Biết An có 4 viên bi. Hỏi Minh có bao nhiêu viên bi?",
    options: ["7 viên", "8 viên", "9 viên", "10 viên"],
    correctAnswer: "9 viên",
    explanation: "Bình có: 4 + 3 = 7 viên bi. Minh có: 7 + 2 = 9 viên bi.",
  },
];

export const DIFFICULTY_RANK: Record<Difficulty, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
};

/**
 * Chuẩn hóa độ khó thực tế của câu hỏi để tránh gán nhầm câu đơn giản thành Level E
 * hoặc câu suy luận nhiều bước thành Level A/B.
 */
export function calibrateQuestionDifficulty(question: QuizQuestion): Difficulty {
  const prompt = (question.prompt || "").trim();
  const skill = (question.skill || "").toLowerCase();
  const text = `${skill} ${prompt}`.toLowerCase();
  const current: Difficulty = (question.difficulty && DIFFICULTY_RANK[question.difficulty]) ? question.difficulty : "B";

  // 1. Dạng nâng cao thực sự (D hoặc E)
  const isDoubleInequality =
    prompt.includes("> ... >") ||
    prompt.includes("< ... <") ||
    (prompt.includes(">") && prompt.includes("☐") && /[+\-−]/.test(prompt));
  const isTransitiveLogic =
    text.includes("bắc cầu") ||
    /ít hơn.*ít hơn|nhiều hơn.*nhiều hơn|ít hơn.*nhiều hơn|nhiều hơn.*ít hơn/.test(text) ||
    /chữ số khác nhau|lập số|tính cả|thừa \d+ ghế|năm nữa|tuần liền sau|tuần liền trước|vô số|ngược từ cuối/.test(text);

  if (isDoubleInequality || isTransitiveLogic) {
    return DIFFICULTY_RANK[current] >= 4 ? current : "D";
  }

  const isTwoStepOrTrap =
    text.includes("hai bước") ||
    text.includes("bẫy") ||
    text.includes("dữ kiện thừa") ||
    /\d+\s*\+\s*\d+\s*\+\s*(?:\.\.\.|☐)/.test(prompt) ||
    /(sau đó|rồi lại|lên xe.*xuống xe|buổi sáng.*buổi chiều|tặng em.*tặng bạn|bán.*biếu)/.test(text);

  if (isTwoStepOrTrap) {
    return DIFFICULTY_RANK[current] >= 4 ? current : "D";
  }

  // 2. Dạng đơn giản tuyệt đối không bao giờ là D hoặc E
  const isBasicClock = (/kim ngắn/.test(text) && /kim dài/.test(text)) || skill.includes("xem đồng hồ đúng") || skill.includes("xem giờ đúng");
  const isReadNumber = /^số\s*\d+\s*đọc là/i.test(prompt) || /^\d+\s*đọc là/i.test(prompt) || /^số\s+.+\s+viết thế nào/i.test(prompt);
  const isSimpleCompareTwoNums = /^(?:điền dấu[^:]*:\s*)?\d+\s*[☐\.]+\s*\d+\s*$/i.test(prompt);
  const isCountSimple = /có tất cả bao nhiêu (quả|chấm tròn|con vật|bông hoa)/.test(text) && !text.includes("hơn");

  if (isBasicClock || isReadNumber || isSimpleCompareTwoNums || isCountSimple) {
    return current === "A" || current === "B" ? current : "A";
  }

  // Phép tính 1 bước trực tiếp: "3 + 4 = ?", "Tính: 8 - 3 = ?"
  const simpleExprMatch = prompt.match(/^(?:tính:\s*)?(\d+)\s*([+\-−])\s*(\d+)\s*(?:=\s*\?|\s+bằng bao nhiêu\??|\s*=\s*\.\.\.)?$/i);
  if (simpleExprMatch) {
    const n1 = Number(simpleExprMatch[1]);
    const n2 = Number(simpleExprMatch[3]);
    if (n1 <= 10 && n2 <= 10 && n1 + n2 <= 10) {
      return "B";
    }
    if (n1 <= 100 && n2 <= 100) {
      return DIFFICULTY_RANK[current] > 3 ? "C" : (current === "A" ? "B" : current);
    }
  }

  // Điền số thiếu 1 phép tính: "☐ − 3 = 6. Số ban đầu là?", "4 + ☐ = 9", "10 - ☐ = 4"
  const missingOneOpMatch = prompt.match(/^(?:điền số[^:]*:\s*)?(?:(\d+)\s*([+\-−])\s*(?:☐|\.\.\.)|(?:☐|\.\.\.)\s*([+\-−])\s*(\d+))\s*=\s*(\d+)/i);
  if (missingOneOpMatch) {
    const nums = [missingOneOpMatch[1], missingOneOpMatch[4], missingOneOpMatch[5]]
      .filter(Boolean)
      .map(Number);
    const maxNum = Math.max(...nums);
    const isLeftBlankSub = Boolean(missingOneOpMatch[3] && missingOneOpMatch[4]);
    if (maxNum <= 10) {
      return isLeftBlankSub ? "C" : "B";
    }
    if (maxNum <= 100) {
      return "C";
    }
  }

  if (/^số liền (trước|sau) (của )?(số )?\d+ là/i.test(prompt)) {
    const m = prompt.match(/\d+/);
    const n = m ? Number(m[0]) : 10;
    return n <= 20 ? "B" : "C";
  }

  if (/^(tìm )?số (lớn|bé) nhất trong/i.test(prompt) && !text.includes("khác nhau")) {
    return DIFFICULTY_RANK[current] >= 3 ? "B" : current;
  }

  return current;
}

/**
 * Sắp xếp bộ câu hỏi theo độ khó tăng dần (A -> B -> C -> D -> E),
 * đồng bộ phase ("normal" ở nửa đầu, "challenge" ở nửa sau) và đánh lại id.
 */
export function finalizeQuizSequence(list: QuizQuestion[], targetCount?: number): QuizQuestion[] {
  const sliced = typeof targetCount === "number" ? list.slice(0, targetCount) : [...list];
  if (sliced.length === 0) return [];
  const normalCount = Math.ceil(sliced.length / 2);

  const calibrated = sliced.map((q, origIdx) => ({
    question: {
      ...q,
      difficulty: calibrateQuestionDifficulty(q),
    },
    origIdx,
  }));

  calibrated.sort((a, b) => {
    const rankDiff = DIFFICULTY_RANK[a.question.difficulty] - DIFFICULTY_RANK[b.question.difficulty];
    return rankDiff !== 0 ? rankDiff : a.origIdx - b.origIdx;
  });

  return calibrated.map(({ question }, index) => ({
    ...question,
    id: index + 1,
    phase: index < normalCount ? "normal" : "challenge",
  }));
}

export const difficultyMeta: Record<Difficulty, { name: string; stars: number; color: string }> = {
  A: { name: "Nhận biết", stars: 1, color: "#22c55e" },
  B: { name: "Cơ bản", stars: 2, color: "#84cc16" },
  C: { name: "Vận dụng", stars: 3, color: "#f59e0b" },
  D: { name: "Giải quyết vấn đề", stars: 4, color: "#f97316" },
  E: { name: "Thử thách", stars: 5, color: "#ec4899" },
};

export type DefaultLessonRecord = {
  id: number;
  slug: string;
  curriculumLevel: number;
  title: string;
  topic: string;
  competency: string;
  questionCount: number;
};

export function slugifyTitle(value: string | undefined | null): string {
  const source = value ?? "bai-hoc";
  const slug = source
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return slug || "bai-hoc";
}

export function lessonSlugFor(level: CurriculumLevel, lessonIndex: number): string {
  const safeIndex = Math.max(0, Math.min(level.lessons.length - 1, lessonIndex));
  return level.lessonSlugs?.[safeIndex] ?? `level-${level.id}-${slugifyTitle(level.lessons[safeIndex])}`;
}

export function getDefaultLessons(): DefaultLessonRecord[] {
  let id = 1;
  const list: DefaultLessonRecord[] = [];
  for (const level of curriculum) {
    level.lessons.forEach((title, index) => {
      list.push({
        id: id++,
        slug: level.lessonSlugs?.[index] ?? `level-${level.id}-${slugifyTitle(title)}`,
        curriculumLevel: level.id,
        title,
        topic: title,
        competency: level.competency,
        questionCount: 10,
      });
    });
  }
  return list;
}

