"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icons";
import StudentManagement from "./student-management";
import { classColorPalette, type Classroom } from "@/lib/student-data";
import { smartLotusApi } from "@/lib/api";
import ClassroomQrModal from "./classroom-qr-modal";

type ClassModalState = { mode: "create" } | { mode: "edit"; classroom: Classroom } | null;

export default function Classroom() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedClass, setSelectedClass] = useState<Classroom | null>(null);
  const [modal, setModal] = useState<ClassModalState>(null);
  const [createdClassroom, setCreatedClassroom] = useState<Classroom | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Classroom | null>(null);
  const [qrClassroom, setQrClassroom] = useState<Classroom | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void smartLotusApi.getClassrooms("regular").then(({ classrooms: items }) => {
      if (!active) return;
      setClassrooms(items);
      setError("");
    }).catch((loadError: unknown) => {
      if (!active) return;
      console.error("Load classrooms error", loadError);
      setClassrooms([]);
      setError("");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function saveClassroom(input: Classroom) {
    if (modal?.mode === "edit") {
      const { classroom } = await smartLotusApi.updateClassroom(input);
      setClassrooms((current) => current.map((item) => item.id === classroom.id ? classroom : item));
    } else {
      const { classroom } = await smartLotusApi.createClassroom(input);
      setClassrooms((current) => [...current, classroom]);
      setCreatedClassroom(classroom);
    }
    setModal(null);
  }

  async function removeClassroom(id: string) {
    try {
      await smartLotusApi.deleteClassroom(id);
      setClassrooms((current) => current.filter((classroom) => classroom.id !== id));
      setSelectedClass(null);
      setConfirmDelete(null);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Không thể xoá lớp học");
      setConfirmDelete(null);
    }
  }

  if (selectedClass) {
    return (
      <>
        <StudentManagement
          classId={selectedClass.id}
          classLabel={selectedClass.label}
          classTitle={selectedClass.name}
          classSubtitle={selectedClass.description}
          classStartDate={selectedClass.startDate}
          classEndDate={selectedClass.endDate}
          onBack={() => setSelectedClass(null)}
          onOpenQr={() => setQrClassroom(selectedClass)}
          serverManaged
        />
        {qrClassroom && (
          <ClassroomQrModal classroom={qrClassroom} onClose={() => setQrClassroom(null)} />
        )}
      </>
    );
  }

  return (
    <div className="view-stack classroom-page">
      <section className="page-intro classroom-intro">
        <div>
          <span className="eyebrow purple"><Icon name="school" size={16} /> LỚP HỌC CỦA TÔI</span>
          <h1>Lớp học</h1>
          <p>Tạo lớp, chia sẻ mã tham gia và theo dõi học sinh đã vào lớp.</p>
        </div>
        <div className="classroom-intro-actions">
          {!loading && (
            <span className="classroom-total-badge">
              <Icon name="users" size={15} />
              {classrooms.length} lớp · {classrooms.reduce((total, item) => total + (item.studentCount ?? 0), 0)} học sinh
            </span>
          )}
          <button className="primary-button" onClick={() => setModal({ mode: "create" })}>
            <Icon name="plus" /> Tạo lớp học
          </button>
        </div>
      </section>
      {error && <p className="student-form-error" role="alert">{error}</p>}

      <section className="classroom-grid">
        {loading && <p className="classroom-loading">Đang tải lớp học...</p>}
        {!loading && classrooms.length === 0 && (
          <div className="classroom-empty">
            <span className="classroom-create-icon"><Icon name="school" size={22} /></span>
            <strong>Bắt đầu tạo không gian học tập</strong>
            <p>Tạo lớp đầu tiên, sau đó chia sẻ mã tham gia với học sinh.</p>
          </div>
        )}
        {classrooms.map((classroom) => (
          <ClassCard
            key={classroom.id}
            classroom={classroom}
            studentCount={classroom.studentCount ?? 0}
            onOpen={() => setSelectedClass(classroom)}
            onRename={() => setModal({ mode: "edit", classroom })}
            onDelete={() => setConfirmDelete(classroom)}
            onShowQr={() => setQrClassroom(classroom)}
          />
        ))}
        {!loading && classrooms.length > 0 && (
          <button className="classroom-card classroom-create" onClick={() => setModal({ mode: "create" })}>
            <span className="classroom-create-icon"><Icon name="plus" size={22} /></span>
            <strong>Tạo lớp học mới</strong>
            <small>Thêm lớp và học sinh của bạn</small>
          </button>
        )}
      </section>

      {modal && <ClassFormModal modal={modal} onClose={() => setModal(null)} onSaved={saveClassroom} />}
      {createdClassroom && (
        <ClassCreatedModal
          classroom={createdClassroom}
          onClose={() => setCreatedClassroom(null)}
          onOpenQr={() => setQrClassroom(createdClassroom)}
        />
      )}
      {confirmDelete && <ConfirmDeleteClass classroom={confirmDelete} onCancel={() => setConfirmDelete(null)} onConfirm={() => removeClassroom(confirmDelete.id)} />}
      {qrClassroom && (
        <ClassroomQrModal classroom={qrClassroom} onClose={() => setQrClassroom(null)} />
      )}
    </div>
  );
}

function ClassCard({
  classroom,
  studentCount,
  onOpen,
  onRename,
  onDelete,
  onShowQr,
}: {
  classroom: Classroom;
  studentCount: number;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
  onShowQr: () => void;
}) {
  return (
    <article className="classroom-card">
      <div className={`classroom-card-banner tone-${classroom.color}`}>
        <span className="classroom-card-banner-title">{classroom.name}</span>
        <div className="classroom-card-menu">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onShowQr();
            }}
            title="Xem mã QR tham gia lớp"
            aria-label={`Mã QR ${classroom.name}`}
          >
            <span style={{ fontSize: "14px" }}>📷</span>
          </button>
          <button onClick={(event) => { event.stopPropagation(); onRename(); }} aria-label={`Đổi tên ${classroom.name}`}><Icon name="edit" size={14} /></button>
          <button onClick={(event) => { event.stopPropagation(); onDelete(); }} aria-label={`Xoá ${classroom.name}`}><Icon name="trash" size={14} /></button>
        </div>
      </div>
      <button className="classroom-card-body" onClick={onOpen}>
        <span className="classroom-card-info">
          <strong>{classroom.name}</strong>
          <small>{classroom.subject}</small>
          <p>{classroom.description || "Chưa có mô tả"}</p>
          <span className="classroom-card-count">{studentCount} học sinh</span>
          {classroom.schoolCode && <span className="classroom-join-code">Mã trường: <strong>{classroom.schoolCode}</strong></span>}
          {classroom.classCode && <span className="classroom-join-code">Mã lớp: <strong>{classroom.classCode}</strong></span>}
          {(classroom.startDate || classroom.endDate) && (
            <div style={{ fontSize: "11px", color: "#6d28d9", fontWeight: 650, marginTop: "3px" }}>
              📅 {classroom.startDate ? new Date(classroom.startDate).toLocaleDateString("vi-VN") : "—"} → {classroom.endDate ? new Date(classroom.endDate).toLocaleDateString("vi-VN") : "Chưa đặt"}
            </div>
          )}
          {classroom.joinCode && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "4px" }}>
              <span className="classroom-join-code">Mã: <strong>{classroom.joinCode}</strong></span>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  onShowQr();
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "3px 8px",
                  background: "#f3e8ff",
                  color: "#7c3aed",
                  borderRadius: "6px",
                  fontSize: "11px",
                  fontWeight: 750,
                  cursor: "pointer",
                }}
              >
                📷 Mã QR
              </span>
            </div>
          )}
        </span>
        <span className="classroom-card-arrow"><Icon name="arrow" size={16} /></span>
      </button>
    </article>
  );
}

