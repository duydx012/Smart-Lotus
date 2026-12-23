import "server-only";

import { fetchParsedAIChat } from "./ai-api";
import type { CourseMiniTestQuestion, GeneratedLessonContent } from "./course-lesson-types";
import { questions as bankQuestions } from "./learning-data";
import { GDPT_MATH_STANDARDS } from "./rag-service";

export type GenerateLessonInput = {
  lessonNumber: number;
  title: string;
  curriculumLevel: number;
  privateDocName?: string | null;
  privateDocText?: string | null;
  publicDocNotes?: string | null;
};

export type GenerateLessonOutput = {
  source: "ai" | "smart-fallback";
  lessonContent: GeneratedLessonContent;
  miniTest: CourseMiniTestQuestion[];
};

function sanitizeStringArray(raw: unknown, max = 5): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, max);
}

function normalizeAiPayload(
  raw: Record<string, unknown>,
  privateDocName?: string | null,
): { lessonContent: GeneratedLessonContent; miniTest: CourseMiniTestQuestion[] } | null {
  const lcRaw = raw.lessonContent && typeof raw.lessonContent === "object"
    ? (raw.lessonContent as Record<string, unknown>)
    : raw;

  const summary = typeof lcRaw.summary === "string" ? lcRaw.summary.trim() : "";
  const objectives = sanitizeStringArray(lcRaw.objectives, 4);
  const keyTakeaways = sanitizeStringArray(lcRaw.keyTakeaways, 5);

  const sections: GeneratedLessonContent["sections"] = [];
  if (Array.isArray(lcRaw.sections)) {
    for (const s of lcRaw.sections) {
      if (!s || typeof s !== "object") continue;
      const obj = s as Record<string, unknown>;
      const heading = typeof obj.heading === "string" ? obj.heading.trim() : "";
      const body = typeof obj.body === "string" ? obj.body.trim() : "";
      const example = typeof obj.example === "string" && obj.example.trim() ? obj.example.trim() : undefined;
      if (heading && body) {
        sections.push({ heading, body, example });
      }
    }
  }

  const miniTest: CourseMiniTestQuestion[] = [];
  const rawTest = Array.isArray(raw.miniTest) ? raw.miniTest : [];
  rawTest.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const q = item as Record<string, unknown>;
    const prompt = typeof q.prompt === "string" ? q.prompt.trim() : "";
    const options = Array.isArray(q.options)
      ? q.options.filter((o): o is string => typeof o === "string" && o.trim().length > 0).map((o) => o.trim())
      : [];
    const correctAnswer = typeof q.correctAnswer === "string" ? q.correctAnswer.trim() : "";
    const explanation = typeof q.explanation === "string" && q.explanation.trim()
      ? q.explanation.trim()
      : `Đáp án chính xác là "${correctAnswer}".`;

    if (prompt && options.length >= 2 && correctAnswer && options.includes(correctAnswer)) {
      miniTest.push({
        id: idx + 1,
        prompt,
        options: options.slice(0, 4),
        correctAnswer,
        explanation,
      });
    }
  });

  if (!summary || sections.length === 0 || miniTest.length === 0) {
    return null;
  }

  return {
    lessonContent: {
      summary,
      objectives: objectives.length > 0 ? objectives : ["Nắm vững kiến thức trọng tâm của bài học."],
      sections,
      keyTakeaways: keyTakeaways.length > 0 ? keyTakeaways : ["Ôn lại các ví dụ và hoàn thành bài test nhỏ cuối bài."],
      generatedFromPrivateDoc: privateDocName || undefined,
    },
    miniTest,
  };
}

