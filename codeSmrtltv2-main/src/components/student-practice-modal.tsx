"use client";

import { useMemo, useState } from "react";
import { smartLotusApi } from "@/lib/api";
import type { CourseLessonRecord, PracticeQuestion } from "@/lib/course-lesson-types";
import { Icon } from "./icons";

export default function StudentPracticeModal({
  classroomId,
  classroomName,
  lessons,
  onClose,
  onToast,
}: {
  classroomId: number;
  classroomName: string;
  lessons: CourseLessonRecord[];
  onClose: () => void;
  onToast?: (msg: string) => void;
}) {
  const sortedLessons = useMemo(
    () => [...lessons].sort((a, b) => a.lessonNumber - b.lessonNumber),
    [lessons],
  );

  const [step, setStep] = useState<"select" | "quiz" | "result">("select");
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    sortedLessons.slice(0, Math.min(5, sortedLessons.length)).map((l) => l.id),
  );
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [genSource, setGenSource] = useState<"ai" | "lesson-bank">("lesson-bank");
  const [answers, setAnswers] = useState<Record<number, string>>({});

  function toggleLesson(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function selectFirstN(n: number) {
    setSelectedIds(sortedLessons.slice(0, Math.min(n, sortedLessons.length)).map((l) => l.id));
  }

  async function handleGeneratePractice() {
    if (selectedIds.length === 0) {
      setError("Vui lòng chọn ít nhất 1 bài học để ôn luyện.");
      return;
    }
    setError("");
    setGenerating(true);
    try {
      const res = await smartLotusApi.generateStudentPractice({
        classroomId,
        lessonIds: selectedIds,
        questionCount,
      });
      setQuestions(res.questions);
      setGenSource(res.source);
      setAnswers({});
      setStep("quiz");
      onToast?.(`Đã tạo đề luyện tập ${res.questions.length} câu từ ${res.lessonsIncluded.length} bài học!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo đề luyện tập");
    } finally {
      setGenerating(false);
    }
  }

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.id])).length,
    [questions, answers],
  );

  const resultSummary = useMemo(() => {
    if (step !== "result") return null;
    let correct = 0;
    const byLesson = new Map<number, { lessonNumber: number; lessonTitle: string; correct: number; total: number }>();

    for (const q of questions) {
      const isCorrect = answers[q.id] === q.correctAnswer;
      if (isCorrect) correct += 1;

      const entry = byLesson.get(q.lessonId) ?? {
        lessonNumber: q.lessonNumber,
        lessonTitle: q.lessonTitle,
        correct: 0,
        total: 0,
      };
      entry.total += 1;
      if (isCorrect) entry.correct += 1;
      byLesson.set(q.lessonId, entry);
    }

    const total = questions.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const breakdown = [...byLesson.values()].sort((a, b) => a.lessonNumber - b.lessonNumber);
    return { correct, total, percent, breakdown };
  }, [step, questions, answers]);

  return (
    <div className="student-modal-backdrop" onClick={() => !generating && onClose()}>
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(780px, 95vw)",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          padding: "20px 24px",
          gap: "14px",
          overflow: "hidden",
          background: "#ffffff",
        }}
      >
        {/* Header */}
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
            <span className="section-kicker">🎯 TỰ TẠO ĐỀ LUYỆN TẬP · {classroomName}</span>
            <h2 style={{ margin: "2px 0 0", fontSize: "18px", color: "#1f1833" }}>
              {step === "select"
                ? "Chọn các bài học muốn ôn luyện"
                : step === "quiz"
                ? `Đề luyện tập (${questions.length} câu)`
                : "Kết quả luyện tập"}
            </h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng" disabled={generating}>
            <Icon name="close" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "14px", paddingRight: "4px" }}>
          {error && <p className="student-form-error" role="alert">{error}</p>}

          {step === "select" && (
            <>
              {/* Quick selection bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  flexWrap: "wrap",
                  padding: "10px 14px",
                  borderRadius: "12px",
                  background: "#faf8ff",
                  border: "1px solid #e9e2f6",
                }}
              >
                <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#4c1d95" }}>
                  Đã chọn {selectedIds.length} / {sortedLessons.length} bài
                </span>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {[3, 5, 10].map((n) =>
                    sortedLessons.length >= n ? (
                      <button
                        key={n}
                        type="button"
                        onClick={() => selectFirstN(n)}
                        style={{
                          padding: "4px 10px",
                          borderRadius: "7px",
                          border: "1px solid #d8b4fe",
                          background: "#ffffff",
                          color: "#6d28d9",
                          fontSize: "11.5px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {n} bài đầu
                      </button>
                    ) : null,
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIds(sortedLessons.map((l) => l.id))}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "7px",
                      border: "1px solid #d8b4fe",
                      background: "#ffffff",
                      color: "#6d28d9",
                      fontSize: "11.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Chọn tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "7px",
                      border: "1px solid #e5e7eb",
                      background: "#ffffff",
                      color: "#6b7280",
                      fontSize: "11.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>

              {/* Lesson checklist */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px" }}>
                {sortedLessons.map((lesson) => {
                  const checked = selectedIds.includes(lesson.id);
                  return (
                    <label
                      key={lesson.id}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "9px",
                        padding: "10px 12px",
                        borderRadius: "11px",
                        border: checked ? "1.5px solid #7c3aed" : "1px solid #e5e1eb",
                        background: checked ? "#f5f3ff" : "#ffffff",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLesson(lesson.id)}
                        style={{ marginTop: "3px" }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <span style={{ fontSize: "11px", fontWeight: 800, color: "#6d28d9", display: "block" }}>
                          Bài {lesson.lessonNumber}
                        </span>
                        <strong style={{ fontSize: "13px", color: "#1f1833", lineHeight: 1.3, display: "block" }}>
                          {lesson.title}
                        </strong>
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Question count picker */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "#f9fafb",
                  border: "1px solid #e5e7eb",
                }}
              >
                <strong style={{ fontSize: "13px", color: "#374151" }}>Số câu hỏi muốn luyện:</strong>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {[5, 10, 15, 20].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setQuestionCount(cnt)}
                      style={{
                        padding: "6px 14px",
                        borderRadius: "9px",
                        border: questionCount === cnt ? "1.5px solid #7c3aed" : "1px solid #d1d5db",
                        background: questionCount === cnt ? "#7c3aed" : "#ffffff",
                        color: questionCount === cnt ? "#ffffff" : "#374151",
                        fontSize: "12.5px",
                        fontWeight: 750,
                        cursor: "pointer",
                      }}
                    >
                      {cnt} câu
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === "quiz" && (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", color: "#6b7280" }}>
                <span>
                  Nguồn: {genSource === "ai" ? "✨ AI Smart Lotus biên soạn theo các bài đã chọn" : "📚 Tổng hợp từ các bài học đã chọn"}
                </span>
                <strong style={{ color: "#6d28d9" }}>Đã chọn {answeredCount}/{questions.length} câu</strong>
              </div>

              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  style={{
                    padding: "14px 16px",
                    borderRadius: "12px",
                    border: "1px solid #ebe7f3",
                    background: "#fcfbfe",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                    <strong style={{ fontSize: "14px", color: "#1f1833" }}>
                      Câu {idx + 1}: {q.prompt}
                    </strong>
                    <span
                      style={{
                        fontSize: "10.5px",
                        fontWeight: 750,
                        padding: "2px 8px",
                        borderRadius: "6px",
                        background: "#ede9fe",
                        color: "#6d28d9",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Bài {q.lessonNumber}
                    </span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "8px" }}>
                    {q.options.map((opt, optIdx) => {
                      const selected = answers[q.id] === opt;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          style={{
                            textAlign: "left",
                            padding: "9px 12px",
                            borderRadius: "9px",
                            border: selected ? "1.5px solid #7c3aed" : "1px solid #e5e7eb",
                            background: selected ? "#f5f3ff" : "#ffffff",
                            color: selected ? "#5b21b6" : "#374151",
                            fontSize: "13px",
                            fontWeight: selected ? 750 : 500,
                            cursor: "pointer",
                          }}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}

          {step === "result" && resultSummary && (
            <>
              <div
                style={{
                  padding: "16px 18px",
                  borderRadius: "14px",
                  background: resultSummary.percent >= 70 ? "#ecfdf5" : "#fff7ed",
                  border: resultSummary.percent >= 70 ? "1.5px solid #6ee7b7" : "1.5px solid #fdba74",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <div>
                  <strong style={{ fontSize: "17px", color: resultSummary.percent >= 70 ? "#047857" : "#c2410c", display: "block" }}>
                    {resultSummary.percent >= 80
                      ? "🎉 Xuất sắc! Bạn nắm bài rất chắc!"
                      : resultSummary.percent >= 60
                      ? "👍 Khá tốt! Hãy xem lại những câu sai nhé."
                      : "💪 Cần ôn lại một số bài học bên dưới!"}
                  </strong>
                  <span style={{ fontSize: "13px", color: "#4b5563" }}>
                    Số câu đúng: <strong>{resultSummary.correct}/{resultSummary.total}</strong> ({resultSummary.percent}%)
                  </span>
                </div>
              </div>

              {/* Thống kê theo từng bài */}
              <div style={{ padding: "12px 14px", borderRadius: "12px", background: "#faf8ff", border: "1px solid #e9e2f6" }}>
                <strong style={{ display: "block", fontSize: "12.5px", color: "#5b21b6", marginBottom: "8px" }}>
                  📊 Chi tiết theo từng bài học:
                </strong>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {resultSummary.breakdown.map((b) => {
                    const pct = Math.round((b.correct / b.total) * 100);
                    const weak = pct < 70;
                    return (
                      <div
                        key={b.lessonNumber}
                        style={{
                          padding: "6px 10px",
                          borderRadius: "9px",
                          border: weak ? "1px solid #fdba74" : "1px solid #a7f3d0",
                          background: weak ? "#fff7ed" : "#ecfdf5",
                          fontSize: "12px",
                          color: weak ? "#c2410c" : "#047857",
                          fontWeight: 700,
                        }}
                      >
                        Bài {b.lessonNumber}: {b.correct}/{b.total} ({pct}%) {weak ? "⚠️ Ôn lại" : "✓"}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Đáp án chi tiết từng câu */}
              {questions.map((q, idx) => {
                const chosen = answers[q.id];
                const isRight = chosen === q.correctAnswer;
                return (
                  <div
                    key={q.id}
                    style={{
                      padding: "12px 14px",
                      borderRadius: "11px",
                      border: isRight ? "1px solid #a7f3d0" : "1px solid #fecaca",
                      background: "#ffffff",
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                    }}
                  >
                    <strong style={{ fontSize: "13.5px", color: "#1f1833" }}>
                      {isRight ? "✓ " : "✕ "}Câu {idx + 1} (Bài {q.lessonNumber}): {q.prompt}
                    </strong>
                    <div style={{ fontSize: "12.5px", color: isRight ? "#047857" : "#dc2626", fontWeight: 650 }}>
                      Bạn chọn: {chosen || "Chưa chọn"} {!isRight && `· Đáp án đúng: ${q.correctAnswer}`}
                    </div>
                    <small style={{ fontSize: "12px", color: "#4b5563" }}>💡 {q.explanation}</small>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            paddingTop: "10px",
            borderTop: "1px solid #ede9f5",
          }}
        >
          {step === "select" && (
            <>
              <button type="button" className="secondary-button" onClick={onClose} disabled={generating}>
                Hủy
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={generating || selectedIds.length === 0}
                onClick={() => void handleGeneratePractice()}
              >
                {generating ? "Đang tạo đề..." : `✨ Tạo đề ${questionCount} câu & Bắt đầu`}
              </button>
            </>
          )}

          {step === "quiz" && (
            <>
              <button type="button" className="secondary-button" onClick={() => setStep("select")}>
                ← Chọn lại bài
              </button>
              <button type="button" className="primary-button" onClick={() => setStep("result")}>
                ✓ Nộp bài luyện tập ({answeredCount}/{questions.length})
              </button>
            </>
          )}

          {step === "result" && (
            <>
              <button type="button" className="secondary-button" onClick={() => setStep("select")}>
                🔄 Tạo đề mới
              </button>
              <button type="button" className="primary-button" onClick={onClose}>
                Hoàn thành
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
