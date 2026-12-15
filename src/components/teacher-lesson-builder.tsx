"use client";

import { useMemo, useState } from "react";
import { smartLotusApi } from "@/lib/api";
import type {
  CourseLessonRecord,
  CourseMiniTestQuestion,
  GeneratedLessonContent,
} from "@/lib/course-lesson-types";
import { Icon } from "./icons";

const MAX_DOC_BYTES = 3.5 * 1024 * 1024;

type EditorDraft = {
  id?: number;
  lessonNumber: number;
  title: string;
  curriculumLevel: number;
  privateDocName: string;
  privateDocUrl: string;
  privateDocText: string;
  lessonContent: GeneratedLessonContent | null;
  miniTest: CourseMiniTestQuestion[];
  isPublished: boolean;
};

function makeEmptyDraft(nextNumber: number): EditorDraft {
  return {
    lessonNumber: Math.max(1, nextNumber),
    title: "",
    curriculumLevel: 1,
    privateDocName: "",
    privateDocUrl: "",
    privateDocText: "",
    lessonContent: null,
    miniTest: [],
    isPublished: true,
  };
}

function lessonToDraft(lesson: CourseLessonRecord): EditorDraft {
  return {
    id: lesson.id,
    lessonNumber: lesson.lessonNumber,
    title: lesson.title,
    curriculumLevel: lesson.curriculumLevel || 1,
    privateDocName: lesson.privateDocName ?? "",
    privateDocUrl: lesson.privateDocUrl ?? "",
    privateDocText: lesson.privateDocText ?? "",
    lessonContent: lesson.lessonContent ?? null,
    miniTest: Array.isArray(lesson.miniTest) ? lesson.miniTest : [],
    isPublished: lesson.isPublished,
  };
}