function buildFallbackFromPrivateDoc(input: GenerateLessonInput): GenerateLessonOutput {
  const cleanText = (input.privateDocText || "").trim();
  const paragraphs = cleanText
    .split(/\r?\n\s*\r?\n|\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 8);

  const level = Math.max(1, Math.min(6, input.curriculumLevel || 1));
  const title = input.title.trim() || `Bài ${input.lessonNumber}`;
  const docLabel = input.privateDocName?.trim() || "Tài liệu nguồn giáo viên";

  let sections: GeneratedLessonContent["sections"] = [];
  let summary = `Bài học "${title}" giúp học sinh nắm vững những kiến thức cốt lõi được tổng hợp và biên soạn có hệ thống từ tài liệu hướng dẫn.`;
  let keyTakeaways = [
    `Hiểu rõ khái niệm trọng tâm trong ${title}.`,
    "Biết vận dụng kiến thức vừa học để trả lời câu hỏi kiểm tra nhanh.",
  ];

  if (paragraphs.length > 0) {
    summary = `Bài học "${title}" tổng hợp trọng tâm từ nguồn tài liệu "${docLabel}", trình bày ngắn gọn dễ hiểu kèm ví dụ minh họa và bài test nhỏ cuối bài.`;
    const chunk1 = paragraphs.slice(0, Math.max(1, Math.ceil(paragraphs.length / 2))).join("\n\n");
    const chunk2 = paragraphs.slice(Math.ceil(paragraphs.length / 2)).join("\n\n");

    sections.push({
      heading: "1. Kiến thức trọng tâm",
      body: chunk1.slice(0, 1400),
    });

    if (chunk2) {
      sections.push({
        heading: "2. Mở rộng & Ví dụ áp dụng",
        body: chunk2.slice(0, 1400),
      });
    } else {
      sections.push({
        heading: "2. Hướng dẫn ghi nhớ & Thực hành",
        body: `Đọc kỹ nội dung ở phần 1, gạch chân các ý quan trọng về "${title}", sau đó hoàn thành bài kiểm tra ngắn ở cuối bài để tự đánh giá mức độ hiểu bài.`,
      });
    }

    keyTakeaways = paragraphs
      .filter((p) => p.length <= 140)
      .slice(0, 3);
    if (keyTakeaways.length === 0) {
      keyTakeaways = [paragraphs[0].slice(0, 120) + (paragraphs[0].length > 120 ? "..." : "")];
    }
  } else {
    sections = [
      {
        heading: `1. Giới thiệu về ${title}`,
        body: `Chủ đề "${title}" thuộc chương trình Lớp ${level}. Học sinh cần nắm chắc quy tắc cơ bản, đọc kỹ đề bài và thực hành từng bước cẩn thận.`,
        example: `Ví dụ minh họa: Xem xét kỹ từng yêu cầu trong bài "${title}" trước khi chọn đáp án.`,
      },
      {
        heading: "2. Phương pháp làm bài hiệu quả",
        body: "Bước 1: Đọc kỹ yêu cầu câu hỏi.\nBước 2: Xác định dữ kiện đề bài cho và kiến thức cần dùng.\nBước 3: Kiểm tra lại kết quả trước khi nộp bài test nhỏ cuối bài.",
      },
    ];
  }

  // Generate 4 mini-test questions grounded in private doc or grade level math bank
  const miniTest: CourseMiniTestQuestion[] = [];

  // Look for explicit Q&A or key facts inside privateDocText
  const factLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 16 && l.length <= 180 && !l.startsWith("#"));

  if (factLines.length >= 2) {
    // Question 1: Main topic comprehension
    miniTest.push({
      id: 1,
      prompt: `Nội dung trọng tâm của Bài ${input.lessonNumber} (${title}) là gì?`,
      options: [
        factLines[0].slice(0, 95),
        "Chỉ học thuộc lòng mà không cần hiểu bản chất",
        "Không liên quan đến chương trình đang học",
        "Bỏ qua phần ví dụ minh họa",
      ],
      correctAnswer: factLines[0].slice(0, 95),
      explanation: `Dựa trên kiến thức trọng tâm của bài "${title}": ${factLines[0]}`,
    });
  }

  // Fill remaining up to 4 questions from grade standards and curriculum bank
  const gradeExamples = GDPT_MATH_STANDARDS[Math.min(5, level)]?.standardExamples ?? [];
  for (let i = 0; i < gradeExamples.length && miniTest.length < 4; i++) {
    const ex = gradeExamples[(i + input.lessonNumber) % gradeExamples.length];
    if (ex && ex.options.length >= 2) {
      miniTest.push({
        id: miniTest.length + 1,
        prompt: ex.prompt,
        options: ex.options.slice(0, 4),
        correctAnswer: ex.correctAnswer,
        explanation: ex.explanation,
      });
    }
  }

  for (let i = 0; i < bankQuestions.length && miniTest.length < 4; i++) {
    const q = bankQuestions[(i + input.lessonNumber) % bankQuestions.length];
    if (q && q.options.length >= 2) {
      miniTest.push({
        id: miniTest.length + 1,
        prompt: q.prompt,
        options: q.options.slice(0, 4),
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
      });
    }
  }

  return {
    source: "smart-fallback",
    lessonContent: {
      summary,
      objectives: [
        `Hiểu được nội dung chính của Bài ${input.lessonNumber}: ${title}.`,
        "Hoàn thành bài test nhỏ cuối bài đạt từ 75% trở lên.",
      ],
      sections,
      keyTakeaways,
      generatedFromPrivateDoc: input.privateDocName || undefined,
    },
    miniTest,
  };
}

