export type CourseLessonSection = {
  heading: string;
  body: string;
  example?: string;
};

export type GeneratedLessonContent = {
  summary: string;
  objectives: string[];
  sections: CourseLessonSection[];
  keyTakeaways: string[];
  generatedFromPrivateDoc?: string;
};

export type CourseMiniTestQuestion = {
  id: number;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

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

export type CourseLessonRecord = {
  id: number;
  teacherId: number;
  teacherName?: string;
  classroomId?: number | null;
  classroomName?: string | null;
  lessonNumber: number;
  title: string;
  curriculumLevel: number;
  // Private doc fields are ONLY populated for teacher/admin owners; omitted/null for students
  privateDocName?: string | null;
  privateDocUrl?: string | null;
  privateDocText?: string | null;
  privateDocUpdatedAt?: string | null;
  // Public doc fields visible to students
  publicDocName?: string | null;
  publicDocUrl?: string | null;
  publicDocNotes?: string | null;
  lessonContent?: GeneratedLessonContent | null;
  miniTest: CourseMiniTestQuestion[];
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  // Populated for students
  studentProgress?: {
    score: number;
    correctCount: number;
    totalQuestions: number;
    completedAt: string;
  } | null;
};
