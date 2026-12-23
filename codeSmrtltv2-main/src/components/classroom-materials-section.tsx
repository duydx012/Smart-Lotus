"use client";

import { useMemo, useState } from "react";
import { smartLotusApi, type ClassroomMaterialItem } from "@/lib/api";
import { Icon } from "./icons";

const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;

export const MATERIAL_CATEGORIES: Record<string, { label: string; icon: string; bg: string; color: string }> = {
  document: { label: "Bài giảng / Tài liệu", icon: "📄", bg: "#f5f3ff", color: "#6d28d9" },
  exam_prep: { label: "Đề ôn / Phiếu bài tập", icon: "📝", bg: "#fff7ed", color: "#c2410c" },
  tips: { label: "Tóm tắt kiến thức", icon: "💡", bg: "#ecfdf5", color: "#047857" },
  video: { label: "Video / Tham khảo", icon: "🎥", bg: "#eff6ff", color: "#1d4ed8" },
};

function getCategoryMeta(category: string) {
  return MATERIAL_CATEGORIES[category] ?? MATERIAL_CATEGORIES.document;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function decodeTextDataUrl(dataUrl: string): string | null {
  try {
    const match = /^data:text\/[^;]+;(?:charset=[^;]+;)?base64,(.+)$/i.exec(dataUrl);
    if (!match) return null;
    const binary = atob(match[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return null;
  }
}

function getYoutubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      return v ? `https://www.youtube.com/embed/${v}` : null;
    }
    if (parsed.hostname === "youtu.be") {
      const id = parsed.pathname.slice(1);
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
  } catch {
    // ignore invalid url
  }
  return null;
}

function isImageResource(url: string, fileName?: string | null) {
  if (url.startsWith("data:image/")) return true;
  const target = (fileName || url).toLowerCase().split("?")[0];
  return /\.(png|jpe?g|gif|webp|svg)$/.test(target);
}

function isPdfResource(url: string, fileName?: string | null) {
  if (url.startsWith("data:application/pdf")) return true;
  const target = (fileName || url).toLowerCase().split("?")[0];
  return /\.pdf$/.test(target);
}

export function MaterialReaderModal({
  material,
  onClose,
}: {
  material: ClassroomMaterialItem;
  onClose: () => void;
}) {
  const meta = getCategoryMeta(material.category);
  const url = material.fileUrl?.trim() || "";
  const isImage = url ? isImageResource(url, material.fileName) : false;
  const isPdf = url ? isPdfResource(url, material.fileName) : false;
  const textContent = url.startsWith("data:text/") ? decodeTextDataUrl(url) : null;
  const youtubeEmbed = url && !url.startsWith("data:") ? getYoutubeEmbedUrl(url) : null;

  return (
    <div className="student-modal-backdrop" onClick={onClose}>
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(760px, 95vw)",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          padding: "20px 22px",
          gap: "14px",
          overflow: "hidden",
          background: "#ffffff",
        }}
      >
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
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" }}>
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
              {!material.isExclusive && (
                <span
                  style={{
                    padding: "2px 7px",
                    borderRadius: "6px",
                    background: "#ecfeff",
                    color: "#0e7490",
                    border: "1px solid #cffafe",
                    fontSize: "10.5px",
                    fontWeight: 750,
                  }}
                >
                  🌐 Công khai
                </span>
              )}
              {material.classroomName && (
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
                  Lớp {material.classroomName}
                </span>
              )}
            </div>
            <h2 style={{ margin: 0, fontSize: "18px", color: "#1f1833" }}>{material.title}</h2>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#6b7280" }}>
              👨‍🏫 {material.teacherName} · Đăng ngày {new Date(material.createdAt).toLocaleDateString("vi-VN")}
              {material.fileName ? ` · 📎 ${material.fileName}` : ""}
              {material.fileSize ? ` (${material.fileSize})` : ""}
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng trình đọc">
            <Icon name="close" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "14px", paddingRight: "4px" }}>
          {material.description && (
            <div style={{ background: "#faf9fd", border: "1px solid #ece7f5", borderRadius: "12px", padding: "14px 16px" }}>
              <div style={{ fontSize: "11px", fontWeight: 800, textTransform: "uppercase", color: "#6d28d9", marginBottom: "8px" }}>
                Nội dung tài liệu / Hướng dẫn
              </div>
              <div style={{ fontSize: "14px", lineHeight: 1.65, color: "#1f2937", whiteSpace: "pre-wrap" }}>
                {material.description}
              </div>
            </div>
          )}

          {textContent && (
            <div style={{ background: "#faf9fd", border: "1px solid #ece7f5", borderRadius: "12px", padding: "14px 16px" }}>
              <div style={{ fontSize: "11px", fontWeight: 800, textTransform: "uppercase", color: "#6d28d9", marginBottom: "8px" }}>
                📄 Nội dung tệp {material.fileName || "văn bản"}
              </div>
              <pre style={{ margin: 0, fontFamily: "inherit", fontSize: "13.5px", lineHeight: 1.6, color: "#1f2937", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {textContent}
              </pre>
            </div>
          )}

          {isImage && url && (
            <div style={{ display: "flex", justifyContent: "center", background: "#f9fafb", padding: "10px", borderRadius: "12px", border: "1px solid #e5e7eb" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={material.title}
                style={{ maxWidth: "100%", maxHeight: "62vh", borderRadius: "10px", objectFit: "contain" }}
              />
            </div>
          )}

          {isPdf && url && (
            <div>
              <iframe
                src={url}
                title={material.title}
                style={{ width: "100%", height: "58vh", border: "1px solid #e5e7eb", borderRadius: "10px", background: "#fff" }}
              />
            </div>
          )}

          {youtubeEmbed && (
            <div>
              <iframe
                src={youtubeEmbed}
                title={material.title}
                allowFullScreen
                style={{ width: "100%", aspectRatio: "16 / 9", border: 0, borderRadius: "10px" }}
              />
            </div>
          )}

          {url && !isImage && !isPdf && !textContent && !youtubeEmbed && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "14px 16px",
                border: "1.5px solid #e9d5ff",
                borderRadius: "12px",
                background: "#faf5ff",
              }}
            >
              <span style={{ fontSize: "28px" }}>📎</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ display: "block", fontSize: "13.5px", color: "#1f2937" }}>
                  {material.fileName || "Liên kết tài liệu"}
                </strong>
                <small style={{ color: "#6b7280", wordBreak: "break-all" }}>
                  {url.startsWith("data:") ? `Tệp đính kèm (${material.fileSize || "Sẵn sàng tải"})` : url}
                </small>
              </div>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                download={url.startsWith("data:") ? (material.fileName || "tai-lieu") : undefined}
                className="primary-button"
                style={{ textDecoration: "none", whiteSpace: "nowrap" }}
              >
                {url.startsWith("data:") ? "📥 Tải xuống" : "🔗 Mở tài liệu"}
              </a>
            </div>
          )}

          {!url && !material.description && (
            <p style={{ textAlign: "center", color: "#6b7280", padding: "24px 0" }}>
              Tài liệu này chưa có nội dung hoặc tệp đính kèm.
            </p>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            paddingTop: "10px",
            borderTop: "1px solid #ede9f5",
          }}
        >
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              download={url.startsWith("data:") ? (material.fileName || material.title) : undefined}
              className="secondary-button"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <span>📥</span>
              <span>{url.startsWith("data:") ? "Tải tệp về máy" : "Mở trong tab mới"}</span>
            </a>
          )}
          <button type="button" className="primary-button" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