export async function generateCourseLessonPackage(input: GenerateLessonInput): Promise<GenerateLessonOutput> {
  const sourceExcerpt = (input.privateDocText || "").trim().slice(0, 6000);
  const level = Math.max(1, Math.min(6, input.curriculumLevel || 1));

  const systemPrompt = [
    "Bạn là chuyên gia sư phạm thiết kế bài giảng trực tuyến Smart Lotus.",
    "Nhiệm vụ: Từ TÀI LIỆU NGUỒN PRIVATE của giáo viên (học sinh KHÔNG thấy tài liệu gốc này), hãy biên soạn lại thành một BÀI HỌC hoàn chỉnh, rõ ràng, dễ hiểu cho học sinh kèm một BÀI TEST NHỎ (4 câu trắc nghiệm) ở cuối bài.",
    "BẮT BUỘC trả về JSON hợp lệ theo đúng cấu trúc:",
    "{",
    '  "lessonContent": {',
    '    "summary": "Tóm tắt bài học 2-3 câu bằng tiếng Việt có dấu",',
    '    "objectives": ["Mục tiêu 1", "Mục tiêu 2"],',
    '    "sections": [',
    '      { "heading": "1. ...", "body": "Giải thích chi tiết dễ hiểu...", "example": "Ví dụ minh họa cụ thể (nếu phù hợp)" }',
    "    ],",
    '    "keyTakeaways": ["Ghi nhớ 1", "Ghi nhớ 2"]',
    "  },",
    '  "miniTest": [',
    "    {",
    '      "prompt": "Câu hỏi kiểm tra nhanh bám sát nội dung bài...",',
    '      "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],',
    '      "correctAnswer": "Đáp án đúng (phải trùng khớp chính xác 1 phần tử trong options)",',
    '      "explanation": "Giải thích ngắn gọn vì sao đúng"',
    "    }",
    "  ]",
    "}",
    "Quy tắc: 100% tiếng Việt có dấu chuẩn mực. Tạo đúng 4 câu hỏi trong miniTest, mỗi câu 4 đáp án ngắn gọn, đúng kiến thức.",
  ].join("\n");

  const userPrompt = [
    `Bài số: ${input.lessonNumber}`,
    `Tên bài học: ${input.title}`,
    `Cấp độ / Lớp: Lớp ${level}`,
    input.privateDocName ? `Tên tài liệu private đính kèm: ${input.privateDocName}` : "",
    sourceExcerpt
      ? `\n--- NỘI DUNG TÀI LIỆU PRIVATE CỦA GIÁO VIÊN ---\n${sourceExcerpt}\n--- HẾT TÀI LIỆU ---`
      : "\n(Giáo viên chưa nhập văn bản chi tiết trong tài liệu private, hãy biên soạn bài học chuẩn theo Tên bài học và Cấp độ lớp ở trên.)",
    input.publicDocNotes ? `\nGhi chú tài liệu công khai: ${input.publicDocNotes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const aiJson = await fetchParsedAIChat(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      0.4,
      "json",
    );

    if (aiJson) {
      const normalized = normalizeAiPayload(aiJson, input.privateDocName);
      if (normalized) {
        return {
          source: "ai",
          ...normalized,
        };
      }
    }
  } catch (err) {
    console.warn("AI lesson generation error (using fallback):", err);
  }

  return buildFallbackFromPrivateDoc(input);
}