function ClassFormModal({ modal, onClose, onSaved }: { modal: Exclude<ClassModalState, null>; onClose: () => void; onSaved: (classroom: Classroom) => Promise<void> }) {
  const editing = modal.mode === "edit" ? modal.classroom : null;
  const [name, setName] = useState(editing?.name ?? "");
  const [subject, setSubject] = useState(editing?.subject ?? "Toán");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [startDate, setStartDate] = useState(editing?.startDate ?? "");
  const [endDate, setEndDate] = useState(editing?.endDate ?? "");
  const [color, setColor] = useState(editing?.color ?? classColorPalette[0]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("Vui lòng nhập tên lớp học.");
    if (startDate && endDate && endDate < startDate) {
      return setError("Thời gian kết thúc không được trước thời gian bắt đầu.");
    }
    setSaving(true);
    setError("");
    try {
      await onSaved({
        id: editing?.id ?? "",
        name: name.trim(),
        label: editing?.label ?? name.trim().slice(0, 40).toUpperCase(),
        subject: subject.trim() || "Toán",
        description: description.trim(),
        startDate: startDate || null,
        endDate: endDate || null,
        color,
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Không thể lưu lớp học");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="student-modal-backdrop" onClick={onClose}>
      <form className="student-modal" onSubmit={handleSubmit} onClick={(event) => event.stopPropagation()}>
        <div className="student-modal-heading">
          <div>
            <span className="section-kicker">{editing ? "CẬP NHẬT LỚP HỌC" : "LỚP HỌC MỚI"}</span>
            <h2>{editing ? "Sửa thông tin lớp học" : "Tạo lớp học mới"}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </div>

        <div className="student-form">
          <label className="full">
            Tên lớp học
            <input type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder="VD: Lớp 2A" />
          </label>
          <label>
            Môn học
            <input type="text" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="VD: Toán" />
          </label>
          <label>
            Thời gian bắt đầu
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <label>
            Thời gian kết thúc
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </label>
          <label className="full">
            Mô tả
            <input type="text" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="VD: Buổi sáng · GVCN Cô Thuỷ" />
          </label>
          <div className="class-color-picker">
            <span>Màu sắc</span>
            <div className="class-color-options">
              {classColorPalette.map((tone) => (
                <button key={tone} type="button" className={`class-color-dot tone-${tone} ${color === tone ? "selected" : ""}`} onClick={() => setColor(tone)} aria-label={`Màu ${tone}`} aria-pressed={color === tone} />
              ))}
            </div>
          </div>
          {error && <p className="student-form-error">{error}</p>}
        </div>

        <div className="student-modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Hủy</button>
          <button type="submit" className="primary-button" disabled={saving}>{saving ? "Đang lưu..." : editing ? "Lưu thay đổi" : "Tạo lớp học"}</button>
        </div>
      </form>
    </div>
  );
}

function ClassCreatedModal({
  classroom,
  onClose,
  onOpenQr,
}: {
  classroom: Classroom;
  onClose: () => void;
  onOpenQr?: () => void;
}) {
  const [copyNotice, setCopyNotice] = useState("");

  async function copyJoinCode() {
    if (!classroom.joinCode) {
      setCopyNotice("Không tìm thấy mã tham gia của lớp.");
      return;
    }
    try {
      await navigator.clipboard.writeText(classroom.joinCode);
      setCopyNotice("Đã sao chép mã tham gia.");
    } catch {
      setCopyNotice("Không thể sao chép tự động. Hãy chọn và sao chép mã hiển thị.");
    }
  }

  return (
    <div className="student-modal-backdrop" onClick={onClose}>
      <section className="student-modal class-created-modal" role="dialog" aria-modal="true" aria-labelledby="class-created-title" onClick={(event) => event.stopPropagation()}>
        <span className="section-kicker">TẠO LỚP THÀNH CÔNG</span>
        <h2 id="class-created-title">Mã tham gia lớp {classroom.name}</h2>
        <p>Chia sẻ mã này hoặc mã QR với học sinh để các em tham gia lớp.</p>
        <div className="class-created-code" aria-label={`Mã tham gia ${classroom.joinCode ?? "chưa có"}`}>
          {classroom.joinCode ?? "Chưa có mã"}
        </div>
        {copyNotice && <p className="class-created-copy-notice" role="status">{copyNotice}</p>}
        <div className="student-modal-actions" style={{ flexWrap: "wrap" }}>
          <button type="button" className="secondary-button" onClick={onClose}>Đóng</button>
          {onOpenQr && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                onClose();
                onOpenQr();
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#7c3aed", borderColor: "#c084fc" }}
            >
              📷 Xem mã QR
            </button>
          )}
          <button type="button" className="primary-button" onClick={() => void copyJoinCode()} disabled={!classroom.joinCode}>Sao chép mã</button>
        </div>
      </section>
    </div>
  );
}

function ConfirmDeleteClass({ classroom, onCancel, onConfirm }: { classroom: Classroom; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="student-modal-backdrop" onClick={onCancel}>
      <div className="student-modal confirm-modal" onClick={(event) => event.stopPropagation()}>
        <span className="confirm-icon"><Icon name="trash" size={22} /></span>
        <h2>Xoá lớp học?</h2>
        <p>Bạn sắp xoá <strong>{classroom.name}</strong>. Thành viên, bài tập và kết quả nộp thuộc lớp này cũng sẽ bị xoá.</p>
        <div className="student-modal-actions">
          <button type="button" className="secondary-button" onClick={onCancel}>Giữ lại</button>
          <button type="button" className="primary-button danger" onClick={onConfirm}>Xoá lớp học</button>
        </div>
      </div>
    </div>
  );
}
