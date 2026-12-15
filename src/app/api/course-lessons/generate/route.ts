import { generateCourseLessonPackage } from "@/lib/lesson-generator";
import { getAuthenticatedSupabaseUser, getOrCreateAppUser } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    const user = await getOrCreateAppUser(authUser);
    if (user.role !== "teacher" && user.role !== "admin") {
      return Response.json({ message: "Chỉ giáo viên mới có quyền sinh nội dung bài học" }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      lessonNumber?: number;
      title?: string;
      curriculumLevel?: number;
      privateDocName?: string | null;
      privateDocText?: string | null;
      publicDocNotes?: string | null;
    };

    const title = (body.title || "").trim();
    if (!title) {
      return Response.json({ message: "Vui lòng nhập tên bài học trước khi sinh nội dung" }, { status: 400 });
    }

    const result = await generateCourseLessonPackage({
      lessonNumber: typeof body.lessonNumber === "number" ? body.lessonNumber : 1,
      title,
      curriculumLevel: typeof body.curriculumLevel === "number" ? body.curriculumLevel : 1,
      privateDocName: body.privateDocName,
      privateDocText: body.privateDocText,
      publicDocNotes: body.publicDocNotes,
    });

    return Response.json({ ok: true, ...result });
  } catch (error) {
    console.error("Generate course lesson package error:", error);
    return Response.json({ message: "Không thể sinh nội dung bài học" }, { status: 500 });
  }
}
