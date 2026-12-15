"use client";

import { useEffect, useMemo, useState } from "react";
import type { Assignment } from "@/lib/assignment-data";
import { smartLotusApi, type ClassroomInvitation, type ClassroomMaterialItem } from "@/lib/api";
import type { Classroom } from "@/lib/student-data";
import type { CourseLessonRecord } from "@/lib/course-lesson-types";
import { Icon } from "./icons";
import QrScannerModal from "./qr-scanner-modal";
import { MATERIAL_CATEGORIES, MaterialReaderModal } from "./classroom-materials-section";
import ClassroomLessonReaderModal from "./classroom-lesson-reader-modal";
import StudentPracticeModal from "./student-practice-modal";

async function loadStudentClassroomData() {
  return Promise.all([
    smartLotusApi.getClassrooms("regular"),
    smartLotusApi.getAssignments(),
    smartLotusApi.getStudentCode(),
    smartLotusApi.getClassroomInvitations(),
    smartLotusApi.getPublicMaterials().catch(() => ({ materials: [] as ClassroomMaterialItem[] })),
    smartLotusApi.getCourseLessons().catch(() => ({ lessons: [] as CourseLessonRecord[] })),
  ]);
}

export default function StudentClassrooms({ onStartAssignment }: { onStartAssignment: (assignment: Assignment) => void }) {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [invitations, setInvitations] = useState<ClassroomInvitation[]>([]);
  const [publicMaterials, setPublicMaterials] = useState<ClassroomMaterialItem[]>([]);
  const [courseLessons, setCourseLessons] = useState<CourseLessonRecord[]>([]);
  const [studentCode, setStudentCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [activeTab, setActiveTab] = useState<"classes" | "materials">("classes");
  const [cardTabs, setCardTabs] = useState<Record<string, "assignments" | "lessons" | "materials">>({});
  const [materialSearch, setMaterialSearch] = useState("");
  const [readingMaterial, setReadingMaterial] = useState<ClassroomMaterialItem | null>(null);
  const [readingLesson, setReadingLesson] = useState<CourseLessonRecord | null>(null);
  const [practiceTarget, setPracticeTarget] = useState<{
    classroomId: number;
    classroomName: string;
    lessons: CourseLessonRecord[];
  } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function refresh() {
    try {
      const [classData, assignmentData, codeData, inviteData, materialData, lessonData] = await loadStudentClassroomData();
      setClassrooms(classData.classrooms);
      setAssignments(assignmentData.assignments);
      setStudentCode(codeData.studentCode);
      setInvitations(inviteData.invitations);
      setPublicMaterials(materialData.materials);
      setCourseLessons(lessonData.lessons);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải lớp học và bài tập");
    } finally {
      setLoading(false);
    }
  }

  async function submitJoinCode(code: string) {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setError("Nhập mã lớp do giáo viên chia sẻ.");
      return;
    }
    setJoining(true);
    setError("");
    try {
      const res = await smartLotusApi.joinClassroom(cleanCode);
      setNotice(`Tham gia lớp ${res.classroom.name} thành công!`);
      setJoinCode("");
      setLoading(true);
      await refresh();
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Không thể tham gia lớp học");
    } finally {
      setJoining(false);
    }
  }

  useEffect(() => {
    let active = true;
    const urlParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const codeFromUrl = urlParams?.get("joinCode") || urlParams?.get("code");
    const cleanCode = codeFromUrl ? codeFromUrl.trim().toUpperCase() : "";

    if (cleanCode && typeof window !== "undefined") {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const runInitialLoad = async () => {
      try {
        if (cleanCode) {
          const joinRes = await smartLotusApi.joinClassroom(cleanCode);
          if (active) setNotice(`Tham gia lớp ${joinRes.classroom.name} thành công!`);
        }
      } catch (joinError) {
        if (active) setError(joinError instanceof Error ? joinError.message : "Không thể tham gia lớp học");
      }

      try {
        const [classData, assignmentData, codeData, inviteData, materialData, lessonData] = await loadStudentClassroomData();
        if (!active) return;
        setClassrooms(classData.classrooms);
        setAssignments(assignmentData.assignments);
        setStudentCode(codeData.studentCode);
        setInvitations(inviteData.invitations);
        setPublicMaterials(materialData.materials);
        setCourseLessons(lessonData.lessons);
      } catch (loadError: unknown) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Không thể tải lớp học và bài tập");
      } finally {
        if (active) setLoading(false);
      }
    };

    void runInitialLoad();

    return () => { active = false; };
  }, []);

  async function joinClass(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitJoinCode(joinCode);
  }

  function handleQrScanned(detectedCode: string) {
    setShowScanner(false);
    setJoinCode(detectedCode);
    void submitJoinCode(detectedCode);
  }

  async function respondToInvite(invitation: ClassroomInvitation, decision: "accepted" | "declined") {
    setError("");
    try {
      await smartLotusApi.respondToClassroomInvitation(invitation.id, decision);
      setInvitations((current) => current.filter((item) => item.id !== invitation.id));
      if (decision === "accepted") {
        setLoading(true);
        await refresh();
      }
    } catch (responseError) {
      setError(responseError instanceof Error ? responseError.message : "Không thể phản hồi lời mời");
    }
  }

  async function copyStudentCode() {
    try {
      await navigator.clipboard.writeText(studentCode);
      setNotice("Đã sao chép mã ID. Hãy gửi mã này cho giáo viên.");
    } catch {
      setError("Không thể sao chép tự động. Hãy chọn và sao chép mã ID hiển thị.");
    }
  }

  const assignmentsByClass = useMemo(() => {
    const map = new Map<string, Assignment[]>();
    for (const assignment of assignments) {
      const group = map.get(assignment.classroomId ?? "") ?? [];
      group.push(assignment);
      map.set(assignment.classroomId ?? "", group);
    }
    return map;
  }, [assignments]);

  const materialsByClass = useMemo(() => {
    const map = new Map<string, ClassroomMaterialItem[]>();
    for (const mat of publicMaterials) {
      const key = String(mat.classroomId);
      const group = map.get(key) ?? [];
      group.push(mat);
      map.set(key, group);
    }
    return map;
  }, [publicMaterials]);

  const lessonsByClass = useMemo(() => {
    const map = new Map<string, CourseLessonRecord[]>();
    for (const lesson of courseLessons) {
      const key = String(lesson.classroomId ?? "");
      const group = map.get(key) ?? [];
      group.push(lesson);
      map.set(key, group);
    }
    return map;
  }, [courseLessons]);

  const filteredPublicMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase();
    if (!q) return publicMaterials;
    return publicMaterials.filter((m) =>
      m.title.toLowerCase().includes(q) ||
      (m.description || "").toLowerCase().includes(q) ||
      (m.classroomName || "").toLowerCase().includes(q) ||
      m.teacherName.toLowerCase().includes(q)
    );
  }, [publicMaterials, materialSearch]);

  return (
    <div className="view-stack" style={{ gap: "14px" }}>
      <section
        className="card"
        style={{
          padding: "16px 20px 0",
          background: "linear-gradient(120deg, #ffffff 0%, #f5f8ff 100%)",
          overflow: "hidden",
        }}
      >
        <div style={{ paddingBottom: "14px" }}>
          <span className="eyebrow purple" style={{ marginBottom: 0 }}>
            <Icon name="school" size={14} /> LỚP HỌC CỦA TÔI
          </span>
          <h1 style={{ margin: "6px 0 2px", fontSize: "20px" }}>Lớp học &amp; Tài liệu</h1>
          <p style={{ margin: 0, fontSize: "12.5px", color: "#6b7280" }}>
            Tham gia lớp bằng mã hoặc QR, làm bài tập được giao và đọc tài liệu công khai từ giáo viên.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Mục lớp học"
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
            aria-selected={activeTab === "classes"}
            onClick={() => setActiveTab("classes")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 14px 10px",
              border: 0,
              borderBottom: activeTab === "classes" ? "2.5px solid #7c3aed" : "2.5px solid transparent",
              background: "transparent",
              color: activeTab === "classes" ? "#6d28d9" : "#6b7280",
              fontSize: "13px",
              fontWeight: 750,
              cursor: "pointer",
            }}
          >
            <span>🏫 Lớp của tôi</span>
            <span
              style={{
                padding: "1px 7px",
                borderRadius: "999px",
                background: activeTab === "classes" ? "#ede9fe" : "#f3f0f8",
                color: activeTab === "classes" ? "#6d28d9" : "#6b7280",
                fontSize: "11px",
                fontWeight: 800,
              }}
            >
              {classrooms.length}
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
              {publicMaterials.length}
            </span>
          </button>
        </div>
      </section>

      {error && <p className="student-form-error" role="alert">{error}</p>}

      {invitations.map((invitation) => (
        <section className="card classroom-invitation-notice" key={invitation.id} role="alert" aria-live="polite">
          <span className="student-class-empty-icon"><Icon name="bell" size={20} /></span>
          <div>
            <span className="section-kicker">LỜI MỜI VÀO LỚP</span>
            <h2>{invitation.teacherName} mời bạn vào {invitation.classroomName} ({invitation.classroomLabel})</h2>
            <p>Môn {invitation.subject}. Chấp nhận để xem lớp và các bài tập được giao.</p>
          </div>
          <div className="classroom-invitation-actions">
            <button className="secondary-button" onClick={() => void respondToInvite(invitation, "declined")}>Từ chối</button>
            <button className="primary-button" onClick={() => void respondToInvite(invitation, "accepted")}>Chấp nhận</button>
          </div>
        </section>
      ))}

      {activeTab === "materials" ? (
        <section className="card" style={{ padding: "20px 22px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "14px",
              flexWrap: "wrap",
              marginBottom: "16px",
            }}
          >
            <div>
              <span className="section-kicker">🌐 THƯ VIỆN CÔNG KHAI</span>
              <h2 style={{ margin: "2px 0 0", fontSize: "16px" }}>Tài liệu đọc nhanh ({filteredPublicMaterials.length})</h2>
              <p style={{ margin: "3px 0 0", fontSize: "12px", color: "#6b7280" }}>
                Tài liệu công khai được giáo viên chia sẻ để học sinh đọc và ôn tập trực tiếp.
              </p>
            </div>
            <div className="search-box" style={{ width: "260px" }}>
              <Icon name="search" size={15} />
              <input
                type="text"
                placeholder="Tìm tài liệu, tên lớp, giáo viên..."
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                aria-label="Tìm tài liệu công khai"
                style={{ border: 0, outline: 0, flex: 1, minWidth: 0, background: "transparent", fontSize: "12px" }}
              />
            </div>
          </div>

          {loading ? (
            <div className="smt-empty"><p>Đang tải tài liệu công khai...</p></div>
          ) : filteredPublicMaterials.length === 0 ? (
            <div className="smt-empty" style={{ padding: "36px 20px" }}>
              <span style={{ fontSize: "30px" }}>📚</span>
              <strong>{publicMaterials.length === 0 ? "Chưa có tài liệu công khai nào" : "Không tìm thấy tài liệu phù hợp"}</strong>
              <p>Giáo viên sẽ đăng tài liệu công khai tại các lớp học để bạn đọc trực tiếp tại đây.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(265px, 1fr))", gap: "14px" }}>
              {filteredPublicMaterials.map((mat) => {
                const meta = MATERIAL_CATEGORIES[mat.category] ?? MATERIAL_CATEGORIES.document;
                return (
                  <article
                    key={mat.id}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      padding: "15px",
                      border: "1.5px solid #ece5f7",
                      borderRadius: "15px",
                      background: "#ffffff",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "3px 8px",
                          borderRadius: "7px",
                          fontSize: "11px",
                          fontWeight: 750,
                          background: meta.bg,
                          color: meta.color,
                        }}
                      >
                        {meta.icon} {meta.label}
                      </span>
                      {mat.classroomName && (
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: "6px",
                            background: "#f5f3ff",
                            color: "#6d28d9",
                            fontSize: "11px",
                            fontWeight: 750,
                          }}
                        >
                          Lớp {mat.classroomName}
                        </span>
                      )}
                    </div>
                    <h3 style={{ margin: "2px 0 0", fontSize: "14.5px", fontWeight: 800, color: "#1f1833", lineHeight: 1.35 }}>
                      {mat.title}
                    </h3>
                    {mat.description && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: "12px",
                          color: "#6b7280",
                          lineHeight: 1.45,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {mat.description}
                      </p>
                    )}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", fontSize: "11px", color: "#8a8198", marginTop: "auto", paddingTop: "4px" }}>
                      <span>👨‍🏫 {mat.teacherName}</span>
                      {mat.fileName && <span>📎 {mat.fileName}</span>}
                      <span>🗓 {new Date(mat.createdAt).toLocaleDateString("vi-VN")}</span>
                    </div>
                    <div style={{ paddingTop: "8px", borderTop: "1px dashed #ede9f5" }}>
                      <button
                        type="button"
                        onClick={() => setReadingMaterial(mat)}
                        style={{
                          width: "100%",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          padding: "8px 12px",
                          borderRadius: "10px",
                          border: "1.5px solid #d8b4fe",
                          background: "#faf5ff",
                          color: "#6d28d9",
                          fontSize: "12.5px",
                          fontWeight: 750,
                          cursor: "pointer",
                        }}
                      >
                        <span>📖</span>
                        <span>Đọc tài liệu</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "14px",
            }}
          >
            <section
              className="card"
              style={{
                padding: "14px 16px",
                margin: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <span className="section-kicker">MÃ ID HỌC SINH</span>
                <h2 style={{ margin: "2px 0", fontSize: "17px", fontFamily: "monospace" }}>{studentCode || "Đang tải..."}</h2>
                <p style={{ margin: 0, fontSize: "11.5px", color: "#6b7280" }}>Gửi mã này cho giáo viên để được mời vào lớp.</p>
              </div>
              <button className="secondary-button" onClick={() => void copyStudentCode()} disabled={!studentCode}>
                Sao chép
              </button>
            </section>

            <form
              className="card"
              onSubmit={(event) => void joinClass(event)}
              style={{
                padding: "14px 16px",
                margin: 0,
                display: "flex",
                alignItems: "center",
              }}
            >
              <div style={{ width: "100%" }}>
                <span className="section-kicker">THAM GIA LỚP BẰNG MÃ / QR</span>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px", flexWrap: "wrap" }}>
                  <input
                    value={joinCode}
                    onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                    maxLength={12}
                    placeholder="Nhập mã lớp (VD: A1B2C3...)"
                    style={{
                      flex: 1,
                      minWidth: "140px",
                      minHeight: "38px",
                      padding: "0 11px",
                      border: "1px solid #e5e1eb",
                      borderRadius: "10px",
                      fontSize: "13px",
                      textTransform: "uppercase",
                    }}
                  />
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setShowScanner(true)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      color: "#7c3aed",
                      borderColor: "#d8b4fe",
                      background: "#faf5ff",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>📷</span>
                    <span>Quét QR</span>
                  </button>
                  <button className="primary-button" type="submit" disabled={joining} style={{ whiteSpace: "nowrap" }}>
                    {joining ? "Đang vào..." : "Vào lớp"}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {loading ? (
            <div className="card student-class-empty"><p>Đang tải lớp học...</p></div>
          ) : classrooms.length === 0 ? (
            <div className="card student-class-empty">
              <span className="student-class-empty-icon"><Icon name="school" size={22} /></span>
              <div>
                <h2>Bạn chưa tham gia lớp nào</h2>
                <p>Nhập mã lớp hoặc quét mã QR của giáo viên ở trên. Bạn cũng có thể chuyển sang tab &quot;Tài liệu công khai&quot; để đọc tài liệu ngay.</p>
              </div>
            </div>
          ) : (
            <section className="student-class-list">
              {classrooms.map((classroom) => {
                const classAssignments = assignmentsByClass.get(classroom.id) ?? [];
                const classLessons = lessonsByClass.get(classroom.id) ?? [];
                const classMaterials = materialsByClass.get(classroom.id) ?? [];
                const currentCardTab = cardTabs[classroom.id] ?? "assignments";
                return (
                  <article className="card student-class-card" key={classroom.id}>
                    <div className={`classroom-card-banner tone-${classroom.color}`}>
                      <span className="classroom-card-banner-title">{classroom.name}</span>
                    </div>
                    <div className="student-class-copy">
                      <h2>{classroom.name}</h2>
                      <p>{classroom.subject} · {classroom.teacherName ? `GV: ${classroom.teacherName}` : "Lớp của bạn"}</p>
                      {(classroom.startDate || classroom.endDate) && (
                        <p style={{ color: "#6d28d9", fontWeight: 650 }}>
                          📅 {classroom.startDate ? new Date(classroom.startDate).toLocaleDateString("vi-VN") : "—"} → {classroom.endDate ? new Date(classroom.endDate).toLocaleDateString("vi-VN") : "Chưa đặt"}
                        </p>
                      )}
                      {classroom.description && <p>{classroom.description}</p>}

                      <div
                        style={{
                          display: "flex",
                          gap: "4px",
                          margin: "12px 0 8px",
                          padding: "4px",
                          borderRadius: "10px",
                          background: "#f5f3fa",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setCardTabs((prev) => ({ ...prev, [classroom.id]: "assignments" }))}
                          style={{
                            flex: 1,
                            padding: "6px 8px",
                            border: 0,
                            borderRadius: "8px",
                            background: currentCardTab === "assignments" ? "#ffffff" : "transparent",
                            color: currentCardTab === "assignments" ? "#6d28d9" : "#6b7280",
                            boxShadow: currentCardTab === "assignments" ? "0 1px 4px rgba(0, 0, 0, 0.08)" : "none",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          📝 Bài tập ({classAssignments.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardTabs((prev) => ({ ...prev, [classroom.id]: "lessons" }))}
                          style={{
                            flex: 1,
                            padding: "6px 8px",
                            border: 0,
                            borderRadius: "8px",
                            background: currentCardTab === "lessons" ? "#ffffff" : "transparent",
                            color: currentCardTab === "lessons" ? "#6d28d9" : "#6b7280",
                            boxShadow: currentCardTab === "lessons" ? "0 1px 4px rgba(0, 0, 0, 0.08)" : "none",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          📖 Bài học ({classLessons.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardTabs((prev) => ({ ...prev, [classroom.id]: "materials" }))}
                          style={{
                            flex: 1,
                            padding: "6px 8px",
                            border: 0,
                            borderRadius: "8px",
                            background: currentCardTab === "materials" ? "#ffffff" : "transparent",
                            color: currentCardTab === "materials" ? "#6d28d9" : "#6b7280",
                            boxShadow: currentCardTab === "materials" ? "0 1px 4px rgba(0, 0, 0, 0.08)" : "none",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          📚 Tài liệu ({classMaterials.length})
                        </button>
                      </div>

                      {currentCardTab === "assignments" ? (
                        classAssignments.length === 0 ? (
                          <p style={{ margin: "10px 0 0" }}>Chưa có bài tập được giao.</p>
                        ) : (
                          classAssignments.map((assignment) => (
                            <div className="student-assignment-row" key={assignment.id}>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                  <strong>{assignment.title}</strong>
                                  {assignment.isAdaptive && (
                                    <span
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        background: "linear-gradient(135deg, #f5f3ff, #ede9fe)",
                                        color: "#6d28d9",
                                        border: "1px solid #ddd6fe",
                                        fontSize: "10px",
                                        fontWeight: 750,
                                        padding: "2px 7px",
                                        borderRadius: "6px",
                                      }}
                                    >
                                      <Icon name="sparkles" size={11} /> Đề cá nhân hóa AI
                                    </span>
                                  )}
                                </div>
                                <small>
                                  {assignment.topic} · Hạn nộp {new Date(assignment.dueDate).toLocaleString("vi-VN")}
                                  {assignment.personalizedTheme && ` · Đề theo sở thích: ${assignment.personalizedTheme}`}
                                </small>
                                {assignment.submission && <small>Đã nộp · {assignment.submission.correctAnswers}/{assignment.submission.totalQuestions} câu đúng</small>}
                              </div>
                              <button className="primary-button" disabled={Boolean(assignment.submission) || !assignment.questions?.length} onClick={() => onStartAssignment(assignment)}>
                                {assignment.submission ? "Đã nộp" : (assignment.isAdaptive ? "✨ Làm bài" : "Làm bài")}
                              </button>
                            </div>
                          ))
                        )
                      ) : currentCardTab === "lessons" ? (
                        classLessons.length === 0 ? (
                          <p style={{ margin: "10px 0 0" }}>Giáo viên chưa tạo bài học nào trong lớp này.</p>
                        ) : (
                          <>
                            <div style={{ margin: "6px 0 4px" }}>
                              <button
                                type="button"
                                onClick={() =>
                                  setPracticeTarget({
                                    classroomId: Number(classroom.id),
                                    classroomName: classroom.name,
                                    lessons: classLessons,
                                  })
                                }
                                style={{
                                  width: "100%",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  padding: "8px 12px",
                                  borderRadius: "10px",
                                  border: "1.5px solid #c4b5fd",
                                  background: "linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)",
                                  color: "#6d28d9",
                                  fontSize: "12px",
                                  fontWeight: 750,
                                  cursor: "pointer",
                                }}
                              >
                                <span>🎯 Tự tạo đề luyện tập theo các bài đã học</span>
                              </button>
                            </div>
                            {classLessons.map((lesson) => (
                              <div className="student-assignment-row" key={lesson.id}>
                                <div style={{ minWidth: 0 }}>
                                  <strong style={{ display: "block" }}>
                                    Bài {lesson.lessonNumber}: {lesson.title}
                                  </strong>
                                  <small>
                                    {lesson.miniTest.length > 0 ? `${lesson.miniTest.length} câu test cuối bài` : "Bài đọc"}
                                    {lesson.studentProgress ? ` · ✓ Đạt ${lesson.studentProgress.score}%` : ""}
                                  </small>
                                </div>
                                <button
                                  type="button"
                                  className="primary-button"
                                  onClick={() => setReadingLesson(lesson)}
                                  style={{ whiteSpace: "nowrap" }}
                                >
                                  {lesson.studentProgress ? "Xem lại" : "📖 Học ngay"}
                                </button>
                              </div>
                            ))}
                          </>
                        )
                      ) : classMaterials.length === 0 ? (
                        <p style={{ margin: "10px 0 0" }}>Giáo viên chưa đăng tài liệu công khai cho lớp này.</p>
                      ) : (
                        classMaterials.map((mat) => {
                          const meta = MATERIAL_CATEGORIES[mat.category] ?? MATERIAL_CATEGORIES.document;
                          return (
                            <div className="student-assignment-row" key={mat.id}>
                              <div style={{ minWidth: 0 }}>
                                <strong style={{ display: "block" }}>{meta.icon} {mat.title}</strong>
                                <small>{mat.fileName || meta.label}{mat.fileSize ? ` · ${mat.fileSize}` : ""}</small>
                              </div>
                              <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setReadingMaterial(mat)}
                                style={{ whiteSpace: "nowrap", color: "#7c3aed", borderColor: "#d8b4fe" }}
                              >
                                📖 Đọc
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}

      {showScanner && (
        <QrScannerModal
          onClose={() => setShowScanner(false)}
          onCodeDetected={handleQrScanned}
          onToast={setNotice}
        />
      )}

      {readingMaterial && (
        <MaterialReaderModal
          material={readingMaterial}
          onClose={() => setReadingMaterial(null)}
        />
      )}

      {readingLesson && (
        <ClassroomLessonReaderModal
          lesson={readingLesson}
          onClose={() => setReadingLesson(null)}
          onCompleted={(progress) => {
            setCourseLessons((prev) =>
              prev.map((item) =>
                item.id === readingLesson.id ? { ...item, studentProgress: progress } : item,
              ),
            );
          }}
          onToast={setNotice}
        />
      )}

      {practiceTarget && (
        <StudentPracticeModal
          classroomId={practiceTarget.classroomId}
          classroomName={practiceTarget.classroomName}
          lessons={practiceTarget.lessons}
          onClose={() => setPracticeTarget(null)}
          onToast={setNotice}
        />
      )}

      {notice && (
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
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}
