import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { PlacementResult } from "@/lib/placement";
import type { CourseMiniTestQuestion, GeneratedLessonContent } from "@/lib/course-lesson-types";

export const userRoleEnum = pgEnum("user_role", ["student", "teacher", "admin"]);
export const difficultyEnum = pgEnum("difficulty", ["A", "B", "C", "D", "E"]);

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    authUserId: uuid("auth_user_id").unique(),
    email: varchar("email", { length: 255 }).notNull(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    role: userRoleEnum("role").notNull().default("student"),
    avatar: varchar("avatar", { length: 12 }).notNull().default("MA"),
    firstName: varchar("first_name", { length: 80 }),
    lastName: varchar("last_name", { length: 80 }),
    phone: varchar("phone", { length: 20 }),
    province: varchar("province", { length: 120 }),
    district: varchar("district", { length: 120 }),
    school: varchar("school", { length: 180 }),
    schoolCode: varchar("school_code", { length: 40 }),
    schoolLevel: varchar("school_level", { length: 40 }),
    grade: varchar("grade", { length: 40 }),
    className: varchar("class_name", { length: 80 }),
    classCode: varchar("class_code", { length: 80 }),
    birthDate: varchar("birth_date", { length: 20 }),
    avatarUrl: text("avatar_url"),
    placement: jsonb("placement").$type<PlacementResult>(),
    lotusPoints: integer("lotus_points").notNull().default(0),
    currentStreak: integer("current_streak").notNull().default(0),
    longestStreak: integer("longest_streak").notNull().default(0),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
).enableRLS();

export const schools = pgTable(
  "schools",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 180 }).notNull(),
    code: varchar("code", { length: 40 }).notNull().unique(),
    schoolLevel: varchar("school_level", { length: 40 }).notNull(),
    province: varchar("province", { length: 120 }).notNull(),
    district: varchar("district", { length: 120 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("schools_location_idx").on(table.province, table.district, table.schoolLevel),
  ],
);

export type School = typeof schools.$inferSelect;

export const classes = pgTable(
  "classes",
  {
    id: serial("id").primaryKey(),
    schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }),
    schoolCode: varchar("school_code", { length: 40 }).notNull(),
    grade: varchar("grade", { length: 40 }).notNull(),
    name: varchar("name", { length: 80 }).notNull(),
    code: varchar("code", { length: 80 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("classes_school_code_name_idx").on(table.schoolCode, table.name),
    index("classes_code_idx").on(table.code),
  ],
);

export type ClassItem = typeof classes.$inferSelect;

export const lessons = pgTable(
  "lessons",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull(),
    curriculumLevel: integer("curriculum_level").notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    topic: varchar("topic", { length: 180 }).notNull(),
    competency: text("competency").notNull(),
    questionCount: integer("question_count").notNull().default(10),
    published: boolean("published").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("lessons_slug_idx").on(table.slug)],
).enableRLS();

export const quizAttempts = pgTable("quiz_attempts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  lessonId: integer("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
  lessonSlug: varchar("lesson_slug", { length: 120 }).notNull(),
  correctAnswers: integer("correct_answers").notNull(),
  totalQuestions: integer("total_questions").notNull().default(10),
  score: integer("score").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  highestDifficulty: difficultyEnum("highest_difficulty").notNull(),
  answers: jsonb("answers").$type<Array<{ questionId: number; answer: string; correct: boolean }>>().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("quiz_attempts_lesson_id_idx").on(table.lessonId)]).enableRLS();

