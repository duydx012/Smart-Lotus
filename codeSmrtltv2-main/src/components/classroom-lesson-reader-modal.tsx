"use client";

import { useState } from "react";
import { smartLotusApi } from "@/lib/api";
import type { CourseLessonRecord } from "@/lib/course-lesson-types";
import { Icon } from "./icons";

type TestFeedback = {
  score: number;
  correctCount: number;
  totalQuestions: number;
  results: Array<{
    questionId: number;
    chosenAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanation: string;
  }>;
};

export default function ClassroomLessonReaderModal({
  lesson,
  onClose,
  onCompleted,
  onToast,
}: {
  lesson: CourseLessonRecord;
  onClose: () => void;
  onCompleted: (progress: NonNullable<CourseLessonRecord["studentProgress"]>) => void;
  onToast?: (msg: string) => void;
}) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<TestFeedback | null>(null);

  async function handleSubmitMiniTest() {
    if (!lesson.miniTest || lesson.miniTest.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = lesson.miniTest.map((q) => ({
        questionId: q.id,
        answer: answers[q.id] ?? "",
      }));
      const res = await smartLotusApi.submitCourseLessonTest(lesson.id, payload);
      setFeedback({
        score: res.score,
        correctCount: res.correctCount,
        totalQuestions: res.totalQuestions,
        results: res.results,
      });
      onCompleted({
        score: res.score,
        correctCount: res.correctCount,
        totalQuestions: res.totalQuestions,
        completedAt: res.completedAt,
      });
      onToast?.(`Bạn đạt ${res.correctCount}/${res.totalQuestions} câu đúng (${res.score}%)!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể nộp bài test nhỏ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="student-modal-backdrop" onClick={onClose}>
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(820px, 95vw)",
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
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "12px",
            paddingBottom: "12px",
            borderBottom: "1px solid #ede9f5",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "5px" }}>
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: "999px",
                  background: "#ede9fe",
                  color: "#6d28d9",
                  fontSize: "11px",
                  fontWeight: 800,
                }}
              >
                Bài {lesson.lessonNumber}
              </span>
              {lesson.classroomName && (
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
                  Lớp {lesson.classroomName}
                </span>
              )}
              <span style={{ fontSize: "12px", color: "#6b7280" }}>
                👨‍🏫 {lesson.teacherName || "Giáo viên"} · Lớp {lesson.curriculumLevel}
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: "19px", color: "#1f1833" }}>{lesson.title}</h2>
          </div>

          <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng bài học">
            <Icon name="close" />
          </button>
        </div>

        {/* Scrollable Content + Mini Test */}
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "14px", paddingRight: "4px" }}>
          {/* Lesson Content */}
          {lesson.lessonContent ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ padding: "12px 15px", borderRadius: "12px", background: "#faf8ff", border: "1px solid #ede9fe" }}>
                <p style={{ margin: 0, fontSize: "14px", color: "#3b0764", lineHeight: 1.6 }}>
                  {lesson.lessonContent.summary}
                </p>
                {lesson.lessonContent.objectives.length > 0 && (
                  <ul style={{ margin: "8px 0 0", paddingLeft: "18px", fontSize: "13px", color: "#5b21b6", lineHeight: 1.55 }}>
                    {lesson.lessonContent.objectives.map((obj, idx) => (
                      <li key={idx}>{obj}</li>
                    ))}
                  </ul>
                )}
              </div>

              {lesson.lessonContent.sections.map((sec, idx) => (
                <section
                  key={idx}
                  style={{
                    padding: "14px 16px",
                    borderRadius: "12px",
                    border: "1px solid #ece8f3",
                    background: "#ffffff",
                  }}
                >
                  <h3 style={{ margin: "0 0 8px", fontSize: "15px", color: "#1f1833" }}>{sec.heading}</h3>
                  <div style={{ fontSize: "14px", lineHeight: 1.65, color: "#374151", whiteSpace: "pre-wrap" }}>
                    {sec.body}
                  </div>
                  {sec.example && (
                    <div
                      style={{
                        marginTop: "10px",
                        padding: "9px 12px",
                        borderRadius: "9px",
                        background: "#fffbeb",
                        border: "1px dashed #fcd34d",
                        fontSize: "13px",
                        color: "#92400e",
                      }}
                    >
                      <strong>💡 Ví dụ:</strong> {sec.example}
                    </div>
                  )}
                </section>
              ))}

              {lesson.lessonContent.keyTakeaways.length > 0 && (
                <div style={{ padding: "12px 15px", borderRadius: "12px", background: "#ecfdf5", border: "1px solid #a7f3d0" }}>
                  <strong style={{ display: "block", fontSize: "13px", color: "#065f46", marginBottom: "5px" }}>
                    📌 Ghi nhớ nhanh
                  </strong>
                  <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13px", color: "#047857", lineHeight: 1.55 }}>
                    {lesson.lessonContent.keyTakeaways.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p style={{ fontSize: "13px", color: "#6b7280" }}>
              Nội dung bài giảng đang được giáo viên cập nhật.
            </p>
          )}

          {/* Mini Test */}
          {lesson.miniTest.length > 0 && (
            <section
              style={{
                padding: "16px 18px",
                borderRadius: "14px",
                border: "1.5px solid #d8b4fe",
                background: "linear-gradient(180deg, #faf7ff 0%, #ffffff 100%)",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                <div>
                  <span className="section-kicker">🎯 BÀI TEST NHỎ CUỐI BÀI</span>
                  <h3 style={{ margin: "2px 0 0", fontSize: "15.5px", color: "#1f1833" }}>
                    Kiểm tra nhanh ({lesson.miniTest.length} câu)
                  </h3>
                </div>
                {feedback && (
                  <span
                    style={{
                      padding: "5px 12px",
                      borderRadius: "999px",
                      background: feedback.score >= 75 ? "#ecfdf5" : "#fff7ed",
                      color: feedback.score >= 75 ? "#047857" : "#c2410c",
                      fontWeight: 800,
                      fontSize: "12.5px",
                      border: feedback.score >= 75 ? "1px solid #6ee7b7" : "1px solid #fdba74",
                    }}
                  >
                    Kết quả: {feedback.correctCount}/{feedback.totalQuestions} đúng ({feedback.score}%)
                  </span>
                )}
              </div>

              {error && <p className="student-form-error" role="alert">{error}</p>}

              {lesson.miniTest.map((q, idx) => {
                const resultItem = feedback?.results.find((r) => r.questionId === q.id);
                return (
                  <div
                    key={q.id}
                    style={{
                      padding: "12px 14px",
                      borderRadius: "11px",
                      background: "#ffffff",
                      border: "1px solid #ebe7f3",
                      display: "flex",
                      flexDirection: "column",
                      gap: "9px",
                    }}
                  >
                    <strong style={{ fontSize: "13.5px", color: "#1f1833" }}>
                      Câu {idx + 1}: {q.prompt}
                    </strong>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "7px" }}>
                      {q.options.map((opt, optIdx) => {
                        const selected = answers[q.id] === opt;
                        const isCorrectOpt = resultItem && opt === resultItem.correctAnswer;
                        const isWrongChosen = resultItem && selected && !resultItem.isCorrect;

                        let borderColor = selected ? "#7c3aed" : "#e5e7eb";
                        let bgColor = selected ? "#f5f3ff" : "#ffffff";
                        let textColor = selected ? "#5b21b6" : "#374151";

                        if (resultItem) {
                          if (isCorrectOpt) {
                            borderColor = "#10b981";
                            bgColor = "#ecfdf5";
                            textColor = "#047857";
                          } else if (isWrongChosen) {
                            borderColor = "#ef4444";
                            bgColor = "#fef2f2";
                            textColor = "#b91c1c";
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={Boolean(resultItem)}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            style={{
                              textAlign: "left",
                              padding: "8px 11px",
                              borderRadius: "8px",
                              border: `1.5px solid ${borderColor}`,
                              background: bgColor,
                              color: textColor,
                              fontSize: "12.5px",
                              fontWeight: selected || isCorrectOpt ? 750 : 500,
                              cursor: resultItem ? "default" : "pointer",
                            }}
                          >
                            {String.fromCharCode(65 + optIdx)}. {opt}
                          </button>
                        );
                      })}
                    </div>
                    {resultItem && (
                      <div style={{ fontSize: "12px", color: resultItem.isCorrect ? "#047857" : "#b91c1c", fontWeight: 600 }}>
                        {resultItem.isCorrect ? "✓ Chính xác! " : `✕ Chưa đúng (Đáp án: ${resultItem.correctAnswer}). `}
                        <span style={{ color: "#4b5563", fontWeight: 500 }}>{resultItem.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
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
          {lesson.miniTest.length > 0 && (
            feedback ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setAnswers({});
                  setFeedback(null);
                }}
              >
                🔄 Làm lại test nhỏ
              </button>
            ) : (
              <button
                type="button"
                className="primary-button"
                disabled={submitting}
                onClick={() => void handleSubmitMiniTest()}
              >
                {submitting ? "Đang chấm..." : "✓ Nộp bài test nhỏ"}
              </button>
            )
          )}
          <button type="button" className="secondary-button" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
