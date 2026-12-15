import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { classrooms, courseLessons } from "@/db/schema";
import type { CourseLessonRecord, CourseMiniTestQuestion, GeneratedLessonContent } from "@/lib/course-lesson-types";
import { getAuthenticatedSupabaseUser, getOrCreateAppUser } from "@/lib/server-user";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ lessonId: string }> };

function parseId(value: string) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    const user = await getOrCreateAppUser(authUser);
    if (user.role !== "teacher" && user.role !== "admin") {
      return Response.json({ message: "Chỉ giáo viên mới có quyền chỉnh sửa bài học" }, { status: 403 });
    }

    const lessonId = parseId((await params).lessonId);
    if (!lessonId) return Response.json({ message: "ID bài học không hợp lệ" }, { status: 400 });

    const [existing] = await db
      .select()
      .from(courseLessons)
      .where(
        user.role === "admin"
          ? eq(courseLessons.id, lessonId)
          : and(eq(courseLessons.id, lessonId), eq(courseLessons.teacherId, user.id)),
      )
      .limit(1);

    if (!existing) return Response.json({ message: "Không tìm thấy bài học" }, { status: 404 });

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

    const nextTitle = typeof body.title === "string" ? body.title.trim() : existing.title;
    if (!nextTitle) return Response.json({ message: "Tên bài học không được để trống" }, { status: 400 });

    const privateChanged =
      body.privateDocName !== undefined ||
      body.privateDocUrl !== undefined ||
      body.privateDocText !== undefined;

    const [updated] = await db
      .update(courseLessons)
      .set({
        lessonNumber:
          typeof body.lessonNumber === "number" && body.lessonNumber > 0
            ? Math.round(body.lessonNumber)
            : existing.lessonNumber,
        title: nextTitle,
        classroomId: body.classroomId !== undefined ? (body.classroomId ? Number(body.classroomId) : null) : existing.classroomId,
        curriculumLevel:
          typeof body.curriculumLevel === "number"
            ? Math.max(1, Math.min(6, Math.round(body.curriculumLevel)))
            : existing.curriculumLevel,
        privateDocName: body.privateDocName !== undefined ? (body.privateDocName?.trim() || null) : existing.privateDocName,
        privateDocUrl: body.privateDocUrl !== undefined ? (body.privateDocUrl?.trim() || null) : existing.privateDocUrl,
        privateDocText: body.privateDocText !== undefined ? (body.privateDocText?.trim() || null) : existing.privateDocText,
        privateDocUpdatedAt: privateChanged ? new Date() : existing.privateDocUpdatedAt,
        publicDocName: body.publicDocName !== undefined ? (body.publicDocName?.trim() || null) : existing.publicDocName,
        publicDocUrl: body.publicDocUrl !== undefined ? (body.publicDocUrl?.trim() || null) : existing.publicDocUrl,
        publicDocNotes: body.publicDocNotes !== undefined ? (body.publicDocNotes?.trim() || null) : existing.publicDocNotes,
        lessonContent: body.lessonContent !== undefined ? body.lessonContent : existing.lessonContent,
        miniTest: Array.isArray(body.miniTest) ? body.miniTest : existing.miniTest,
        isPublished: typeof body.isPublished === "boolean" ? body.isPublished : existing.isPublished,
        updatedAt: new Date(),
      })
      .where(eq(courseLessons.id, lessonId))
      .returning();

    let classroomName: string | null = null;
    if (updated.classroomId) {
      const [cls] = await db
        .select({ name: classrooms.name })
        .from(classrooms)
        .where(eq(classrooms.id, updated.classroomId))
        .limit(1);
      classroomName = cls?.name ?? null;
    }

    const record: CourseLessonRecord = {
      id: updated.id,
      teacherId: updated.teacherId,
      teacherName: user.displayName,
      classroomId: updated.classroomId,
      classroomName,
      lessonNumber: updated.lessonNumber,
      title: updated.title,
      curriculumLevel: updated.curriculumLevel,
      privateDocName: updated.privateDocName,
      privateDocUrl: updated.privateDocUrl,
      privateDocText: updated.privateDocText,
      privateDocUpdatedAt: updated.privateDocUpdatedAt?.toISOString() ?? null,
      publicDocName: updated.publicDocName,
      publicDocUrl: updated.publicDocUrl,
      publicDocNotes: updated.publicDocNotes,
      lessonContent: updated.lessonContent ?? null,
      miniTest: Array.isArray(updated.miniTest) ? updated.miniTest : [],
      isPublished: updated.isPublished,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };

    return Response.json({ ok: true, message: "Đã lưu thay đổi bài học!", lesson: record });
  } catch (error) {
    console.error("Update course lesson error:", error);
    return Response.json({ message: "Không thể cập nhật bài học" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    const user = await getOrCreateAppUser(authUser);
    if (user.role !== "teacher" && user.role !== "admin") {
      return Response.json({ message: "Chỉ giáo viên mới có quyền xóa bài học" }, { status: 403 });
    }

    const lessonId = parseId((await params).lessonId);
    if (!lessonId) return Response.json({ message: "ID bài học không hợp lệ" }, { status: 400 });

    await db
      .delete(courseLessons)
      .where(
        user.role === "admin"
          ? eq(courseLessons.id, lessonId)
          : and(eq(courseLessons.id, lessonId), eq(courseLessons.teacherId, user.id)),
      );

    return Response.json({ ok: true, message: "Đã xóa bài học" });
  } catch (error) {
    console.error("Delete course lesson error:", error);
    return Response.json({ message: "Không thể xóa bài học" }, { status: 500 });
  }
}
