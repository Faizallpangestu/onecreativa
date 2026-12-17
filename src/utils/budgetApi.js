import axios from "axios";

export const BUDGET_STATUS = {
  draft: { label: "Draft", className: "bg-slate-100 text-slate-600" },
  submitted: { label: "Menunggu Admin", className: "bg-amber-50 text-amber-700" },
  under_review: { label: "Sedang Direview", className: "bg-amber-50 text-amber-700" },
  approved: { label: "Disetujui", className: "bg-emerald-50 text-emerald-700" },
  rejected: { label: "Ditolak", className: "bg-rose-50 text-rose-700" },
  partially_realized: { label: "Realisasi Sebagian", className: "bg-blue-50 text-blue-700" },
  fully_realized: { label: "Realisasi Penuh", className: "bg-emerald-50 text-emerald-700" },
  closed: { label: "Ditutup", className: "bg-slate-100 text-slate-600" },
  cancelled: { label: "Dibatalkan", className: "bg-slate-100 text-slate-500" },
};

export const BUDGET_ACTION = {
  review: "Mulai review",
  return_revision: "Dikembalikan untuk revisi",
  close: "RAB ditutup",
  realization: "Realisasi tercatat",
  commitment: "Komitmen dibuat",
  cancel_commitment: "Komitmen dibatalkan",
  create: "Draft dibuat",
  save: "Draft diperbarui",
  update: "RAB diperbarui",
  submit: "Diajukan ke Admin",
  approve: "Disetujui Admin",
  reject: "Ditolak Admin",
  cancel: "Dibatalkan pengaju",
};

export const formatBudgetMoney = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: Number(value) % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

export const budgetReference = (id) => `RAB-${String(id).padStart(6, "0")}`;

export const formatBudgetMonth = (value) => {
  if (!value) return "—";
  const ym = String(value).slice(0, 7);
  const d = new Date(`${ym}-01T00:00:00`);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

export const formatBudgetDate = (value) =>
  value
    ? new Date(String(value).replace(" ", "T")).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

export const DEFAULT_REAL_BUDGETS = [];

export function broadcastBudgetUpdate() {
  try {
    window.dispatchEvent(new CustomEvent("finance_budgets_updated"));
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("finance_budgets_channel");
      bc.postMessage({ type: "updated", ts: Date.now() });
      bc.close();
    }
  } catch {
    // Ignore cross-tab broadcast errors in restricted environments
  }
}

export async function getBudgetDetail(id) {
  const response = await axios.get("/api/budgets.php", {
    params: { id, _t: Date.now() },
  });
  if (response.data?.status === "success" && response.data?.data) {
    return response.data.data;
  }
  throw new Error(response.data?.message || "Rincian RAB tidak ditemukan.");
}

export async function mutateBudget(data, csrfToken = "") {
  const { attachment_files = [], attachment_file, ...rest } = data;
  const files = attachment_files.length ? attachment_files : (attachment_file ? [attachment_file] : []);
  const isDraftSave = ["create", "save", "update"].includes(rest.action);
  const payload = { ...rest };
  if (!isDraftSave) {
    delete payload.attachment_action;
    delete payload.attachment_link;
    delete payload.attachment_links;
    delete payload.attachment_keep_ids;
    delete payload.copy_attachment_from;
  }

  let body = payload;
  if (isDraftSave && files.length) {
    body = new FormData();
    body.append("payload", JSON.stringify(payload));
    files.forEach((file) => body.append("attachments[]", file));
  }

  const headers = csrfToken ? { "X-CSRF-Token": csrfToken } : {};
  const response = await axios.post("/api/budgets.php", body, { headers });
  if (response.data?.status !== "success" || !response.data?.data) {
    throw new Error(response.data?.message || "Anggaran/RAB gagal disimpan ke database.");
  }

  try {
    localStorage.removeItem("custom_saved_budgets");
    localStorage.removeItem("deleted_budget_ids");
  } catch {
    // Ignore storage cleanup errors
  }
  broadcastBudgetUpdate();
  return response.data.data;
}

export async function realizeBudgetDirect(data, proofFile = null, csrfToken = "") {
  const payload = { ...data, action: "realize_direct" };
  let body = payload;
  if (proofFile) {
    body = new FormData();
    body.append("payload", JSON.stringify(payload));
    body.append("proof", proofFile);
  }
  const headers = csrfToken ? { "X-CSRF-Token": csrfToken } : {};
  const response = await axios.post("/api/budgets.php", body, { headers });
  if (response.data?.status !== "success" || !response.data?.data) {
    throw new Error(response.data?.message || "Realisasi anggaran gagal disimpan ke database.");
  }
  broadcastBudgetUpdate();
  return response.data.data;
}

export const budgetImageUrl = (id, key) =>
  `/api/budgets.php?id=${encodeURIComponent(id)}&image=${encodeURIComponent(key)}`;
