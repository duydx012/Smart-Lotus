"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./icons";
import {
  deriveStatus,
  initialsOf,
  seedStudents,
  studentStatuses,
  studentThemes,
  type Student,
  type StudentStatus,
} from "@/lib/student-data";
import { smartLotusApi, type ClassroomMaterialItem, type StudentLearningStatItem } from "@/lib/api";
import type { CourseLessonRecord } from "@/lib/course-lesson-types";
import { ClassroomMaterialsPanel } from "./classroom-materials-section";
import TeacherLessonBuilder from "./teacher-lesson-builder";

const STORAGE_KEY = "smart-lotus-students-v2";
const MAX_SCORE = 1750;

export type ModalState = { mode: "add" } | { mode: "edit"; student: Student } | null;

function formatDate(iso: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function ageOf(birthDate: string) {
  if (!birthDate) return "";
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
  return `${age} tuổi`;
}

function loadStudents(): Student[] {
  if (typeof window === "undefined") return seedStudents;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedStudents;
    const parsed = JSON.parse(raw) as Student[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : seedStudents;
  } catch {
    return seedStudents;
  }
}

type StudentManagementProps = {
  classId?: string;
  classLabel?: string;
  classTitle?: string;
  classSubtitle?: string;
  classStartDate?: string | null;
  classEndDate?: string | null;
  onBack?: () => void;
  serverManaged?: boolean;
  onOpenQr?: () => void;
};

export default function StudentManagement({ classId, classLabel, classTitle, classSubtitle, classStartDate, classEndDate, onBack, serverManaged = false, onOpenQr }: StudentManagementProps = {}) {
  const [students, setStudents] = useState<Student[]>(serverManaged ? [] : loadStudents);
  const [learningStats, setLearningStats] = useState<StudentLearningStatItem[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StudentStatus>("all");
  const [classFilter, setClassFilter] = useState("all");
  const [modal, setModal] = useState<ModalState>(null);
  const [detail, setDetail] = useState<Student | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Student | null>(null);
  const [loadError, setLoadError] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [inviteNotice, setInviteNotice] = useState("");
  const [inviting, setInviting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [activeTab, setActiveTab] = useState<"students" | "materials" | "lessons" | "stats">("students");
  const [materials, setMaterials] = useState<ClassroomMaterialItem[]>([]);
  const [loadedMaterialsFor, setLoadedMaterialsFor] = useState<string | null>(null);
  const [showUploadMaterialModal, setShowUploadMaterialModal] = useState(false);
  const [courseLessons, setCourseLessons] = useState<CourseLessonRecord[]>([]);
  const [loadedLessonsFor, setLoadedLessonsFor] = useState<string | null>(null);
  const materialsLoading = Boolean(serverManaged && classId && loadedMaterialsFor !== classId);
  const lessonsLoading = Boolean(serverManaged && classId && loadedLessonsFor !== classId);
  const toastTimerRef = useRef<number | null>(null);

  function showToast(msg: string) {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setInviteNotice(msg);
    if (msg) {
      toastTimerRef.current = window.setTimeout(() => {
        setInviteNotice("");
        toastTimerRef.current = null;
      }, 3500);
    }
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  async function handleSeedStudents() {
    if (!classId) return;
    setSeeding(true);
    setLoadError("");
    try {
      const res = await smartLotusApi.seedClassroomStudents(classId);
      const { students: members } = await smartLotusApi.getClassroom(classId);
      setStudents(members);
      showToast(res.message);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Không thể nạp học sinh mẫu");
    } finally {
      setSeeding(false);
    }
  }

  useEffect(() => {
    if (!serverManaged || !classId) return;
    let active = true;
    void smartLotusApi.getClassroom(classId).then(({ students: members, learningStats: statsRows }) => {
      if (!active) return;
      setStudents(members);
      setLearningStats(statsRows || []);
      setLoadError("");
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : "Không thể tải danh sách học sinh");
    });

    void smartLotusApi.getClassroomMaterials(classId).then((res) => {
      if (!active) return;
      setMaterials(res.materials || []);
    }).catch(() => {
      if (active) setMaterials([]);
    }).finally(() => {
      if (active) setLoadedMaterialsFor(classId);
    });

    void smartLotusApi.getCourseLessons(classId).then((res) => {
      if (!active) return;
      setCourseLessons(res.lessons || []);
    }).catch(() => {
      if (active) setCourseLessons([]);
    }).finally(() => {
      if (active) setLoadedLessonsFor(classId);
    });
    return () => { active = false; };
  }, [classId, serverManaged]);

  useEffect(() => {
    if (serverManaged) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    } catch {
      // ignore write errors (private browsing etc.)
    }
  }, [students, serverManaged]);

  const scopedStudents = useMemo(
    () => (classId ? students.filter((student) => student.className === (classLabel ?? classId)) : students),
    [students, classId, classLabel],
  );

  const classes = useMemo(
    () => Array.from(new Set(scopedStudents.map((student) => student.className))).sort(),
    [scopedStudents],
  );

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return scopedStudents
      .filter((student) => {
        if (statusFilter !== "all" && student.status !== statusFilter) return false;
        if (!classId && classFilter !== "all" && student.className !== classFilter) return false;
        if (!normalizedQuery) return true;
        return (
          student.fullName.toLowerCase().includes(normalizedQuery) ||
          student.email.toLowerCase().includes(normalizedQuery) ||
          student.parentName.toLowerCase().includes(normalizedQuery)
        );
      })
      .sort((left, right) => right.score - left.score);
  }, [scopedStudents, query, statusFilter, classFilter, classId]);

  const stats = useMemo(() => {
    const averageScore = scopedStudents.length
      ? Math.round(scopedStudents.reduce((sum, student) => sum + student.score, 0) / scopedStudents.length)
      : 0;
    const averageProgress = scopedStudents.length
      ? Math.round(scopedStudents.reduce((sum, student) => sum + progressOf(student), 0) / scopedStudents.length)
      : 0;
    const needSupport = scopedStudents.filter((student) => student.status === "Cần hỗ trợ").length;
    return { total: scopedStudents.length, averageScore, averageProgress, needSupport };
  }, [scopedStudents]);

  async function saveStudent(input: Student) {
    if (serverManaged && classId) {
      const res = await smartLotusApi.addStudentToClassroom(classId, {
        mode: "create",
        fullName: input.fullName,
        email: input.email,
        birthDate: input.birthDate,
        gender: input.gender as "Nam" | "Nữ",
        parentName: input.parentName,
        parentPhone: input.parentPhone,
        score: input.score,
      });
      const savedStudent = res.student ?? input;
      setStudents((current) => {
        const exists = current.some((student) => student.id === savedStudent.id);
        return exists ? current.map((student) => (student.id === savedStudent.id ? savedStudent : student)) : [...current, savedStudent];
      });
      showToast(res.message || `Đã thêm học sinh ${input.fullName} vào CSDL!`);
    } else {
      setStudents((current) => {
        const exists = current.some((student) => student.id === input.id);
        return exists ? current.map((student) => (student.id === input.id ? input : student)) : [...current, input];
      });
    }
  }

  async function removeStudent(id: string) {
    if (serverManaged && classId) {
      try {
        await smartLotusApi.removeStudentFromClassroom(classId, id);
        setStudents((current) => current.filter((student) => student.id !== id));
        setDetail((current) => (current?.id === id ? null : current));
        setConfirmDelete(null);
        showToast("Đã xóa học sinh khỏi lớp học.");
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Không thể xóa học sinh khỏi lớp");
      }
    } else {
      setStudents((current) => current.filter((student) => student.id !== id));
      setDetail((current) => (current?.id === id ? null : current));
      setConfirmDelete(null);
    }
  }

  function updateStatus(id: string, status: StudentStatus) {
    setStudents((current) =>
      current.map((student) => (student.id === id ? { ...student, status } : student)),
    );
    setDetail((current) => (current?.id === id ? { ...current, status } : current));
  }

  async function handleAddByCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!classId || !inviteCode.trim()) {
      showToast("Vui lòng nhập mã ID học sinh (VD: HS-00000001).");
      return;
    }
    setInviting(true);
    showToast("");
    try {
      const res = await smartLotusApi.addStudentToClassroom(classId, {
        mode: "byCode",
        studentCode: inviteCode.trim(),
      });
      if (res.student) {
        setStudents((current) => {
          const exists = current.some((s) => s.id === res.student!.id);
          return exists ? current : [...current, res.student!];
        });
      } else {
        const { students: members } = await smartLotusApi.getClassroom(classId);
        setStudents(members);
      }
      setInviteCode("");
      showToast(res.message || "Đã thêm học sinh vào lớp thành công!");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể thêm học sinh.");
    } finally {
      setInviting(false);
    }
  }

  async function handleSendInvite() {
    if (!classId || !inviteCode.trim()) {
      showToast("Vui lòng nhập mã ID học sinh để gửi lời mời.");
      return;
    }
    setInviting(true);
    showToast("");
    try {
      await smartLotusApi.inviteStudent(classId, inviteCode.trim());
      setInviteCode("");
      showToast("Đã gửi lời mời. Học sinh cần chấp nhận để vào lớp.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể gửi lời mời.");
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="view-stack" style={{ gap: "14px" }}>
      {/* Compact Header + Tabs */}
      <section
        className="card"
        style={{
          padding: "16px 20px 0",
          background: "linear-gradient(120deg, #ffffff 0%, #f5f8ff 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            flexWrap: "wrap",
            paddingBottom: "14px",
          }}
        >
          <div className="student-mgmt-heading">
            {onBack && (
              <button className="icon-button" onClick={onBack} aria-label="Quay lại">
                <Icon name="arrow" className="rotate-left" />
              </button>
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span className="eyebrow purple" style={{ marginBottom: 0 }}>
                  <Icon name="school" size={14} /> {classId ? `LỚP ${classLabel ?? classId}` : "QUẢN LÝ HỌC SINH"}
                </span>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "3px 10px",
                    borderRadius: "999px",
                    background: "#f3effb",
                    color: "#5b21b6",
                    fontSize: "11px",
                    fontWeight: 750,
                  }}
                >
                  {scopedStudents.length} học sinh
                </span>
                {serverManaged && classId && (
                  <>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "3px 10px",
                        borderRadius: "999px",
                        background: "#ecfeff",
                        color: "#0e7490",
                        fontSize: "11px",
                        fontWeight: 750,
                      }}
                    >
                      {materials.length} tài liệu
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "3px 10px",
                        borderRadius: "999px",
                        background: "#fef3c7",
                        color: "#92400e",
                        fontSize: "11px",
                        fontWeight: 750,
                      }}
                    >
                      {courseLessons.length} bài học
                    </span>
                  </>
                )}
              </div>
              <h1 style={{ margin: "6px 0 2px", fontSize: "20px", lineHeight: 1.25 }}>
                {classTitle ?? "Hồ sơ lớp học"}
              </h1>
              {classSubtitle && (
                <p style={{ margin: 0, fontSize: "12.5px", color: "#6b7280" }}>{classSubtitle}</p>
              )}
              {(classStartDate || classEndDate) && (
                <p style={{ margin: "3px 0 0", fontSize: "12px", color: "#6d28d9", fontWeight: 650 }}>
                  📅 Thời gian lớp: {classStartDate ? new Date(classStartDate).toLocaleDateString("vi-VN") : "—"} → {classEndDate ? new Date(classEndDate).toLocaleDateString("vi-VN") : "Chưa đặt"}
                </p>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            {onOpenQr && (
              <button
                type="button"
                className="secondary-button"
                onClick={onOpenQr}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  color: "#7c3aed",
                  borderColor: "#d8b4fe",
                  background: "#faf5ff",
                  fontWeight: 750,
                }}
                title="Xem và tải mã QR tham gia lớp học"
              >
                <span>📷</span>
                <span>Mã QR lớp</span>
              </button>
            )}
            {activeTab === "materials" && serverManaged && classId ? (
              <button className="primary-button" onClick={() => setShowUploadMaterialModal(true)}>
                <Icon name="plus" /> Đăng tài liệu
              </button>
            ) : (activeTab === "lessons" || activeTab === "stats") && serverManaged && classId ? null : (
              <button className="primary-button" onClick={() => setModal({ mode: "add" })}>
                <Icon name="plus" /> Thêm học sinh
              </button>
            )}
          </div>
        </div>

        {serverManaged && classId && (
          <div
            role="tablist"
            aria-label="Chức năng lớp học"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              borderTop: "1px solid #ede9f5",
              paddingTop: "10px",
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "students"}
              onClick={() => setActiveTab("students")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 14px 10px",
                border: 0,
                borderBottom: activeTab === "students" ? "2.5px solid #7c3aed" : "2.5px solid transparent",
                background: "transparent",
                color: activeTab === "students" ? "#6d28d9" : "#6b7280",
                fontSize: "13px",
                fontWeight: 750,
                cursor: "pointer",
              }}
            >
              <span>👥 Học sinh</span>
              <span
                style={{
                  padding: "1px 7px",
                  borderRadius: "999px",
                  background: activeTab === "students" ? "#ede9fe" : "#f3f0f8",
                  color: activeTab === "students" ? "#6d28d9" : "#6b7280",
                  fontSize: "11px",
                  fontWeight: 800,
                }}
              >
                {scopedStudents.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "materials"}
              onClick={() => setActiveTab("materials")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 14px 10px",
                border: 0,
                borderBottom: activeTab === "materials" ? "2.5px solid #7c3aed" : "2.5px solid transparent",
                background: "transparent",
                color: activeTab === "materials" ? "#6d28d9" : "#6b7280",
                fontSize: "13px",
                fontWeight: 750,
                cursor: "pointer",
              }}
            >
              <span>📚 Tài liệu công khai</span>
              <span
                style={{
                  padding: "1px 7px",
                  borderRadius: "999px",
                  background: activeTab === "materials" ? "#ede9fe" : "#f3f0f8",
                  color: activeTab === "materials" ? "#6d28d9" : "#6b7280",
                  fontSize: "11px",
                  fontWeight: 800,
                }}
              >
                {materials.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "lessons"}
              onClick={() => setActiveTab("lessons")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 14px 10px",
                border: 0,
                borderBottom: activeTab === "lessons" ? "2.5px solid #7c3aed" : "2.5px solid transparent",
                background: "transparent",
                color: activeTab === "lessons" ? "#6d28d9" : "#6b7280",
                fontSize: "13px",
                fontWeight: 750,
                cursor: "pointer",
              }}
            >
              <span>✨ Tạo bài học</span>
              <span
                style={{
                  padding: "1px 7px",
                  borderRadius: "999px",
                  background: activeTab === "lessons" ? "#ede9fe" : "#f3f0f8",
                  color: activeTab === "lessons" ? "#6d28d9" : "#6b7280",
                  fontSize: "11px",
                  fontWeight: 800,
                }}
              >
                {courseLessons.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "stats"}
              onClick={() => setActiveTab("stats")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 14px 10px",
                border: 0,
                borderBottom: activeTab === "stats" ? "2.5px solid #7c3aed" : "2.5px solid transparent",
                background: "transparent",
                color: activeTab === "stats" ? "#6d28d9" : "#6b7280",
                fontSize: "13px",
                fontWeight: 750,
                cursor: "pointer",
              }}
            >
              <span>📊 Thống kê</span>
            </button>
          </div>
        )}
      </section>

      {loadError && <p className="student-form-error" role="alert">{loadError}</p>}

      {activeTab === "stats" && serverManaged && classId ? (
        <section className="card" style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
            <div>
              <span className="section-kicker">📊 BÁO CÁO &amp; THỐNG KÊ LỚP HỌC</span>
              <h2 style={{ margin: "2px 0 0", fontSize: "16.5px" }}>Số lượng học sinh &amp; Kết quả học tập</h2>
            </div>
            {(classStartDate || classEndDate) && (
              <span
                style={{
                  padding: "4px 10px",
                  borderRadius: "8px",
                  background: "#f5f3ff",
                  color: "#6d28d9",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
              >
                📅 {classStartDate ? new Date(classStartDate).toLocaleDateString("vi-VN") : "—"} → {classEndDate ? new Date(classEndDate).toLocaleDateString("vi-VN") : "Chưa đặt"}
              </span>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px" }}>
            <CompactStat icon="users" tone="purple" value={String(scopedStudents.length)} label="SL học sinh" />
            <CompactStat icon="chart" tone="blue" value={String(courseLessons.length)} label="Bài học đã tạo" />
            <CompactStat
              icon="target"
              tone="green"
              value={(() => {
                const scored = learningStats.filter((s) => s.tenScaleScore !== null);
                if (scored.length === 0) return "—";
                const avg = scored.reduce((sum, s) => sum + (s.tenScaleScore ?? 0), 0) / scored.length;
                return `${avg.toFixed(1)} / 10`;
              })()}
              label="Điểm học tập TB"
            />
            <CompactStat
              icon="flame"
              tone="orange"
              value={String(learningStats.filter((s) => s.rating === "Xuất sắc" || s.rating === "Đang tiến bộ").length)}
              label="Đạt Khá / Xuất sắc"
            />
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "660px", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#f8f7fa", color: "#6b7280", fontSize: "11px", textTransform: "uppercase", textAlign: "left" }}>
                  <th style={{ padding: "10px 12px", borderRadius: "8px 0 0 8px", width: "56px" }}>STT</th>
                  <th style={{ padding: "10px 12px" }}>Họ tên học sinh</th>
                  <th style={{ padding: "10px 12px" }}>Bài học đã xong</th>
                  <th style={{ padding: "10px 12px" }}>Điểm học tập</th>
                  <th style={{ padding: "10px 12px", borderRadius: "0 8px 8px 0" }}>Đánh giá</th>
                </tr>
              </thead>
              <tbody>
                {learningStats.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: "28px 12px", textAlign: "center", color: "#6b7280" }}>
                      Chưa có học sinh nào trong lớp để thống kê kết quả học tập.
                    </td>
                  </tr>
                ) : (
                  learningStats.map((row, idx) => {
                    const pillColor =
                      row.rating === "Xuất sắc"
                        ? { bg: "#ecfdf5", color: "#047857" }
                        : row.rating === "Đang tiến bộ"
                        ? { bg: "#eff6ff", color: "#1d4ed8" }
                        : row.rating === "Ổn định"
                        ? { bg: "#fefce8", color: "#a16207" }
                        : row.rating === "Cần hỗ trợ"
                        ? { bg: "#fef2f2", color: "#dc2626" }
                        : { bg: "#f3f4f6", color: "#6b7280" };
                    return (
                      <tr key={row.studentId} style={{ borderBottom: "1px solid #efedf2" }}>
                        <td style={{ padding: "12px", fontWeight: 800, color: "#6d28d9" }}>{idx + 1}</td>
                        <td style={{ padding: "12px" }}>
                          <strong style={{ display: "block", color: "#1f1833" }}>{row.fullName}</strong>
                          <small style={{ color: "#6b7280", fontSize: "11px" }}>
                            {row.studentCode || row.email}
                          </small>
                        </td>
                        <td style={{ padding: "12px", color: "#374151", fontWeight: 600 }}>
                          {row.lessonsDone} / {row.totalClassLessons} bài
                          {row.totalClassAssignments > 0 && (
                            <small style={{ display: "block", color: "#6b7280", fontWeight: 400, fontSize: "11px" }}>
                              {row.assignmentsDone}/{row.totalClassAssignments} bài tập lớp
                            </small>
                          )}
                        </td>
                        <td style={{ padding: "12px" }}>
                          {row.tenScaleScore !== null ? (
                            <strong style={{ fontSize: "14.5px", color: "#4c1d95" }}>{row.tenScaleScore} / 10</strong>
                          ) : row.quizScore > 0 ? (
                            <strong style={{ fontSize: "13.5px", color: "#4c1d95" }}>{row.quizScore} điểm</strong>
                          ) : (
                            <span style={{ color: "#9ca3af" }}>Chưa có điểm</span>
                          )}
                        </td>
                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 9px",
                              borderRadius: "999px",
                              background: pillColor.bg,
                              color: pillColor.color,
                              fontSize: "11px",
                              fontWeight: 800,
                              marginBottom: "4px",
                            }}
                          >
                            {row.rating}
                          </span>
                          <div style={{ fontSize: "12px", color: "#4b5563", lineHeight: 1.4 }}>{row.evaluation}</div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : activeTab === "lessons" && serverManaged && classId ? (
        <TeacherLessonBuilder
          classroomId={classId}
          lessons={courseLessons}
          loading={lessonsLoading}
          onLessonsChange={setCourseLessons}
          onToast={(msg) => showToast(msg)}
        />
      ) : activeTab === "materials" && serverManaged && classId ? (
        <ClassroomMaterialsPanel
          classroomId={classId}
          materials={materials}
          loading={materialsLoading}
          onMaterialsChange={setMaterials}
          onToast={(msg) => showToast(msg)}
          showUploadModal={showUploadMaterialModal}
          onOpenUpload={() => setShowUploadMaterialModal(true)}
          onCloseUpload={() => setShowUploadMaterialModal(false)}
        />
      ) : (
        <>
          {/* Dải thống kê gọn 1 hàng ngang */}
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
              gap: "10px",
            }}
          >
            <CompactStat icon="users" tone="purple" value={String(stats.total)} label="Tổng học sinh" />
            <CompactStat icon="target" tone="green" value={String(stats.averageScore)} label={`Điểm TB / ${MAX_SCORE}`} />
            <CompactStat icon="chart" tone="blue" value={`${stats.averageProgress}%`} label="Tiến độ TB" />
            <CompactStat icon="flame" tone="orange" value={String(stats.needSupport)} label="Cần hỗ trợ" />
          </section>

          <section className="card student-mgmt-card" style={{ padding: "18px 20px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <span className="section-kicker">DANH SÁCH HỌC SINH</span>
                <h2 style={{ margin: "2px 0 0", fontSize: "15.5px" }}>Quản lý điểm · tiến độ · trạng thái</h2>
              </div>

              {serverManaged && (
                <form
                  onSubmit={(event) => void handleAddByCode(event)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    flexWrap: "wrap",
                    padding: "5px",
                    border: "1px solid #e9e2f6",
                    borderRadius: "12px",
                    background: "#faf8ff",
                  }}
                >
                  <input
                    aria-label="Mã ID học sinh"
                    value={inviteCode}
                    onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
                    maxLength={11}
                    placeholder="Nhập mã HS-00000001..."
                    disabled={inviting}
                    style={{
                      width: "175px",
                      height: "34px",
                      padding: "0 10px",
                      border: "1px solid #dfd7ee",
                      borderRadius: "8px",
                      background: "#ffffff",
                      fontSize: "12px",
                      textTransform: "uppercase",
                      outline: "none",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={inviting}
                    style={{
                      height: "34px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: 0,
                      background: "#7c3aed",
                      color: "#ffffff",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <Icon name="plus" size={14} />
                    <span>{inviting ? "Đang thêm..." : "Thêm nhanh"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendInvite()}
                    disabled={inviting}
                    title="Gửi lời mời để học sinh tự xác nhận"
                    style={{
                      height: "34px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: "1px solid #d8b4fe",
                      background: "#ffffff",
                      color: "#6d28d9",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Gửi lời mời
                  </button>
                </form>
              )}
            </div>

            <div className="student-mgmt-toolbar" style={{ marginTop: "14px" }}>
              <div className="search-box">
                <Icon name="search" size={16} />
                <input
                  type="text"
                  placeholder="Tìm theo tên, email, phụ huynh..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Tìm kiếm học sinh"
                />
              </div>
              {!classId && (
                <select className="toolbar-select" value={classFilter} onChange={(event) => setClassFilter(event.target.value)} aria-label="Lọc theo lớp">
                  <option value="all">Tất cả lớp</option>
                  {classes.map((className) => <option key={className} value={className}>Lớp {className}</option>)}
                </select>
              )}
              <select className="toolbar-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | StudentStatus)} aria-label="Lọc theo trạng thái">
                <option value="all">Tất cả trạng thái</option>
                {studentStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              <span className="student-mgmt-count" style={{ marginLeft: "auto" }}>
                {filtered.length} / {scopedStudents.length} học sinh
              </span>
            </div>

            <div className="student-mgmt-table-wrap">
              <div className="student-mgmt-table">
                <div className="smt-head">
                  <span>Học sinh</span>
                  <span>Thông tin cá nhân</span>
                  <span>Điểm</span>
                  <span>Tiến độ</span>
                  <span>Trạng thái</span>
                  <span>Thao tác</span>
                </div>
                {filtered.length === 0 ? (
                  <div className="smt-empty">
                    <Icon name="search" size={26} />
                    <strong>{serverManaged ? "Lớp học chưa có học sinh nào" : "Không tìm thấy học sinh"}</strong>
                    <p>{serverManaged ? "Nhập mã ID học sinh ở góc trên, gửi mã QR lớp, hoặc nạp nhanh 5 học sinh mẫu để thử nghiệm." : "Thử thay đổi bộ lọc hoặc từ khoá tìm kiếm."}</p>
                    {serverManaged && classId && (
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => void handleSeedStudents()}
                        disabled={seeding}
                        style={{ marginTop: "12px", display: "inline-flex", alignItems: "center", gap: "6px" }}
                      >
                        <Icon name="sparkles" size={15} />
                        {seeding ? "Đang nạp học sinh..." : "⚡ Nạp nhanh 5 học sinh mẫu"}
                      </button>
                    )}
                  </div>
                ) : (
                  filtered.map((student) => (
                    <div
                      className="smt-row"
                      key={student.id}
                      onClick={() => setDetail(student)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") setDetail(student);
                      }}
                    >
                      <span className="smt-student">
                        <i className="student-avatar smt-avatar">{initialsOf(student.fullName)}</i>
                        <span className="smt-student-copy">
                          <strong>{student.fullName}</strong>
                          <small>{student.email}</small>
                          {student.studentCode && <small className="student-code">Mã ID: <strong>{student.studentCode}</strong></small>}
                          <span className="class-chip">Lớp {student.className}</span>
                        </span>
                      </span>
                      <span className="smt-info">
                        <span><Icon name="calendar" /> {formatDate(student.birthDate)} · {ageOf(student.birthDate)} · {student.gender}</span>
                        <span><Icon name="users" /> {student.parentName}</span>
                        <span><Icon name="phone" /> {student.parentPhone}</span>
                      </span>
                      <span className="smt-score">
                        {student.score}
                        <small>Điểm tích luỹ</small>
                      </span>
                      <span className="smt-progress">
                        <i><b style={{ width: `${progressOf(student)}%` }} /></i>
                        <span>{progressOf(student)}%</span>
                      </span>
                      {serverManaged ? (
                        <span className="student-status-readonly">{student.status}</span>
                      ) : (
                        <StatusSelect value={student.status} onChange={(status) => updateStatus(student.id, status)} />
                      )}
                      <span className="smt-actions" onClick={(event) => event.stopPropagation()}>
                        <button className="smt-action" aria-label={`Sửa ${student.fullName}`} onClick={() => setModal({ mode: "edit", student })}>
                          <Icon name="edit" size={15} />
                        </button>
                        <button className="smt-action danger" aria-label={`Xoá ${student.fullName}`} onClick={() => setConfirmDelete(student)}>
                          <Icon name="trash" size={15} />
                        </button>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {modal && (
        <StudentFormModal
          modal={modal}
          classes={classes}
          lockedClass={classLabel ?? classId}
          onClose={() => setModal(null)}
          onSaved={async (student) => {
            await saveStudent(student);
            setModal(null);
          }}
        />
      )}

      {detail && (
        <StudentDrawer
          student={detail}
          onClose={() => setDetail(null)}
          onEdit={() => { setModal({ mode: "edit", student: detail }); setDetail(null); }}
          onDelete={() => { setConfirmDelete(detail); setDetail(null); }}
          onStatusChange={(status) => updateStatus(detail.id, status)}
        />
      )}

      {confirmDelete && (
        <ConfirmDeleteDialog
          student={confirmDelete}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => removeStudent(confirmDelete.id)}
        />
      )}

      {inviteNotice && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 9999,
            display: "inline-flex",
            alignItems: "center",
            gap: "10px",
            padding: "12px 18px",
            borderRadius: "14px",
            background: "linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%)",
            color: "#ffffff",
            fontSize: "13px",
            fontWeight: 700,
            boxShadow: "0 12px 32px rgba(76, 29, 149, 0.32)",
            maxWidth: "min(420px, 90vw)",
            pointerEvents: "none",
          }}
        >
          <Icon name="check" size={16} />
          <span>{inviteNotice}</span>
        </div>
      )}
    </div>
  );
}

function progressOf(student: Student) {
  if (student.totalLessons <= 0) return 0;
  return Math.round((student.lessonsCompleted / student.totalLessons) * 100);
}

function CompactStat({ icon, tone, value, label }: { icon: "users" | "target" | "chart" | "flame"; tone: string; value: string; label: string }) {
  return (
    <article
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "11px 14px",
        border: "1px solid #ece8f3",
        borderRadius: "14px",
        background: "#ffffff",
        boxShadow: "0 2px 8px rgba(65, 45, 105, 0.04)",
      }}
    >
      <span
        className={`stat-icon ${tone}`}
        style={{ width: "36px", height: "36px", borderRadius: "10px", flex: "0 0 auto" }}
      >
        <Icon name={icon} size={17} />
      </span>
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <strong style={{ fontSize: "17px", lineHeight: 1.15, color: "#1f1833" }}>{value}</strong>
        <span style={{ fontSize: "11px", color: "#7b7386", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {label}
        </span>
      </div>
    </article>
  );
}

function statusTone(status: StudentStatus) {
  switch (status) {
    case "Xuất sắc": return "excellent";
    case "Đang tiến bộ": return "progressing";
    case "Ổn định": return "stable";
    case "Cần hỗ trợ": return "support";
  }
}

function StatusSelect({ value, onChange }: { value: StudentStatus; onChange: (status: StudentStatus) => void }) {
  return (
    <select
      className={`status-select ${statusTone(value)}`}
      value={value}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.target.value as StudentStatus)}
      aria-label="Thay đổi trạng thái"
    >
      {studentStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
    </select>
  );
}

export function StudentFormModal({ modal, classes, lockedClass, onClose, onSaved }: { modal: Exclude<ModalState, null>; classes: string[]; lockedClass?: string; onClose: () => void; onSaved: (student: Student) => Promise<void> | void }) {
  const editing = modal.mode === "edit" ? modal.student : null;
  const [form, setForm] = useState({
    fullName: editing?.fullName ?? "",
    email: editing?.email ?? "",
    birthDate: editing?.birthDate ?? "",
    gender: (editing?.gender ?? "Nữ") as "Nam" | "Nữ",
    className: editing?.className ?? lockedClass ?? classes[0] ?? "1A",
    parentName: editing?.parentName ?? "",
    parentPhone: editing?.parentPhone ?? "",
    interest: editing?.interest ?? studentThemes[0].label,
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function setField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!form.fullName.trim()) return setError("Vui lòng nhập họ và tên học sinh.");
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Email không hợp lệ.");
    if (!form.parentPhone.trim()) return setError("Vui lòng nhập số điện thoại phụ huynh.");

    const score = editing ? editing.score : 0;
    const lessonsCompleted = editing ? editing.lessonsCompleted : 0;
    const totalLessons = editing ? editing.totalLessons : 40;
    const status = editing ? editing.status : "Ổn định";

    setError("");
    setSubmitting(true);
    try {
      await onSaved({
        id: editing?.id ?? `hs-${Date.now().toString(36)}`,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        birthDate: form.birthDate,
        gender: form.gender,
        className: lockedClass ?? (form.className.trim() || "1A"),
        parentName: form.parentName.trim(),
        parentPhone: form.parentPhone.trim(),
        score,
        lessonsCompleted,
        totalLessons,
        lastActive: editing?.lastActive ?? new Date().toISOString().slice(0, 10),
        status,
        interest: form.interest,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu học sinh vào hệ thống.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="student-modal-backdrop" onClick={onClose}>
      <form className="student-modal" onSubmit={handleSubmit} onClick={(event) => event.stopPropagation()}>
        <div className="student-modal-heading">
          <div>
            <span className="section-kicker">{editing ? "CẬP NHẬT HỒ SƠ" : "HỒ SƠ MỚI"}</span>
            <h2>{editing ? "Sửa thông tin học sinh" : "Thêm học sinh mới"}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </div>

        <div className="student-form">
          <label className="full">
            Họ và tên
            <input type="text" value={form.fullName} onChange={(event) => setField("fullName", event.target.value)} placeholder="VD: Nguyễn Minh Anh" required />
          </label>
          <label className="full">
            Email
            <input type="email" value={form.email} onChange={(event) => setField("email", event.target.value)} placeholder="VD: minhanh@smartlotus.edu.vn" required />
          </label>
          <label>
            Ngày sinh
            <input type="date" value={form.birthDate} onChange={(event) => setField("birthDate", event.target.value)} />
          </label>
          <label>
            Giới tính
            <select value={form.gender} onChange={(event) => setField("gender", event.target.value)}>
              <option value="Nữ">Nữ</option>
              <option value="Nam">Nam</option>
            </select>
          </label>
          <label className="full">
            Lớp học
            {lockedClass ? (
              <input type="text" value={`Lớp ${lockedClass}`} readOnly />
            ) : (
              <>
                <input type="text" value={form.className} onChange={(event) => setField("className", event.target.value)} list="student-classes" placeholder="VD: 1A" />
                <datalist id="student-classes">{classes.map((className) => <option key={className} value={className} />)}</datalist>
              </>
            )}
          </label>
          <label>
            Tên phụ huynh
            <input type="text" value={form.parentName} onChange={(event) => setField("parentName", event.target.value)} placeholder="VD: Nguyễn Văn Tuấn" />
          </label>
          <label>
            SĐT phụ huynh
            <input type="tel" value={form.parentPhone} onChange={(event) => setField("parentPhone", event.target.value)} placeholder="VD: 0912 345 678" required />
          </label>
          <label className="full">
            Chủ đề / Sở thích yêu thích (Phục vụ AI cá nhân hóa đề)
            <select value={form.interest} onChange={(event) => setField("interest", event.target.value)}>
              {studentThemes.map((th) => (
                <option key={th.id} value={th.label}>
                  {th.emoji} {th.label} ({th.examples})
                </option>
              ))}
            </select>
          </label>
          {error && <p className="student-form-error">{error}</p>}
        </div>

        <div className="student-modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={submitting}>Hủy</button>
          <button type="submit" className="primary-button" disabled={submitting}>
            {submitting ? "Đang lưu vào CSDL..." : (editing ? "Lưu thay đổi" : "Thêm học sinh")}
          </button>
        </div>
      </form>
    </div>
  );
}

function StudentDrawer({ student, onClose, onEdit, onDelete, onStatusChange }: { student: Student; onClose: () => void; onEdit: () => void; onDelete: () => void; onStatusChange: (status: StudentStatus) => void }) {
  const progress = progressOf(student);
  return (
    <div className="student-drawer-backdrop" onClick={onClose}>
      <aside className="student-drawer" onClick={(event) => event.stopPropagation()}>
        <div className="student-drawer-top">
          <span className="section-kicker">HỒ SƠ HỌC SINH</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </div>

        <div className="student-drawer-head">
          <i className="student-avatar smt-avatar lg">{initialsOf(student.fullName)}</i>
          <div>
            <strong>{student.fullName}</strong>
            <span className="class-chip">Lớp {student.className}</span>
          </div>
        </div>

        <div className="student-drawer-status">
          <span>Trạng thái học tập</span>
          <StatusSelect value={student.status} onChange={onStatusChange} />
        </div>

        <div className="student-drawer-section">
          <h3><Icon name="users" size={15} /> Thông tin cá nhân</h3>
          <dl>
            <div><dt>Email</dt><dd>{student.email}</dd></div>
            <div><dt>Ngày sinh</dt><dd>{formatDate(student.birthDate)} · {ageOf(student.birthDate)}</dd></div>
            <div><dt>Giới tính</dt><dd>{student.gender}</dd></div>
            <div><dt>Phụ huynh</dt><dd>{student.parentName}</dd></div>
            <div><dt>SĐT phụ huynh</dt><dd>{student.parentPhone}</dd></div>
            {student.interest && <div><dt>Chủ đề ưa thích</dt><dd>{student.interest}</dd></div>}
            <div><dt>Hoạt động gần nhất</dt><dd>{formatDate(student.lastActive)}</dd></div>
          </dl>
        </div>

        <div className="student-drawer-section">
          <h3><Icon name="chart" size={15} /> Kết quả học tập</h3>
          <div className="drawer-metric"><div><strong>{student.score}</strong><span>Điểm tích luỹ</span></div><div><strong>{progress}%</strong><span>Tiến độ</span></div><div><strong>{student.lessonsCompleted}/{student.totalLessons}</strong><span>Bài hoàn thành</span></div></div>
          <div className="drawer-progress"><i><b style={{ width: `${progress}%` }} /></i></div>
        </div>

        <div className="student-drawer-actions">
          <button type="button" className="secondary-button" onClick={onEdit}><Icon name="edit" size={16} /> Sửa hồ sơ</button>
          <button type="button" className="drawer-delete" onClick={onDelete}><Icon name="trash" size={16} /> Xoá</button>
        </div>
      </aside>
    </div>
  );
}

function ConfirmDeleteDialog({ student, onCancel, onConfirm }: { student: Student; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="student-modal-backdrop" onClick={onCancel}>
      <div className="student-modal confirm-modal" onClick={(event) => event.stopPropagation()}>
        <span className="confirm-icon"><Icon name="trash" size={22} /></span>
        <h2>Xoá học sinh?</h2>
        <p>Bạn sắp xoá hồ sơ của <strong>{student.fullName}</strong>. Hành động này không thể hoàn tác.</p>
        <div className="student-modal-actions">
          <button type="button" className="secondary-button" onClick={onCancel}>Giữ lại</button>
          <button type="button" className="primary-button danger" onClick={onConfirm}>Xoá học sinh</button>
        </div>
      </div>
    </div>
  );
}
