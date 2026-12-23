import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { classroomMaterials, classrooms, users } from "@/db/schema";
import { getAuthenticatedSupabaseUser, getOrCreateAppUser } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authUser = await getAuthenticatedSupabaseUser(request);
  if (!authUser) return Response.json({ message: "Vui lòng đăng nhập" }, { status: 401 });

  try {
    await getOrCreateAppUser(authUser);

    const rows = await db
      .select({
        id: classroomMaterials.id,
        classroomId: classroomMaterials.classroomId,
        classroomName: classrooms.name,
        classroomLabel: classrooms.label,
        classroomSubject: classrooms.subject,
        teacherId: classroomMaterials.teacherId,
        teacherName: users.displayName,
        teacherAvatar: users.avatar,
        title: classroomMaterials.title,
        description: classroomMaterials.description,
        category: classroomMaterials.category,
        fileUrl: classroomMaterials.fileUrl,
        fileName: classroomMaterials.fileName,
        fileSize: classroomMaterials.fileSize,
        isExclusive: classroomMaterials.isExclusive,
        downloadCount: classroomMaterials.downloadCount,
        createdAt: classroomMaterials.createdAt,
      })
      .from(classroomMaterials)
      .innerJoin(classrooms, eq(classroomMaterials.classroomId, classrooms.id))
      .innerJoin(users, eq(classroomMaterials.teacherId, users.id))
      .where(and(eq(classroomMaterials.isExclusive, false), eq(classrooms.isExtra, false)))
      .orderBy(desc(classroomMaterials.createdAt));

    return Response.json({
      materials: rows.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Get public materials error:", error);
    return Response.json({ message: "Không thể tải danh sách tài liệu công khai" }, { status: 500 });
  }
}