export const classrooms = pgTable(
  "classrooms",
  {
    id: serial("id").primaryKey(),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    label: varchar("label", { length: 40 }).notNull(),
    subject: varchar("subject", { length: 80 }).notNull().default("Toán"),
    description: varchar("description", { length: 500 }).notNull().default(""),
    color: varchar("color", { length: 20 }).notNull().default("purple"),
    joinCode: varchar("join_code", { length: 12 }).notNull().unique(),
    schoolCode: varchar("school_code", { length: 40 }),
    classCode: varchar("class_code", { length: 80 }),
    isExtra: boolean("is_extra").notNull().default(false),
    schedule: varchar("schedule", { length: 120 }),
    startDate: varchar("start_date", { length: 30 }),
    endDate: varchar("end_date", { length: 30 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("classrooms_teacher_label_idx").on(table.teacherId, table.label)],
).enableRLS();

export const classroomMemberships = pgTable(
  "classroom_memberships",
  {
    id: serial("id").primaryKey(),
    classroomId: integer("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("classroom_memberships_class_student_idx").on(table.classroomId, table.studentId)],
).enableRLS();

export const classroomInvitations = pgTable(
  "classroom_invitations",
  {
    id: serial("id").primaryKey(),
    classroomId: integer("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 12 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (table) => [uniqueIndex("classroom_invitations_class_student_idx").on(table.classroomId, table.studentId)],
).enableRLS();

export const classroomAssignments = pgTable("classroom_assignments", {
  id: serial("id").primaryKey(),
  classroomId: integer("classroom_id")
    .notNull()
    .references(() => classrooms.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 180 }).notNull(),
  topic: varchar("topic", { length: 180 }).notNull(),
  curriculumLevel: integer("curriculum_level").notNull(),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  questions: jsonb("questions").$type<import("@/lib/learning-data").QuizQuestion[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}).enableRLS();

export const assignmentProjects = pgTable(
  "assignment_projects",
  {
    id: serial("id").primaryKey(),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 180 }).notNull(),
    topic: varchar("topic", { length: 180 }).notNull(),
    curriculumLevel: integer("curriculum_level").notNull(),
    questions: jsonb("questions").$type<import("@/lib/learning-data").QuizQuestion[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("assignment_projects_teacher_name_idx").on(table.teacherId, table.name)],
).enableRLS();

export const assignmentSubmissions = pgTable(
  "assignment_submissions",
  {
    id: serial("id").primaryKey(),
    assignmentId: integer("assignment_id")
      .notNull()
      .references(() => classroomAssignments.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    correctAnswers: integer("correct_answers").notNull(),
    totalQuestions: integer("total_questions").notNull(),
    durationSeconds: integer("duration_seconds").notNull(),
    answers: jsonb("answers").$type<Array<{ questionId: number; answer: string; correct: boolean }>>().notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("assignment_submissions_assignment_student_idx").on(table.assignmentId, table.studentId)],
).enableRLS();

export const dailyActivity = pgTable(
  "daily_activity",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activityDate: varchar("activity_date", { length: 10 }).notNull(),
    minutesLearned: integer("minutes_learned").notNull().default(0),
    lessonsCompleted: integer("lessons_completed").notNull().default(0),
    pointsEarned: integer("points_earned").notNull().default(0),
  },
  (table) => [uniqueIndex("daily_activity_user_date_idx").on(table.userId, table.activityDate)],
).enableRLS();

export const classroomPosts = pgTable(
  "classroom_posts",
  {
    id: serial("id").primaryKey(),
    classroomId: integer("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "cascade" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }),
    content: text("content").notNull(),
    category: varchar("category", { length: 50 }).notNull().default("announcement"),
    attachmentUrl: text("attachment_url"),
    attachmentName: varchar("attachment_name", { length: 255 }),
    isPinned: boolean("is_pinned").notNull().default(false),
    likesCount: integer("likes_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("classroom_posts_classroom_id_idx").on(table.classroomId)],
).enableRLS();

export const classroomComments = pgTable(
  "classroom_comments",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => classroomPosts.id, { onDelete: "cascade" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("classroom_comments_post_id_idx").on(table.postId)],
).enableRLS();

export const classroomMaterials = pgTable(
  "classroom_materials",
  {
    id: serial("id").primaryKey(),
    classroomId: integer("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "cascade" }),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    category: varchar("category", { length: 50 }).notNull().default("document"),
    fileUrl: text("file_url"),
    fileName: varchar("file_name", { length: 255 }),
    fileSize: varchar("file_size", { length: 50 }),
    isExclusive: boolean("is_exclusive").notNull().default(true),
    downloadCount: integer("download_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("classroom_materials_classroom_id_idx").on(table.classroomId)],
).enableRLS();

export const classroomNotifications = pgTable(
  "classroom_notifications",
  {
    id: serial("id").primaryKey(),
    recipientId: integer("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    senderId: integer("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    classroomId: integer("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 50 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    content: text("content").notNull(),
    linkId: integer("link_id"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("classroom_notifications_recipient_idx").on(table.recipientId, table.isRead)],
).enableRLS();

export const courseLessons = pgTable(
  "course_lessons",
  {
    id: serial("id").primaryKey(),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    classroomId: integer("classroom_id").references(() => classrooms.id, { onDelete: "set null" }),
    lessonNumber: integer("lesson_number").notNull().default(1),
    title: varchar("title", { length: 180 }).notNull(),
    curriculumLevel: integer("curriculum_level").notNull().default(1),
    privateDocName: varchar("private_doc_name", { length: 255 }),
    privateDocUrl: text("private_doc_url"),
    privateDocText: text("private_doc_text"),
    privateDocUpdatedAt: timestamp("private_doc_updated_at", { withTimezone: true }),
    publicDocName: varchar("public_doc_name", { length: 255 }),
    publicDocUrl: text("public_doc_url"),
    publicDocNotes: text("public_doc_notes"),
    lessonContent: jsonb("lesson_content").$type<GeneratedLessonContent>(),
    miniTest: jsonb("mini_test").$type<CourseMiniTestQuestion[]>().notNull().default([]),
    isPublished: boolean("is_published").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("course_lessons_teacher_idx").on(table.teacherId, table.lessonNumber)],
).enableRLS();

export const courseLessonProgress = pgTable(
  "course_lesson_progress",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => courseLessons.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    score: integer("score").notNull().default(0),
    correctCount: integer("correct_count").notNull().default(0),
    totalQuestions: integer("total_questions").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("course_lesson_progress_idx").on(table.lessonId, table.studentId)],
).enableRLS();

export type User = typeof users.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type QuizAttempt = typeof quizAttempts.$inferSelect;
export type ClassroomPost = typeof classroomPosts.$inferSelect;
export type ClassroomComment = typeof classroomComments.$inferSelect;
export type ClassroomMaterial = typeof classroomMaterials.$inferSelect;
export type ClassroomNotification = typeof classroomNotifications.$inferSelect;
export type CourseLesson = typeof courseLessons.$inferSelect;
export type CourseLessonProgress = typeof courseLessonProgress.$inferSelect;