export default function TeacherLessonBuilder({
  classroomId,
  lessons,
  loading,
  onLessonsChange,
  onToast,
}: {
  classroomId: string | number;
  lessons: CourseLessonRecord[];
  loading: boolean;
  onLessonsChange: (next: CourseLessonRecord[]) => void;
  onToast: (msg: string) => void;
}) {
  const numericClassId = Number(classroomId);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<EditorDraft>(() => makeEmptyDraft(1));
  const [previewTab, setPreviewTab] = useState<"content" | "test">("content");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [privatePreviewOpen, setPrivatePreviewOpen] = useState(false);
  const [error, setError] = useState("");

  const nextAvailableNumber = useMemo(() => {
    const used = new Set(lessons.map((l) => l.lessonNumber));
    let i = 1;
    while (used.has(i)) i += 1;
    return i;
  }, [lessons]);

  function openNewLessonModal() {
    setError("");
    setPrivatePreviewOpen(false);
    setPreviewTab("content");
    setDraft(makeEmptyDraft(nextAvailableNumber));
    setModalOpen(true);
  }

  function openEditLessonModal(lesson: CourseLessonRecord) {
    setError("");
    setPrivatePreviewOpen(false);
    setPreviewTab("content");
    setDraft(lessonToDraft(lesson));
    setModalOpen(true);
  }

  function handlePrivateFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");

    if (file.size > MAX_DOC_BYTES) {
      setError(`Tệp "${file.name}" vượt quá 3.5 MB. Hãy chọn tệp nhỏ hơn hoặc dán nội dung trực tiếp.`);
      event.target.value = "";
      return;
    }

    const isPlainText =
      file.type.startsWith("text/") ||
      /\.(txt|md|csv|json|html)$/i.test(file.name);

    const dataReader = new FileReader();
    dataReader.onload = () => {
      const dataUrl = typeof dataReader.result === "string" ? dataReader.result : "";
      setDraft((prev) => ({
        ...prev,
        privateDocName: file.name,
        privateDocUrl: dataUrl,
        title: prev.title.trim() ? prev.title : file.name.replace(/\.[^.]+$/, ""),
      }));
    };
    dataReader.readAsDataURL(file);

    if (isPlainText) {
      const textReader = new FileReader();
      textReader.onload = () => {
        const text = typeof textReader.result === "string" ? textReader.result : "";
        if (text.trim()) {
          setDraft((prev) => ({ ...prev, privateDocText: text.slice(0, 12000) }));
        }
      };
      textReader.readAsText(file, "UTF-8");
    }

    onToast(`Đã nạp/thay thế tài liệu private "${file.name}". Chỉ giáo viên mới thấy tệp này!`);
    event.target.value = "";
  }

  async function handleGenerateFromPrivateDoc() {
    if (!draft.title.trim()) {
      setError("Hãy đặt tên bài học trước (VD: Phép cộng trong phạm vi 10).");
      return;
    }
    setError("");
    setGenerating(true);
    try {
      const res = await smartLotusApi.generateCourseLesson({
        lessonNumber: draft.lessonNumber,
        title: draft.title.trim(),
        curriculumLevel: draft.curriculumLevel,
        privateDocName: draft.privateDocName || undefined,
        privateDocText: draft.privateDocText || undefined,
      });

      setDraft((prev) => ({
        ...prev,
        lessonContent: res.lessonContent,
        miniTest: res.miniTest,
      }));
      onToast(
        res.source === "ai"
          ? "✨ AI đã sinh xong nội dung bài học và bài test nhỏ!"
          : "✨ Đã tạo xong nội dung bài học & bài test nhỏ từ tài liệu!",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể sinh nội dung bài học.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveLesson(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.title.trim()) {
      setError("Tên bài học không được để trống.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      if (draft.id) {
        const res = await smartLotusApi.updateCourseLesson(draft.id, {
          lessonNumber: draft.lessonNumber,
          title: draft.title.trim(),
          classroomId: numericClassId,
          curriculumLevel: draft.curriculumLevel,
          privateDocName: draft.privateDocName || null,
          privateDocUrl: draft.privateDocUrl || null,
          privateDocText: draft.privateDocText || null,
          lessonContent: draft.lessonContent,
          miniTest: draft.miniTest,
          isPublished: draft.isPublished,
        });
        const nextList = lessons
          .map((l) => (l.id === res.lesson.id ? res.lesson : l))
          .sort((a, b) => a.lessonNumber - b.lessonNumber || a.id - b.id);
        onLessonsChange(nextList);
        setModalOpen(false);
        onToast(res.message);
      } else {
        const res = await smartLotusApi.createCourseLesson({
          lessonNumber: draft.lessonNumber,
          title: draft.title.trim(),
          classroomId: numericClassId,
          curriculumLevel: draft.curriculumLevel,
          privateDocName: draft.privateDocName || null,
          privateDocUrl: draft.privateDocUrl || null,
          privateDocText: draft.privateDocText || null,
          lessonContent: draft.lessonContent,
          miniTest: draft.miniTest,
          isPublished: draft.isPublished,
        });
        const nextList = [...lessons, res.lesson].sort((a, b) => a.lessonNumber - b.lessonNumber || a.id - b.id);
        onLessonsChange(nextList);
        setModalOpen(false);
        onToast(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu bài học.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLesson() {
    if (!draft.id) return;
    setDeleting(true);
    try {
      await smartLotusApi.deleteCourseLesson(draft.id);
      onLessonsChange(lessons.filter((l) => l.id !== draft.id));
      setModalOpen(false);
      onToast("Đã xóa bài học.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa bài học.");
    } finally {
      setDeleting(false);
    }
  }

  function updateSection(index: number, patch: Partial<{ heading: string; body: string; example: string }>) {
    setDraft((prev) => {
      if (!prev.lessonContent) return prev;
      const nextSections = prev.lessonContent.sections.map((sec, idx) =>
        idx === index ? { ...sec, ...patch } : sec,
      );
      return {
        ...prev,
        lessonContent: { ...prev.lessonContent, sections: nextSections },
      };
    });
  }

  function updateQuestion(index: number, patch: Partial<CourseMiniTestQuestion>) {
    setDraft((prev) => ({
      ...prev,
      miniTest: prev.miniTest.map((q, idx) => (idx === index ? { ...q, ...patch } : q)),
    }));
  }

  return (
    <section className="card" style={{ padding: "20px 22px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "18px",
        }}
      >
        <div>
          <span className="section-kicker">📖 DANH SÁCH BÀI HỌC ({lessons.length} BÀI)</span>
          <h2 style={{ margin: "2px 0 0", fontSize: "16px" }}>Thiết kế bài học &amp; Bài test nhỏ</h2>
          <p style={{ margin: "3px 0 0", fontSize: "12px", color: "#6b7280" }}>
            Bấm dấu <strong>+</strong> để thêm bài mới không giới hạn, đính kèm tài liệu <strong>Private</strong> riêng giáo viên và sinh nội dung + test nhỏ cho học sinh.
          </p>
        </div>

        <button type="button" className="primary-button" onClick={openNewLessonModal}>
          <Icon name="plus" size={15} />
          <span>Thêm bài học</span>
        </button>
      </div>

      {loading ? (
        <div className="smt-empty">
          <p>Đang tải danh sách bài học...</p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
            gap: "14px",
          }}
        >
          {lessons.map((item) => {
            const hasPrivate = Boolean(item.privateDocName || item.privateDocText);
            const hasContent = Boolean(item.lessonContent);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openEditLessonModal(item)}
                style={{
                  textAlign: "left",
                  padding: "16px",
                  borderRadius: "16px",
                  border: "1.5px solid #ebe5f6",
                  background: "#ffffff",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  minHeight: "148px",
                  boxShadow: "0 4px 12px rgba(65, 45, 105, 0.04)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", width: "100%" }}>
                  <span
                    style={{
                      padding: "3px 9px",
                      borderRadius: "7px",
                      background: "#ede9fe",
                      color: "#6d28d9",
                      fontSize: "11px",
                      fontWeight: 800,
                    }}
                  >
                    Bài {item.lessonNumber}
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      color: item.isPublished ? "#059669" : "#9ca3af",
                    }}
                  >
                    {item.isPublished ? "🌐 Đang mở" : "Nháp"}
                  </span>
                </div>

                <strong style={{ fontSize: "14.5px", color: "#1f1833", lineHeight: 1.35 }}>
                  {item.title}
                </strong>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "auto", fontSize: "11px", color: "#6b7280" }}>
                  {hasPrivate && (
                    <span style={{ background: "#faf5ff", color: "#6d28d9", padding: "2px 7px", borderRadius: "6px" }}>
                      🔒 Private
                    </span>
                  )}
                  {hasContent && (
                    <span style={{ background: "#f0f9ff", color: "#0369a1", padding: "2px 7px", borderRadius: "6px" }}>
                      📖 Bài giảng
                    </span>
                  )}
                  {item.miniTest?.length > 0 && (
                    <span style={{ background: "#ecfdf5", color: "#047857", padding: "2px 7px", borderRadius: "6px" }}>
                      🎯 {item.miniTest.length} câu test
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {/* Thẻ dấu + để thêm bài mới */}
          <button
            type="button"
            onClick={openNewLessonModal}
            style={{
              minHeight: "148px",
              padding: "20px 16px",
              borderRadius: "16px",
              border: "2px dashed #c4b5fd",
              background: "#faf7ff",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              color: "#6d28d9",
            }}
          >
            <span
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "14px",
                background: "#ede9fe",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Icon name="plus" size={22} />
            </span>
            <strong style={{ fontSize: "14px" }}>Thêm Bài {nextAvailableNumber}</strong>
            <small style={{ fontSize: "11.5px", color: "#7c3aed" }}>
              Bấm để thiết kế bài học mới
            </small>
          </button>
        </div>
      )}

      {/* Modal Tạo / Sửa Bài học */}
      {modalOpen && (
        <div className="student-modal-backdrop" onClick={() => !saving && setModalOpen(false)}>
          <form
            className="card"
            onSubmit={handleSaveLesson}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(760px, 95vw)",
              maxHeight: "92vh",
              display: "flex",
              flexDirection: "column",
              padding: "20px 24px",
              gap: "14px",
              overflow: "hidden",
              background: "#ffffff",
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                paddingBottom: "12px",
                borderBottom: "1px solid #ede9f5",
              }}
            >
              <div>
                <span className="section-kicker">
                  {draft.id ? `CHỈNH SỬA BÀI ${draft.lessonNumber}` : `TẠO BÀI ${draft.lessonNumber}`}
                </span>
                <h2 style={{ margin: "2px 0 0", fontSize: "18px", color: "#1f1833" }}>
                  {draft.title.trim() ? `Bài ${draft.lessonNumber}: ${draft.title}` : "Thêm bài học mới"}
                </h2>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 700, color: "#374151", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={draft.isPublished}
                    onChange={(e) => setDraft((prev) => ({ ...prev, isPublished: e.target.checked }))}
                  />
                  <span>Cho học sinh thấy</span>
                </label>
                <button type="button" className="icon-button" onClick={() => setModalOpen(false)} aria-label="Đóng">
                  <Icon name="close" />
                </button>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "14px", paddingRight: "4px" }}>
              {error && <p className="student-form-error" role="alert">{error}</p>}

              {/* Thông tin bài học */}
              <div style={{ display: "grid", gridTemplateColumns: "90px minmax(200px, 1fr) 125px", gap: "10px" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "12px", fontWeight: 700, color: "#374151" }}>
                  Bài số
                  <input
                    type="number"
                    min={1}
                    value={draft.lessonNumber}
                    onChange={(e) => setDraft((prev) => ({ ...prev, lessonNumber: Math.max(1, Number(e.target.value) || 1) }))}
                    style={{ padding: "8px 10px", borderRadius: "9px", border: "1px solid #d8d0e5", fontSize: "13px" }}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "12px", fontWeight: 700, color: "#374151" }}>
                  Tên bài học *
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="VD: Phương trình bậc 2 / Phép cộng phạm vi 10..."
                    required
                    style={{ padding: "8px 12px", borderRadius: "9px", border: "1px solid #d8d0e5", fontSize: "13px" }}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "12px", fontWeight: 700, color: "#374151" }}>
                  Trình độ
                  <select
                    value={draft.curriculumLevel}
                    onChange={(e) => setDraft((prev) => ({ ...prev, curriculumLevel: Number(e.target.value) }))}
                    style={{ padding: "8px 10px", borderRadius: "9px", border: "1px solid #d8d0e5", fontSize: "13px", background: "#fff" }}
                  >
                    {[1, 2, 3, 4, 5].map((lv) => (
                      <option key={lv} value={lv}>Lớp {lv}</option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Khối Tài liệu Private (CHỈ GV thấy & thay thế) */}
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: "14px",
                  border: "1.5px solid #c4b5fd",
                  background: "#faf7ff",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "12.5px", fontWeight: 800, color: "#5b21b6" }}>
                    🔒 Tài liệu Private (Chỉ giáo viên thấy &amp; thay thế)
                  </span>
                  <span
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 800,
                      padding: "2px 8px",
                      borderRadius: "999px",
                      background: "#ede9fe",
                      color: "#6d28d9",
                    }}
                  >
                    Học sinh không thấy tệp này
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "7px 12px",
                      borderRadius: "9px",
                      border: "1.5px dashed #8b5cf6",
                      background: "#ffffff",
                      color: "#6d28d9",
                      fontSize: "12px",
                      fontWeight: 750,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="file"
                      accept=".txt,.md,.csv,.pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={handlePrivateFileUpload}
                      style={{ display: "none" }}
                    />
                    <span>{draft.privateDocName ? "🔄 Thay thế tài liệu Private" : "📤 Đính kèm tài liệu Private"}</span>
                  </label>

                  {draft.privateDocName && (
                    <>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "#4c1d95" }}>
                        📎 {draft.privateDocName}
                      </span>
                      {draft.privateDocUrl && (
                        <button
                          type="button"
                          onClick={() => setPrivatePreviewOpen((v) => !v)}
                          style={{
                            fontSize: "11px",
                            border: "1px solid #d8b4fe",
                            background: "#ffffff",
                            color: "#6d28d9",
                            borderRadius: "6px",
                            padding: "3px 8px",
                            cursor: "pointer",
                          }}
                        >
                          {privatePreviewOpen ? "Ẩn tệp" : "Xem tệp"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, privateDocName: "", privateDocUrl: "", privateDocText: "" }))}
                        style={{
                          fontSize: "11px",
                          border: "1px solid #fecaca",
                          background: "#fef2f2",
                          color: "#dc2626",
                          borderRadius: "6px",
                          padding: "3px 8px",
                          cursor: "pointer",
                        }}
                      >
                        Xóa
                      </button>
                    </>
                  )}
                </div>

                {privatePreviewOpen && draft.privateDocUrl && (
                  <div style={{ padding: "8px 10px", borderRadius: "8px", background: "#ffffff", border: "1px solid #ddd6fe", fontSize: "12px" }}>
                    <a href={draft.privateDocUrl} download={draft.privateDocName || "private-doc"} target="_blank" rel="noreferrer" style={{ color: "#6d28d9", fontWeight: 700 }}>
                      📥 Tải / Mở bản Private ({draft.privateDocName})
                    </a>
                  </div>
                )}

                <textarea
                  rows={4}
                  value={draft.privateDocText}
                  onChange={(e) => setDraft((prev) => ({ ...prev, privateDocText: e.target.value }))}
                  placeholder="Dán nội dung giáo án / tài liệu nguồn vào đây (hoặc tải file .txt/.md) để hệ thống sinh nội dung bài học & bài test nhỏ..."
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid #d8b4fe",
                    background: "#ffffff",
                    fontSize: "12.5px",
                    fontFamily: "inherit",
                    resize: "vertical",
                  }}
                />

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    onClick={() => void handleGenerateFromPrivateDoc()}
                    disabled={generating}
                    style={{
                      padding: "8px 16px",
                      borderRadius: "9px",
                      border: 0,
                      background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                      color: "#ffffff",
                      fontSize: "12.5px",
                      fontWeight: 750,
                      cursor: generating ? "wait" : "pointer",
                      boxShadow: "0 3px 10px rgba(109, 40, 217, 0.22)",
                    }}
                  >
                    {generating ? "Đang sinh nội dung..." : "✨ Sinh nội dung bài học & Bài test nhỏ"}
                  </button>
                </div>
              </div>

              {/* Xem trước & Chỉnh sửa Nội dung + Test nhỏ */}
              {(draft.lessonContent || draft.miniTest.length > 0) && (
                <div style={{ border: "1px solid #ebe7f3", borderRadius: "14px", padding: "14px 16px", background: "#fcfbfe" }}>
                  <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #ede9f5", paddingBottom: "10px", marginBottom: "12px" }}>
                    <button
                      type="button"
                      onClick={() => setPreviewTab("content")}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: previewTab === "content" ? "1.5px solid #7c3aed" : "1px solid #e5e1eb",
                        background: previewTab === "content" ? "#f5f3ff" : "#ffffff",
                        color: previewTab === "content" ? "#6d28d9" : "#4b5563",
                        fontSize: "12px",
                        fontWeight: 750,
                        cursor: "pointer",
                      }}
                    >
                      📖 Nội dung bài học ({draft.lessonContent?.sections.length ?? 0} phần)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab("test")}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: previewTab === "test" ? "1.5px solid #7c3aed" : "1px solid #e5e1eb",
                        background: previewTab === "test" ? "#f5f3ff" : "#ffffff",
                        color: previewTab === "test" ? "#6d28d9" : "#4b5563",
                        fontSize: "12px",
                        fontWeight: 750,
                        cursor: "pointer",
                      }}
                    >
                      🎯 Bài test nhỏ cuối bài ({draft.miniTest.length} câu)
                    </button>
                  </div>

                  {previewTab === "content" && draft.lessonContent && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 700, color: "#4c1d95" }}>
                        Tóm tắt bài học
                        <textarea
                          rows={2}
                          value={draft.lessonContent.summary}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev.lessonContent
                                ? { ...prev, lessonContent: { ...prev.lessonContent, summary: e.target.value } }
                                : prev,
                            )
                          }
                          style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #dfd7ee", fontFamily: "inherit", fontSize: "12.5px" }}
                        />
                      </label>

                      {draft.lessonContent.sections.map((sec, idx) => (
                        <div key={idx} style={{ padding: "10px 12px", borderRadius: "10px", background: "#ffffff", border: "1px solid #ebe7f3", display: "flex", flexDirection: "column", gap: "7px" }}>
                          <input
                            type="text"
                            value={sec.heading}
                            onChange={(e) => updateSection(idx, { heading: e.target.value })}
                            style={{ padding: "6px 10px", borderRadius: "7px", border: "1px solid #dfd7ee", fontWeight: 750, fontSize: "13px", color: "#1f1833" }}
                          />
                          <textarea
                            rows={3}
                            value={sec.body}
                            onChange={(e) => updateSection(idx, { body: e.target.value })}
                            style={{ padding: "7px 10px", borderRadius: "7px", border: "1px solid #dfd7ee", fontFamily: "inherit", fontSize: "12.5px", lineHeight: 1.5 }}
                          />
                          {sec.example !== undefined && (
                            <input
                              type="text"
                              value={sec.example}
                              onChange={(e) => updateSection(idx, { example: e.target.value })}
                              placeholder="Ví dụ minh họa..."
                              style={{ padding: "6px 10px", borderRadius: "7px", border: "1px dashed #c4b5fd", background: "#faf8ff", fontSize: "12px" }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {previewTab === "test" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {draft.miniTest.length === 0 ? (
                        <p style={{ fontSize: "12.5px", color: "#6b7280" }}>Chưa có câu hỏi test nhỏ.</p>
                      ) : (
                        draft.miniTest.map((q, idx) => (
                          <div key={q.id} style={{ padding: "10px 12px", borderRadius: "10px", background: "#ffffff", border: "1px solid #ebe7f3", display: "flex", flexDirection: "column", gap: "7px" }}>
                            <strong style={{ fontSize: "12px", color: "#6d28d9" }}>Câu {idx + 1}</strong>
                            <input
                              type="text"
                              value={q.prompt}
                              onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                              style={{ padding: "6px 10px", borderRadius: "7px", border: "1px solid #dfd7ee", fontSize: "12.5px", fontWeight: 650 }}
                            />
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                              {q.options.map((opt, optIdx) => {
                                const isCorrect = opt === q.correctAnswer;
                                return (
                                  <div
                                    key={optIdx}
                                    style={{
                                      padding: "5px 9px",
                                      borderRadius: "7px",
                                      border: isCorrect ? "1.5px solid #10b981" : "1px solid #e5e7eb",
                                      background: isCorrect ? "#ecfdf5" : "#f9fafb",
                                      fontSize: "12px",
                                      color: isCorrect ? "#047857" : "#374151",
                                      fontWeight: isCorrect ? 750 : 500,
                                    }}
                                  >
                                    {isCorrect ? "✓ " : ""}{opt}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                paddingTop: "10px",
                borderTop: "1px solid #ede9f5",
              }}
            >
              <div>
                {draft.id && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteLesson()}
                    disabled={deleting || saving}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "9px",
                      border: "1px solid #fecaca",
                      background: "#fef2f2",
                      color: "#dc2626",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {deleting ? "Đang xóa..." : "Xóa bài"}
                  </button>
                )}
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <button type="button" className="secondary-button" onClick={() => setModalOpen(false)} disabled={saving}>
                  Hủy
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "Đang lưu..." : draft.id ? "💾 Lưu cập nhật" : `💾 Lưu Bài ${draft.lessonNumber}`}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
