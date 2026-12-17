import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X, CheckCircle2 } from "lucide-react";
import { formatBudgetMoney } from "../utils/budgetApi";

const newItem = () => ({
  key: crypto.randomUUID(),
  category: "",
  description: "",
  quantity: 1,
  unit: "pcs",
  unit_price: "",
});

export default function BudgetRequestForm({
  initial,
  permissions,
  saving,
  error,
  onSave,
  onClose,
}) {
  const initialAttachments = Array.isArray(initial?.attachments)
    ? initial.attachments
    : [
        ...(initial?.attachment_key ? [{ id: 0, attachment_type: "file", attachment_key: initial.attachment_key, attachment_name: initial.attachment_name }] : []),
        ...(initial?.attachment_link ? [{ id: 0, attachment_type: "link", attachment_link: initial.attachment_link }] : []),
      ];
  const [form, setForm] = useState(() => ({
    department_name: initial?.department_name || "",
    requester_name: initial?.requester_name || (initial?.id ? initial?.created_by_name || "" : ""),
    id: initial?.id,
    version: initial?.version,
    request_key: crypto.randomUUID(),
    title: initial?.title || "",
    period:
      initial?.period?.slice(0, 7) ||
      `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`,
    notes: initial?.notes || "",
    items:
      Array.isArray(initial?.items) && initial.items.length > 0
        ? initial.items.map((item) => ({ ...item, key: crypto.randomUUID() }))
        : [newItem()],
    attachment_links: initialAttachments.filter((item) => item.attachment_type === "link").map((item) => item.attachment_link).filter(Boolean),
    attachment_link_ids: initialAttachments.filter((item) => item.attachment_type === "link").map((item) => Number(item.id)).filter(Boolean),
    attachment_keep_ids: initialAttachments.map((item) => Number(item.id)).filter(Boolean),
    attachment_action: "keep",
    attachment_files: [],
    copy_attachment_from: !initial?.id ? initial?.copy_attachment_from : undefined,
  }));

  const submitModeRef = useRef(
    initial?.status === "submitted" || initial?.status === "under_review" ? "submit" : "draft"
  );

  const [newLink, setNewLink] = useState("");
  const [attachmentError, setAttachmentError] = useState("");
  const fileInput = useRef(null);

  useEffect(() => {
    return () => {
    };
  }, []);

  const selectFiles = (event) => {
    const files = Array.from(event.target.files || []);
    const invalid = files.find((file) => !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type) || file.size > 2 * 1024 * 1024 || !file.size);
    if (invalid || form.attachment_files.length + files.length > 10) {
      setAttachmentError("Pilih maksimal 10 file JPG, PNG, WebP, atau PDF; masing-masing maksimal 2 MB.");
      event.target.value = "";
      return;
    }
    setAttachmentError("");
    setForm((previous) => ({ ...previous, attachment_files: [...previous.attachment_files, ...files], attachment_action: "replace" }));
    event.target.value = "";
  };

  const removeExistingAttachment = (attachmentId) => {
    setForm((previous) => ({
      ...previous,
      attachment_keep_ids: previous.attachment_keep_ids.filter((id) => id !== Number(attachmentId)),
      attachment_links: previous.attachment_links,
      attachment_action: "replace",
    }));
  };

  const addLink = () => {
    const value = newLink.trim();
    if (!/^https?:\/\//i.test(value)) {
      setAttachmentError("Link harus dimulai dengan http:// atau https://.");
      return;
    }
    if (form.attachment_links.includes(value)) return;
    if (form.attachment_links.length >= 20) {
      setAttachmentError("Maksimal 20 link referensi.");
      return;
    }
    setAttachmentError("");
    setForm((previous) => ({ ...previous, attachment_links: [...previous.attachment_links, value], attachment_link_ids: [...previous.attachment_link_ids, 0], attachment_action: "replace" }));
    setNewLink("");
  };

  const updateItem = (key, field, value) =>
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item) =>
        item.key === key ? { ...item, [field]: value } : item
      ),
    }));

  const total =
    form.items.reduce(
      (sum, item) =>
        sum + Math.round(Number(item.unit_price || 0) * 100) * Number(item.quantity || 0),
      0
    ) / 100;

  const canDirectApprove = Boolean(permissions?.can_approve && permissions?.can_self_approve);

  const handleFormSubmit = (event) => {
    event.preventDefault();
    const submitterVal = event.nativeEvent?.submitter?.value || submitModeRef.current;
    const isAutoApprove = submitterVal === "approve" && canDirectApprove;
    const isSubmit = submitterVal === "submit" || isAutoApprove;
    onSave({
      ...form,
      department_name: form.department_name.trim(),
      requester_name: form.requester_name.trim(),
      submit: isSubmit,
      auto_approve: isAutoApprove,
    });
  };

  return (
    <div className="rab-modal-backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="rab-form-title"
        className="rab-modal rab-form-modal"
      >
        <div className="rab-modal-heading">
          <div>
            <h2 id="rab-form-title">
              {initial?.id ? "Edit Rencana Anggaran (RAB)" : "Buat RAB Kebutuhan Kantor"}
            </h2>
            <p>
              Isi judul, departemen pengaju, nama PIC, kategori, dan rincian kebutuhan secara manual untuk disimpan ke database.
            </p>
          </div>
          <button disabled={saving} onClick={onClose} aria-label="Tutup formulir">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit}>
          <div className="rab-form-body">
            {error && (
              <div role="alert" className="rab-error">
                {error}
              </div>
            )}

            <div className="rab-form-grid">
              <label>
                Judul RAB *
                <input
                  autoFocus
                  required
                  maxLength={180}
                  placeholder="Contoh: Kebutuhan kantor bulan Oktober"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                />
              </label>
              <label>
                Periode RAB *
                <input
                  required
                  type="month"
                  min="1900-01"
                  max="2299-12"
                  value={form.period}
                  onChange={(event) => setForm({ ...form, period: event.target.value })}
                />
              </label>
            </div>

            <div className="rab-form-grid">
              <label>
                Departemen yang Mengajukan *
                <input
                  required
                  maxLength={150}
                  placeholder="Contoh: Operasional, Finance, Akademik, HRD"
                  value={form.department_name}
                  onChange={(event) => setForm({ ...form, department_name: event.target.value })}
                />
              </label>
              <label>
                PIC yang Mengajukan (Atas Nama) *
                <input
                  required
                  maxLength={150}
                  placeholder="Contoh: Budi Santoso / Ibu Sari"
                  value={form.requester_name}
                  onChange={(event) => setForm({ ...form, requester_name: event.target.value })}
                />
              </label>
            </div>

            <div className="rab-items-heading">
              <h3>Rincian Kebutuhan</h3>
              <button
                type="button"
                disabled={saving || form.items.length >= 200}
                onClick={() => setForm({ ...form, items: [...form.items, newItem()] })}
              >
                <Plus size={16} /> Tambah Item
              </button>
            </div>

            <div className="rab-items">
              {form.items.map((item, index) => (
                <div className="rab-item" key={item.key}>
                  <div className="rab-item-heading">
                    <strong>Kebutuhan {index + 1}</strong>
                    <button
                      type="button"
                      aria-label={`Hapus kebutuhan ${index + 1}`}
                      disabled={saving || form.items.length === 1}
                      onClick={() =>
                        setForm({
                          ...form,
                          items: form.items.filter((row) => row.key !== item.key),
                        })
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="rab-form-grid">
                    <label>
                      Kategori *
                      <input
                        required
                        maxLength={100}
                        placeholder="Contoh: Perlengkapan Kantor, ATK, Konsumsi"
                        value={item.category}
                        onChange={(event) =>
                          updateItem(item.key, "category", event.target.value)
                        }
                      />
                    </label>
                    <label>
                      Kebutuhan *
                      <input
                        required
                        maxLength={500}
                        placeholder="Nama barang atau kebutuhan"
                        value={item.description}
                        onChange={(event) =>
                          updateItem(item.key, "description", event.target.value)
                        }
                      />
                    </label>
                  </div>
                  <div className="rab-item-numbers">
                    <label>
                      Jumlah *
                      <input
                        required
                        type="number"
                        min="1"
                        max="999999"
                        step="1"
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(item.key, "quantity", event.target.value)
                        }
                      />
                    </label>
                    <label>
                      Satuan *
                      <input
                        required
                        maxLength={40}
                        value={item.unit}
                        onChange={(event) =>
                          updateItem(item.key, "unit", event.target.value)
                        }
                      />
                    </label>
                    <label>
                      Harga Satuan (Rp) *
                      <input
                        required
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(event) =>
                          updateItem(item.key, "unit_price", event.target.value)
                        }
                      />
                    </label>
                    <div className="rab-item-total">
                      <span>Subtotal</span>
                      <strong>
                        {formatBudgetMoney(
                          (Math.round(Number(item.unit_price || 0) * 100) *
                            Number(item.quantity || 0)) /
                          100
                        )}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <label>
              Catatan Pengajuan
              <textarea
                maxLength={2000}
                rows={3}
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                placeholder="Tujuan atau alasan kebutuhan kantor ini"
              />
            </label>

            <div className="rab-attachment rab-attachment-form">
              <h3>
                Lampiran Pengajuan <small>Opsional</small>
              </h3>
              <p>
                Tambahkan foto barang, penawaran harga, atau link referensi untuk diperiksa Admin.
              </p>
              <label>
                File Referensi (bisa lebih dari satu)
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  disabled={saving}
                  onChange={selectFiles}
                />
                <small>JPG, PNG, atau WebP · maksimal 2 MB</small>
              </label>
              {attachmentError && (
                <p className="rab-error" role="alert">
                  {attachmentError}
                </p>
              )}
              {initialAttachments.filter((item) => item.attachment_type === "file" && form.attachment_keep_ids.includes(Number(item.id))).map((item) => (
                <div className="rab-attachment-row" key={`existing-${item.id}-${item.attachment_key || item.attachment_link}`}>
                  <span>{item.attachment_name || item.attachment_link || "Lampiran tersimpan"}</span>
                  <button type="button" disabled={saving} onClick={() => removeExistingAttachment(item.id)}><Trash2 size={15} /> Hapus</button>
                </div>
              ))}
              {form.attachment_files.map((file, index) => (
                <div className="rab-attachment-row" key={`${file.name}-${file.size}-${index}`}>
                  <span>{file.name}</span>
                  <button type="button" disabled={saving} onClick={() => setForm((previous) => ({ ...previous, attachment_files: previous.attachment_files.filter((_, i) => i !== index), attachment_action: "replace" }))}><Trash2 size={15} /> Hapus</button>
                </div>
              ))}
              <label>
                Link Referensi (bisa lebih dari satu)
                <div className="rab-link-entry">
                  <input type="url" maxLength={2048} placeholder="https://contoh.com/produk-atau-penawaran" value={newLink} disabled={saving} onChange={(event) => setNewLink(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addLink(); } }} />
                  <button type="button" disabled={saving || !newLink.trim()} onClick={addLink}><Plus size={15} /> Tambah</button>
                </div>
              </label>
              {form.attachment_links.map((link, index) => (
                <div className="rab-attachment-row" key={`${link}-${index}`}>
                  <span>{link}</span>
                  <button type="button" disabled={saving} onClick={() => setForm((previous) => ({ ...previous, attachment_links: previous.attachment_links.filter((_, i) => i !== index), attachment_link_ids: previous.attachment_link_ids.filter((_, i) => i !== index), attachment_keep_ids: previous.attachment_keep_ids.filter((id) => id !== previous.attachment_link_ids[index]), attachment_action: "replace" }))}><Trash2 size={15} /> Hapus</button>
                </div>
              ))}
            </div>
          </div>

          <div className="rab-modal-footer">
            <div className="rab-form-total">
              <span>Total Pagu Anggaran</span>
              <strong>{formatBudgetMoney(total)}</strong>
            </div>
            <div className="rab-footer-buttons">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rab-button"
              >
                Batal
              </button>
              <button
                type="submit"
                value="draft"
                disabled={saving}
                onClick={() => {
                  submitModeRef.current = "draft";
                }}
                className="rab-button"
              >
                {saving
                  ? "Menyimpan…"
                  : initial?.id
                    ? "Simpan sebagai Draft"
                    : "Simpan Draft"}
              </button>
              <button
                type="submit"
                value="submit"
                disabled={saving}
                onClick={() => {
                  submitModeRef.current = "submit";
                }}
                className="rab-button rab-button-primary"
              >
                {initial?.id ? "Simpan & Ajukan" : "Ajukan RAB"}
              </button>
              {canDirectApprove && (
                <button
                  type="submit"
                  value="approve"
                  disabled={saving}
                  onClick={() => {
                    submitModeRef.current = "approve";
                  }}
                  className="rab-button rab-button-primary"
                  style={{ background: "#059669", borderColor: "#059669" }}
                  title="Simpan dan langsung otorisasi sebagai Pagu Disetujui (Admin)"
                >
                  <CheckCircle2 size={16} /> Simpan & Setujui
                </button>
              )}
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
