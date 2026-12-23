import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { courseLessons } from "@/db/schema";
import { fetchParsedAIChat } from "@/lib/ai-api";
import { questions as bankQuestions } from "@/lib/learning-data";
import { GDPT_MATH_STANDARDS } from "@/lib/rag-service";
import { getAuthenticatedSupabaseUser, getOrCreateAppUser } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export type PracticeQuestion = {
  id: number;
  lessonId: number;
  lessonNumber: number;
  lessonTitle: string;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function POST(request: Request) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    await getOrCreateAppUser(authUser);

    const body = (await request.json().catch(() => ({}))) as {
      classroomId?: number;
      lessonIds?: number[];
      questionCount?: number;
    };

    const rawIds = Array.isArray(body.lessonIds)
      ? body.lessonIds.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0)
      : [];

    if (rawIds.length === 0) {
      return Response.json({ message: "Vui lòng chọn ít nhất 1 bài học để luyện tập" }, { status: 400 });
    }

    const questionCount = Math.max(3, Math.min(25, Math.round(Number(body.questionCount) || 10)));

    const conditions = [eq(courseLessons.isPublished, true), inArray(courseLessons.id, rawIds)];
    if (body.classroomId && Number.isSafeInteger(Number(body.classroomId))) {
      conditions.push(eq(courseLessons.classroomId, Number(body.classroomId)));
    }

    const selectedLessons = await db
      .select()
      .from(courseLessons)
      .where(and(...conditions))
      .orderBy(asc(courseLessons.lessonNumber), asc(courseLessons.id));

    if (selectedLessons.length === 0) {
      return Response.json({ message: "Không tìm thấy bài học phù hợp" }, { status: 404 });
    }

    // Try AI generation across the selected lessons
    let aiQuestions: PracticeQuestion[] = [];
    let source: "ai" | "lesson-bank" = "lesson-bank";

    try {
      const lessonSummaries = selectedLessons
        .map((l) => {
          const summary = l.lessonContent?.summary || "";
          const docSnippet = (l.privateDocText || "").slice(0, 500);
          return `- Bài ${l.lessonNumber} (id=${l.id}): "${l.title}" (Lớp ${l.curriculumLevel}). ${summary} ${docSnippet}`.trim();
        })
        .join("\n");

      const systemPrompt = [
        "Bạn là gia sư AI Smart Lotus.",
        `Hãy tạo ĐÚNG ${questionCount} câu hỏi trắc nghiệm ôn tập tổng hợp từ danh sách các bài học được chọn, chia đều cho các bài.`,
        "Trả về JSON hợp lệ theo đúng cấu trúc:",
        '{ "questions": [ { "lessonId": 1, "prompt": "...", "options": ["A", "B", "C", "D"], "correctAnswer": "A", "explanation": "..." } ] }',
        "Quy tắc: 100% tiếng Việt có dấu, 4 đáp án rõ ràng, correctAnswer phải trùng khớp 1 phần tử trong options.",
      ].join("\n");

      const aiJson = await fetchParsedAIChat(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Danh sách bài học cần ôn:\n${lessonSummaries}` },
        ],
        0.5,
        "json",
      );

      if (aiJson && Array.isArray(aiJson.questions)) {
        const lessonMap = new Map(selectedLessons.map((l) => [l.id, l]));
        const parsed: PracticeQuestion[] = [];
        for (const item of aiJson.questions) {
          if (!item || typeof item !== "object") continue;
          const q = item as Record<string, unknown>;
          const lid = Number(q.lessonId);
          const matchedLesson = lessonMap.get(lid) ?? selectedLessons[parsed.length % selectedLessons.length];
          const prompt = typeof q.prompt === "string" ? q.prompt.trim() : "";
          const options = Array.isArray(q.options)
            ? q.options.filter((o): o is string => typeof o === "string" && o.trim().length > 0).map((o) => o.trim())
            : [];
          const correctAnswer = typeof q.correctAnswer === "string" ? q.correctAnswer.trim() : "";
          const explanation =
            typeof q.explanation === "string" && q.explanation.trim()
              ? q.explanation.trim()
              : `Đáp án đúng là "${correctAnswer}".`;

          if (prompt && options.length >= 2 && correctAnswer && options.includes(correctAnswer)) {
            parsed.push({
              id: parsed.length + 1,
              lessonId: matchedLesson.id,
              lessonNumber: matchedLesson.lessonNumber,
              lessonTitle: matchedLesson.title,
              prompt,
              options: options.slice(0, 4),
              correctAnswer,
              explanation,
            });
          }
        }
        if (parsed.length >= Math.min(3, questionCount)) {
          aiQuestions = parsed.slice(0, questionCount);
          source = "ai";
        }
      }
    } catch (aiErr) {
      console.warn("Practice AI generation failed, using lesson-bank fallback:", aiErr);
    }

    // Fallback / supplement from selected lessons' miniTest + grade standards
    const finalQuestions: PracticeQuestion[] = [...aiQuestions];
    if (finalQuestions.length < questionCount) {
      const pool: PracticeQuestion[] = [];
      for (const l of selectedLessons) {
        const tests = Array.isArray(l.miniTest) ? l.miniTest : [];
        for (const t of tests) {
          pool.push({
            id: 0,
            lessonId: l.id,
            lessonNumber: l.lessonNumber,
            lessonTitle: l.title,
            prompt: t.prompt,
            options: t.options,
            correctAnswer: t.correctAnswer,
            explanation: t.explanation,
          });
        }
      }

      const shuffledPool = shuffle(pool);
      const usedPrompts = new Set(finalQuestions.map((q) => q.prompt));
      for (const item of shuffledPool) {
        if (finalQuestions.length >= questionCount) break;
        if (!usedPrompts.has(item.prompt)) {
          usedPrompts.add(item.prompt);
          finalQuestions.push({ ...item, id: finalQuestions.length + 1 });
        }
      }

      // If still short, supplement from grade standards / bank
      const firstLesson = selectedLessons[0];
      const gradeExamples = GDPT_MATH_STANDARDS[Math.min(5, firstLesson.curriculumLevel || 1)]?.standardExamples ?? [];
      for (const ex of gradeExamples) {
        if (finalQuestions.length >= questionCount) break;
        if (!usedPrompts.has(ex.prompt)) {
          const targetLesson = selectedLessons[finalQuestions.length % selectedLessons.length];
          usedPrompts.add(ex.prompt);
          finalQuestions.push({
            id: finalQuestions.length + 1,
            lessonId: targetLesson.id,
            lessonNumber: targetLesson.lessonNumber,
            lessonTitle: targetLesson.title,
            prompt: ex.prompt,
            options: ex.options.slice(0, 4),
            correctAnswer: ex.correctAnswer,
            explanation: ex.explanation,
          });
        }
      }

      for (const bq of shuffle(bankQuestions)) {
        if (finalQuestions.length >= questionCount) break;
        if (!usedPrompts.has(bq.prompt) && bq.options.length >= 2) {
          const targetLesson = selectedLessons[finalQuestions.length % selectedLessons.length];
          usedPrompts.add(bq.prompt);
          finalQuestions.push({
            id: finalQuestions.length + 1,
            lessonId: targetLesson.id,
            lessonNumber: targetLesson.lessonNumber,
            lessonTitle: targetLesson.title,
            prompt: bq.prompt,
            options: bq.options.slice(0, 4),
            correctAnswer: bq.correctAnswer,
            explanation: bq.explanation,
          });
        }
      }
    }

    return Response.json({
      ok: true,
      source,
      questions: finalQuestions.slice(0, questionCount).map((q, idx) => ({ ...q, id: idx + 1 })),
      lessonsIncluded: selectedLessons.map((l) => ({
        id: l.id,
        lessonNumber: l.lessonNumber,
        title: l.title,
      })),
    });
  } catch (error) {
    console.error("Generate student practice error:", error);
    return Response.json({ message: "Không thể tạo đề luyện tập" }, { status: 500 });
  }
}
