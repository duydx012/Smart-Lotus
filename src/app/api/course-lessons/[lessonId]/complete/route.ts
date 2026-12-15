import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { courseLessonProgress, courseLessons } from "@/db/schema";
import { getAuthenticatedSupabaseUser, getOrCreateAppUser } from "@/lib/server-user";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ lessonId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    const user = await getOrCreateAppUser(authUser);
    const lessonId = Number((await params).lessonId);
    if (!Number.isSafeInteger(lessonId) || lessonId <= 0) {
      return Response.json({ message: "ID bài học không hợp lệ" }, { status: 400 });
    }

    const [lesson] = await db.select().from(courseLessons).where(eq(courseLessons.id, lessonId)).limit(1);
    if (!lesson || !lesson.isPublished) {
      return Response.json({ message: "Không tìm thấy bài học" }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      answers?: Array<{ questionId: number; answer: string }>;
    };

    const miniTest = Array.isArray(lesson.miniTest) ? lesson.miniTest : [];
    const submittedMap = new Map<number, string>();
    if (Array.isArray(body.answers)) {
      for (const item of body.answers) {
        if (item && typeof item.questionId === "number" && typeof item.answer === "string") {
          submittedMap.set(item.questionId, item.answer);
        }
      }
    }

    const results = miniTest.map((q) => {
      const chosen = submittedMap.get(q.id) ?? "";
      const isCorrect = chosen === q.correctAnswer;
      return {
        questionId: q.id,
        chosenAnswer: chosen,
        correctAnswer: q.correctAnswer,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const totalQuestions = miniTest.length;
    const correctCount = results.filter((r) => r.isCorrect).length;
    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 100;
    const completedAt = new Date();

    const [existingProgress] = await db
      .select()
      .from(courseLessonProgress)
      .where(and(eq(courseLessonProgress.lessonId, lessonId), eq(courseLessonProgress.studentId, user.id)))
      .limit(1);

    if (existingProgress) {
      await db
        .update(courseLessonProgress)
        .set({ score, correctCount, totalQuestions, completedAt })
        .where(eq(courseLessonProgress.id, existingProgress.id));
    } else {
      await db.insert(courseLessonProgress).values({
        lessonId,
        studentId: user.id,
        score,
        correctCount,
        totalQuestions,
        completedAt,
      });
    }

    return Response.json({
      ok: true,
      score,
      correctCount,
      totalQuestions,
      completedAt: completedAt.toISOString(),
      results,
    });
  } catch (error) {
    console.error("Complete course lesson mini-test error:", error);
    return Response.json({ message: "Không thể nộp bài test nhỏ" }, { status: 500 });
  }
}
