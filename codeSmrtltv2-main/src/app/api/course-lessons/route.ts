import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { classrooms, classroomMemberships, courseLessonProgress, courseLessons, users } from "@/db/schema";
import type { CourseLessonRecord, CourseMiniTestQuestion, GeneratedLessonContent } from "@/lib/course-lesson-types";
import { getAuthenticatedSupabaseUser, getOrCreateAppUser } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    const user = await getOrCreateAppUser(authUser);
    const { searchParams } = new URL(request.url);
    const rawClassId = searchParams.get("classroomId");
    const filterClassId = rawClassId ? Number(rawClassId) : null;

    if (user.role === "teacher" || user.role === "admin") {
      const conditions = [];
      if (user.role !== "admin") conditions.push(eq(courseLessons.teacherId, user.id));
      if (filterClassId && Number.isSafeInteger(filterClassId) && filterClassId > 0) {
        conditions.push(eq(courseLessons.classroomId, filterClassId));
      }

      const rows = await db
        .select({
          lesson: courseLessons,
          classroomName: classrooms.name,
        })
        .from(courseLessons)
        .leftJoin(classrooms, eq(courseLessons.classroomId, classrooms.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(asc(courseLessons.lessonNumber), asc(courseLessons.id));

      const lessons: CourseLessonRecord[] = rows.map(({ lesson, classroomName }) => ({
        id: lesson.id,
        teacherId: lesson.teacherId,
        teacherName: user.displayName,
        classroomId: lesson.classroomId,
        classroomName: classroomName ?? null,
        lessonNumber: lesson.lessonNumber,
        title: lesson.title,
        curriculumLevel: lesson.curriculumLevel,
        privateDocName: lesson.privateDocName,
        privateDocUrl: lesson.privateDocUrl,
        privateDocText: lesson.privateDocText,
        privateDocUpdatedAt: lesson.privateDocUpdatedAt?.toISOString() ?? null,
        publicDocName: lesson.publicDocName,
        publicDocUrl: lesson.publicDocUrl,
        publicDocNotes: lesson.publicDocNotes,
        lessonContent: lesson.lessonContent ?? null,
        miniTest: Array.isArray(lesson.miniTest) ? lesson.miniTest : [],
        isPublished: lesson.isPublished,
        createdAt: lesson.createdAt.toISOString(),
        updatedAt: lesson.updatedAt.toISOString(),
      }));

      return Response.json({ lessons });
    }

    // Student view: strictly hide privateDoc* fields!
    const memberships = await db
      .select({ classroomId: classroomMemberships.classroomId })
      .from(classroomMemberships)
      .where(eq(classroomMemberships.studentId, user.id));

    const memberClassIds = memberships.map((m) => m.classroomId);

    const visibilityCondition =
      memberClassIds.length > 0
        ? and(
            eq(courseLessons.isPublished, true),
            or(isNull(courseLessons.classroomId), inArray(courseLessons.classroomId, memberClassIds)),
          )
        : and(eq(courseLessons.isPublished, true), isNull(courseLessons.classroomId));

    const rows = await db
      .select({
        lesson: courseLessons,
        teacherName: users.displayName,
        classroomName: classrooms.name,
      })
      .from(courseLessons)
      .innerJoin(users, eq(courseLessons.teacherId, users.id))
      .leftJoin(classrooms, eq(courseLessons.classroomId, classrooms.id))
      .where(visibilityCondition)
      .orderBy(asc(courseLessons.lessonNumber), asc(courseLessons.id));

    const progressRows = await db
      .select()
      .from(courseLessonProgress)
      .where(eq(courseLessonProgress.studentId, user.id));

    const progressByLessonId = new Map(progressRows.map((p) => [p.lessonId, p]));

    const lessons: CourseLessonRecord[] = rows.map(({ lesson, teacherName, classroomName }) => {
      const progress = progressByLessonId.get(lesson.id);
      return {
        id: lesson.id,
        teacherId: lesson.teacherId,
        teacherName,
        classroomId: lesson.classroomId,
        classroomName: classroomName ?? null,
        lessonNumber: lesson.lessonNumber,
        title: lesson.title,
        curriculumLevel: lesson.curriculumLevel,
        // NEVER expose privateDoc* fields to students
        publicDocName: lesson.publicDocName,
        publicDocUrl: lesson.publicDocUrl,
        publicDocNotes: lesson.publicDocNotes,
        lessonContent: lesson.lessonContent ?? null,
        miniTest: Array.isArray(lesson.miniTest) ? lesson.miniTest : [],
        isPublished: lesson.isPublished,
        createdAt: lesson.createdAt.toISOString(),
        updatedAt: lesson.updatedAt.toISOString(),
        studentProgress: progress
          ? {
              score: progress.score,
              correctCount: progress.correctCount,
              totalQuestions: progress.totalQuestions,
              completedAt: progress.completedAt.toISOString(),
            }
          : null,
      };
    });

    return Response.json({ lessons });
  } catch (error) {
    console.error("Get course lessons error:", error);
    return Response.json({ message: "Không thể tải danh sách bài học" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    const user = await getOrCreateAppUser(authUser);
    if (user.role !== "teacher" && user.role !== "admin") {
      return Response.json({ message: "Chỉ giáo viên mới có quyền tạo bài học" }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      lessonNumber?: number;
      title?: string;
      classroomId?: number | null;
      curriculumLevel?: number;
      privateDocName?: string | null;
      privateDocUrl?: string | null;
      privateDocText?: string | null;
      publicDocName?: string | null;
      publicDocUrl?: string | null;
      publicDocNotes?: string | null;
      lessonContent?: GeneratedLessonContent | null;
      miniTest?: CourseMiniTestQuestion[];
      isPublished?: boolean;
    };

    const title = (body.title || "").trim();
    if (!title) {
      return Response.json({ message: "Tên bài học không được để trống" }, { status: 400 });
    }

    const targetClassId = body.classroomId ? Number(body.classroomId) : null;
    const existing = await db
      .select({ id: courseLessons.id })
      .from(courseLessons)
      .where(
        targetClassId
          ? and(eq(courseLessons.teacherId, user.id), eq(courseLessons.classroomId, targetClassId))
          : and(eq(courseLessons.teacherId, user.id), isNull(courseLessons.classroomId)),
      );

    const lessonNumber =
      typeof body.lessonNumber === "number" && body.lessonNumber > 0
        ? Math.round(body.lessonNumber)
        : existing.length + 1;

    const curriculumLevel =
      typeof body.curriculumLevel === "number"
        ? Math.max(1, Math.min(6, Math.round(body.curriculumLevel)))
        : 1;

    const hasPrivateDoc = Boolean(body.privateDocName || body.privateDocUrl || body.privateDocText);

    const [created] = await db
      .insert(courseLessons)
      .values({
        teacherId: user.id,
        classroomId: body.classroomId ? Number(body.classroomId) : null,
        lessonNumber,
        title,
        curriculumLevel,
        privateDocName: body.privateDocName?.trim() || null,
        privateDocUrl: body.privateDocUrl?.trim() || null,
        privateDocText: body.privateDocText?.trim() || null,
        privateDocUpdatedAt: hasPrivateDoc ? new Date() : null,
        publicDocName: body.publicDocName?.trim() || null,
        publicDocUrl: body.publicDocUrl?.trim() || null,
        publicDocNotes: body.publicDocNotes?.trim() || null,
        lessonContent: body.lessonContent ?? null,
        miniTest: Array.isArray(body.miniTest) ? body.miniTest : [],
        isPublished: body.isPublished !== false,
      })
      .returning();

    let classroomName: string | null = null;
    if (created.classroomId) {
      const [cls] = await db
        .select({ name: classrooms.name })
        .from(classrooms)
        .where(eq(classrooms.id, created.classroomId))
        .limit(1);
      classroomName = cls?.name ?? null;
    }

    const record: CourseLessonRecord = {
      id: created.id,
      teacherId: created.teacherId,
      teacherName: user.displayName,
      classroomId: created.classroomId,
      classroomName,
      lessonNumber: created.lessonNumber,
      title: created.title,
      curriculumLevel: created.curriculumLevel,
      privateDocName: created.privateDocName,
      privateDocUrl: created.privateDocUrl,
      privateDocText: created.privateDocText,
      privateDocUpdatedAt: created.privateDocUpdatedAt?.toISOString() ?? null,
      publicDocName: created.publicDocName,
      publicDocUrl: created.publicDocUrl,
      publicDocNotes: created.publicDocNotes,
      lessonContent: created.lessonContent ?? null,
      miniTest: Array.isArray(created.miniTest) ? created.miniTest : [],
      isPublished: created.isPublished,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };

    return Response.json({
      ok: true,
      message: `Đã tạo Bài ${record.lessonNumber}: "${record.title}" thành công!`,
      lesson: record,
    });
  } catch (error) {
    console.error("Create course lesson error:", error);
    return Response.json({ message: "Không thể tạo bài học mới" }, { status: 500 });
  }
}