export function MaterialUploadModal({
  classroomId,
  onClose,
  onCreated,
}: {
  classroomId: string | number;
  onClose: () => void;
  onCreated: (material: ClassroomMaterialItem, message: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("document");
  const [description, setDescription] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");

    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`Tệp "${file.name}" (${formatBytes(file.size)}) vượt quá giới hạn 3.5 MB. Hãy chọn tệp nhỏ hơn hoặc dán link Google Drive.`);
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) {
        setError("Không thể đọc nội dung tệp. Vui lòng thử lại.");
        return;
      }
      setFileUrl(result);
      setFileName(file.name);
      setFileSize(formatBytes(file.size));
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ""));
      }
    };
    reader.onerror = () => setError("Không thể đọc tệp từ máy.");
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tiêu đề tài liệu.");
      return;
    }
    if (!description.trim() && !fileUrl.trim()) {
      setError("Vui lòng tải tệp lên, dán đường dẫn hoặc nhập nội dung bài đọc cho học sinh.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await smartLotusApi.createClassroomMaterial(classroomId, {
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        fileUrl: fileUrl.trim() || undefined,
        fileName: fileName.trim() || undefined,
        fileSize: fileSize.trim() || (description.trim() && !fileUrl.trim() ? "Bài đọc trực tuyến" : undefined),
        isExclusive: false,
      });
      onCreated(res.material, res.message || "Đã đăng tài liệu công khai thành công!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đăng tài liệu.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="student-modal-backdrop" onClick={() => !submitting && onClose()}>
      <form
        className="student-modal"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{ width: "min(560px, 94vw)" }}
      >
        <div className="student-modal-heading">
          <div>
            <span className="section-kicker">🌐 TÀI LIỆU CÔNG KHAI</span>
            <h2>Đăng tài liệu cho học sinh</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng" disabled={submitting}>
            <Icon name="close" />
          </button>
        </div>

        <div className="student-form">
          <label>
            Tiêu đề tài liệu *
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Đề cương ôn tập Toán chương 1"
              required
            />
          </label>

          <label>
            Phân loại
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {Object.entries(MATERIAL_CATEGORIES).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.icon} {meta.label}
                </option>
              ))}
            </select>
          </label>

          <div className="full">
            <span style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#4b5563", marginBottom: "6px" }}>
              Tải tệp từ máy (PDF, Ảnh, TXT, Word · Tối đa 3.5 MB)
            </span>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "14px 16px",
                border: "1.5px dashed #c4b5fd",
                borderRadius: "12px",
                background: "#faf7ff",
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.doc,.docx,.ppt,.pptx"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
              {fileName ? (
                <div style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", fontSize: "12.5px", color: "#4c1d95" }}>
                  <span>📎 <strong>{fileName}</strong> ({fileSize})</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setFileUrl("");
                      setFileName("");
                      setFileSize("");
                    }}
                    style={{
                      border: "1px solid #fecaca",
                      background: "#fef2f2",
                      color: "#dc2626",
                      borderRadius: "7px",
                      padding: "4px 9px",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Bỏ tệp
                  </button>
                </div>
              ) : (
                <span style={{ fontSize: "12.5px", fontWeight: 700, color: "#6d28d9" }}>
                  📤 Bấm để chọn tệp PDF, hình ảnh hoặc tài liệu từ máy tính
                </span>
              )}
            </label>
          </div>

          {!fileName && (
            <label className="full">
              Hoặc dán đường dẫn tài liệu (Google Drive / YouTube / PDF online)
              <input
                type="url"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
              />
            </label>
          )}

          <label className="full">
            Nội dung đọc trực tiếp hoặc mô tả hướng dẫn
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nhập tóm tắt kiến thức, nội dung bài đọc hoặc ghi chú để học sinh mở đọc ngay trên web..."
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid #e5e1eb",
                fontFamily: "inherit",
                fontSize: "13px",
                resize: "vertical",
              }}
            />
          </label>

          {error && <p className="student-form-error">{error}</p>}
        </div>

        <div className="student-modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={submitting}>
            Hủy
          </button>
          <button type="submit" className="primary-button" disabled={submitting}>
            {submitting ? "Đang đăng..." : "Đăng tài liệu"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ClassroomMaterialsPanel({
  classroomId,
  materials,
  loading,
  onMaterialsChange,
  onToast,
  showUploadModal,
  onOpenUpload,
  onCloseUpload,
}: {
  classroomId: string | number;
  materials: ClassroomMaterialItem[];
  loading: boolean;
  onMaterialsChange: (next: ClassroomMaterialItem[]) => void;
  onToast?: (msg: string) => void;
  showUploadModal: boolean;
  onOpenUpload: () => void;
  onCloseUpload: () => void;
}) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [reading, setReading] = useState<ClassroomMaterialItem | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((item) => {
      if (catFilter !== "all" && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        (item.fileName || "").toLowerCase().includes(q)
      );
    });
  }, [materials, search, catFilter]);

  async function handleDelete(materialId: number) {
    setDeletingId(materialId);
    try {
      await smartLotusApi.deleteClassroomMaterial(classroomId, materialId);
      onMaterialsChange(materials.filter((m) => m.id !== materialId));
      onToast?.("Đã xóa tài liệu.");
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Không thể xóa tài liệu.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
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
          <span className="section-kicker">🌐 KHO TÀI LIỆU CÔNG KHAI</span>
          <h2 style={{ margin: "2px 0 0", fontSize: "16px" }}>Tài liệu lớp học ({materials.length})</h2>
          <p style={{ margin: "3px 0 0", fontSize: "12px", color: "#6b7280" }}>
            Học sinh có thể vào đọc trực tuyến hoặc tải về để ôn tập.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <div className="search-box" style={{ width: "220px" }}>
            <Icon name="search" size={15} />
            <input
              type="text"
              placeholder="Tìm tên tài liệu..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm tài liệu"
              style={{ border: 0, outline: 0, flex: 1, minWidth: 0, background: "transparent", fontSize: "12px" }}
            />
          </div>
          <select
            className="toolbar-select"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Lọc theo phân loại"
          >
            <option value="all">Tất cả loại</option>
            {Object.entries(MATERIAL_CATEGORIES).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.icon} {meta.label}
              </option>
            ))}
          </select>
          <button type="button" className="primary-button" onClick={onOpenUpload}>
            <Icon name="plus" size={15} />
            <span>Đăng tài liệu</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="smt-empty">
          <p>Đang tải kho tài liệu...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="smt-empty" style={{ padding: "36px 20px" }}>
          <span style={{ fontSize: "30px" }}>📚</span>
          <strong>{materials.length === 0 ? "Lớp chưa có tài liệu công khai nào" : "Không tìm thấy tài liệu phù hợp"}</strong>
          <p>
            {materials.length === 0
              ? "Tải lên file PDF, hình ảnh, đường dẫn hoặc nhập bài đọc để học sinh xem trực tiếp."
              : "Thử đổi từ khóa hoặc chọn phân loại khác."}
          </p>
          {materials.length === 0 && (
            <button type="button" className="primary-button" onClick={onOpenUpload} style={{ marginTop: "12px" }}>
              <Icon name="plus" size={15} /> Đăng tài liệu đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(265px, 1fr))", gap: "14px" }}>
          {filtered.map((mat) => {
            const meta = getCategoryMeta(mat.category);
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
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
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
                    {!mat.isExclusive && (
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "6px",
                          background: "#ecfeff",
                          color: "#0e7490",
                          border: "1px solid #cffafe",
                          fontSize: "10.5px",
                          fontWeight: 750,
                        }}
                      >
                        Công khai
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="smt-action danger"
                    onClick={() => void handleDelete(mat.id)}
                    disabled={deletingId === mat.id}
                    aria-label={`Xóa ${mat.title}`}
                    title="Xóa tài liệu"
                  >
                    <Icon name="trash" size={14} />
                  </button>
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
                  {mat.fileName ? <span>📎 {mat.fileName}</span> : null}
                  {mat.fileSize ? <span>💾 {mat.fileSize}</span> : null}
                  <span>🗓 {new Date(mat.createdAt).toLocaleDateString("vi-VN")}</span>
                </div>

                <div style={{ paddingTop: "8px", borderTop: "1px dashed #ede9f5" }}>
                  <button
                    type="button"
                    onClick={() => setReading(mat)}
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
                    <span>Đọc / Xem tài liệu</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showUploadModal && (
        <MaterialUploadModal
          classroomId={classroomId}
          onClose={onCloseUpload}
          onCreated={(created, msg) => {
            onMaterialsChange([created, ...materials]);
            onCloseUpload();
            onToast?.(msg);
          }}
        />
      )}

      {reading && <MaterialReaderModal material={reading} onClose={() => setReading(null)} />}
    </section>
  );
}
