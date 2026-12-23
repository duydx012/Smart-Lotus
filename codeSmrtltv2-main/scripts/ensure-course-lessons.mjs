import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local" });
config({ path: ".env" });

const url = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Missing DATABASE_URL / SUPABASE_DATABASE_URL");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url });

const sql = `
CREATE TABLE IF NOT EXISTS "course_lessons" (
  "id" serial PRIMARY KEY NOT NULL,
  "teacher_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "classroom_id" integer REFERENCES "classrooms"("id") ON DELETE set null,
  "lesson_number" integer DEFAULT 1 NOT NULL,
  "title" varchar(180) NOT NULL,
  "curriculum_level" integer DEFAULT 1 NOT NULL,
  "private_doc_name" varchar(255),
  "private_doc_url" text,
  "private_doc_text" text,
  "private_doc_updated_at" timestamp with time zone,
  "public_doc_name" varchar(255),
  "public_doc_url" text,
  "public_doc_notes" text,
  "lesson_content" jsonb,
  "mini_test" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "is_published" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "course_lessons_teacher_idx" ON "course_lessons" ("teacher_id", "lesson_number");
ALTER TABLE "course_lessons" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "course_lesson_progress" (
  "id" serial PRIMARY KEY NOT NULL,
  "lesson_id" integer NOT NULL REFERENCES "course_lessons"("id") ON DELETE cascade,
  "student_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "score" integer DEFAULT 0 NOT NULL,
  "correct_count" integer DEFAULT 0 NOT NULL,
  "total_questions" integer DEFAULT 0 NOT NULL,
  "completed_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "course_lesson_progress_idx" ON "course_lesson_progress" ("lesson_id", "student_id");
ALTER TABLE "course_lesson_progress" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "classrooms" ADD COLUMN IF NOT EXISTS "start_date" varchar(30);
ALTER TABLE "classrooms" ADD COLUMN IF NOT EXISTS "end_date" varchar(30);
`;

try {
  await pool.query(sql);
  console.log("Tables course_lessons and course_lesson_progress created/verified successfully!");
} finally {
  await pool.end();
}
