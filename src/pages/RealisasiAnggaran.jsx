import { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  BarChart2, TrendingUp, CheckCircle2, Plus,
  Search, RefreshCw, FileDown, ShieldCheck, Wallet,
  X
} from "lucide-react";
import Swal from "sweetalert2";
import * as XLSX from "xlsx-js-style";
import Layout from "../components/Layout";
import useBudgetRequests from "../hooks/useBudgetRequests";
import {
  budgetReference, formatBudgetMoney, formatBudgetMonth,
  realizeBudgetDirect
} from "../utils/budgetApi";
import { fetchCashBankOptions, buildCashBankOptions } from "../utils/cashBankAccounts";
import "./AnggaranBiaya.css";

const formatRp = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");

export default function RealisasiAnggaran() {
  const navigate = useNavigate();
  const { requests, csrfToken, isLoading, error, refresh } = useBudgetRequests();

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("Semua Departemen");
  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [selectedBudgetForDetail, setSelectedBudgetForDetail] = useState(null);
  const [showRealizeModal, setShowRealizeModal] = useState(false);
  const [targetBudgetForRealize, setTargetBudgetForRealize] = useState(null);
  const [savingRealization, setSavingRealization] = useState(false);
  const [proofFile, setProofFile] = useState(null);
  const [bankOptions, setBankOptions] = useState(() => buildCashBankOptions(null));

  // Form State Catat Realisasi ke Database
  const [formRealize, setFormRealize] = useState({
    budgetId: "",
    nominal: "",
    tanggal: new Date().toISOString().slice(0, 10),
    deskripsi: "",
    sumberDana: "BCA (1832-918-428)",
    bankAccountId: 0,
    vendor: "",
    buktiLink: ""
  });

  // Ambil transaksi pengeluaran aktual langsung dari database MySQL
  const [expenses, setExpenses] = useState([]);

  const loadVerifiedExpenses = useCallback(async () => {
    try {
      const [finRes, bankOpts] = await Promise.all([
        axios.get("/api/finance.php", { params: { type: "expense", _t: Date.now() } }).catch(() => null),
        fetchCashBankOptions().catch(() => buildCashBankOptions(null))
      ]);
      if (Array.isArray(bankOpts) && bankOpts.length > 0) {
        setBankOptions(bankOpts);
      }
      if (finRes?.data?.status === "success" && Array.isArray(finRes.data.data)) {
        const mapped = finRes.data.data.map(row => ({
          id: row.id,
          tanggal: row.transaction_date,
          kategori: row.category || "Beban Operasional",
          deskripsi: row.description || "Pengeluaran Operasional",
          sumberDana: row.bank_name || "Rekening Operasional",
          nominal: Number(row.amount || 0),
          status: row.status || "Paid",
          vendor: row.party_display || row.party_name || row.source || "Vendor LPK"
        }));
        setExpenses(mapped);
      }
    } catch {
      // Ignore background fetch error
    }
  }, []);

  useEffect(() => {
    void loadVerifiedExpenses();
  }, [loadVerifiedExpenses]);

  // Sinkronkan daftar anggaran yang sudah disetujui (Approved)
  const approvedBudgets = useMemo(() => {
    return requests.filter(r =>
      ["approved", "partially_realized", "fully_realized", "closed"].includes(r.status) ||
      Number(r.approved_amount || 0) > 0
    );
  }, [requests]);

  // Kalkulasi CFO Metrics Variance
  const cfoMetrics = useMemo(() => {
    const totalPagu = approvedBudgets.reduce((s, r) => s + Number(r.approved_amount ?? r.total_amount ?? 0), 0);
    const totalCommitted = approvedBudgets.reduce((s, r) => s + Number(r.committed_amount || 0), 0);
    const totalRealized = approvedBudgets.reduce((s, r) => s + Number(r.realized_amount || 0), 0);
    const totalSisa = Math.max(0, totalPagu - totalCommitted - totalRealized);
    const absorptionRate = totalPagu > 0 ? Math.min(100, Math.round((totalRealized / totalPagu) * 100)) : 0;

    return {
      totalPagu,
      totalCommitted,
      totalRealized,
      totalSisa,
      absorptionRate
    };
  }, [approvedBudgets]);

  // Filter Table Realisasi
  const filteredBudgets = useMemo(() => {
    return approvedBudgets.filter(b => {
      const matchSearch = [
        b.title || "",
        b.department_name || "",
        budgetReference(b.id)
      ].some(t => t.toLowerCase().includes(search.toLowerCase()));

      const matchDept = deptFilter === "Semua Departemen" || (b.department_name || "Operasional & Umum") === deptFilter;

      const approvedAmt = Number(b.approved_amount ?? b.total_amount ?? 0);
      const realizedAmt = Number(b.realized_amount || 0);
      const pct = approvedAmt > 0 ? Math.round((realizedAmt / approvedAmt) * 100) : 0;

      let statusCategory = "Efisien";
      if (pct > 95) statusCategory = "Overbudget";
      else if (pct > 75) statusCategory = "Waspada";

      const matchStatus = statusFilter === "Semua Status" || statusCategory === statusFilter;

      return matchSearch && matchDept && matchStatus;
    });
  }, [approvedBudgets, search, deptFilter, statusFilter]);

  // List unique departments
  const departmentsList = useMemo(() => {
    const setDept = new Set(approvedBudgets.map(b => b.department_name || "Operasional & Umum"));
    return ["Semua Departemen", ...Array.from(setDept)];
  }, [approvedBudgets]);

  const openRealizeModalFor = (budgetItem = null) => {
    const defaultBudget = budgetItem || approvedBudgets[0] || null;
    const firstBank = bankOptions[0] || {};
    setTargetBudgetForRealize(defaultBudget);
    setProofFile(null);
    setFormRealize({
      budgetId: defaultBudget ? String(defaultBudget.id) : "",
      nominal: "",
      tanggal: new Date().toISOString().slice(0, 10),
      deskripsi: defaultBudget ? `Realisasi ${defaultBudget.title}` : "",
      sumberDana: firstBank.value || "BCA (1832-918-428)",
      bankAccountId: Number(firstBank.bankAccountId || 0),
      vendor: "",
      buktiLink: ""
    });
    setShowRealizeModal(true);
  };

  // Handler Submit Catat Realisasi Baru ke Database MySQL
  const handleSaveRealization = async (e) => {
    e.preventDefault();
    if (savingRealization) return;

    const budgetId = formRealize.budgetId || targetBudgetForRealize?.id;
    if (!budgetId) {
      Swal.fire("Pilih Pos Anggaran", "Silakan tentukan pos anggaran yang akan direalisasikan.", "warning");
      return;
    }

    const nominalNum = Number(formRealize.nominal) || 0;
    if (nominalNum <= 0) {
      Swal.fire("Nominal Tidak Valid", "Masukkan nominal realisasi pengeluaran yang lebih dari 0.", "warning");
      return;
    }

    const matchedBudget = approvedBudgets.find(b => String(b.id) === String(budgetId));
    const budgetTitle = matchedBudget?.title || "Anggaran Operasional";

    setSavingRealization(true);
    try {
      await realizeBudgetDirect(
        {
          budget_request_id: Number(budgetId),
          amount: nominalNum,
          transaction_date: formRealize.tanggal,
          description: formRealize.deskripsi || `Realisasi ${budgetTitle} (#${budgetReference(budgetId)})`,
          sumber_dana: formRealize.sumberDana,
          bank_account_id: Number(formRealize.bankAccountId || 0),
          vendor: formRealize.vendor || "Mitra / Vendor LPK",
          attachment_link: formRealize.buktiLink || ""
        },
        proofFile,
        csrfToken
      );

      await Promise.all([refresh(), loadVerifiedExpenses()]);
      setShowRealizeModal(false);
      setTargetBudgetForRealize(null);
      setProofFile(null);

      Swal.fire({
        icon: "success",
        title: "✓ Realisasi Berhasil Dicatat!",
        html: `
          <div style="font-size: 13px; text-align: left; line-height: 1.6; color: #334155;">
            <p><strong>Pos Anggaran:</strong> ${budgetTitle}</p>
            <p><strong>Nominal Realisasi:</strong> ${formatRp(nominalNum)}</p>
            <p><strong>Sumber Dana:</strong> ${formRealize.sumberDana}</p>
            <p><strong>Tanggal Bayar:</strong> ${formRealize.tanggal}</p>
            <p style="margin-top: 8px; font-size: 12px; color: #64748b;">
              Pengeluaran ini telah tersimpan permanen di database MySQL, tercatat ke Buku Pengeluaran & Jurnal Kas/Bank, serta memotong sisa pagu anggaran.
            </p>
          </div>
        `,
        confirmButtonColor: "#059669",
        confirmButtonText: "Selesai"
      });
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Gagal menyimpan realisasi ke database.";
      Swal.fire("Gagal Mencatat Realisasi", msg, "error");
    } finally {
      setSavingRealization(false);
    }
  };

  const exportRealisasiReport = () => {
    const headers = [
      "Nomor RAB", "Pos Anggaran / Judul", "Departemen", "Periode",
      "Pagu Disetujui (Rp)", "Komitmen (Rp)", "Realisasi Aktual (Rp)",
      "Sisa Pagu (Rp)", "Penyerapan (%)", "Status Kontrol"
    ];
    const data = filteredBudgets.map(b => {
      const approvedAmt = Number(b.approved_amount ?? b.total_amount ?? 0);
      const committedAmt = Number(b.committed_amount || 0);
      const realizedAmt = Number(b.realized_amount || 0);
      const sisaAmt = Math.max(0, approvedAmt - committedAmt - realizedAmt);
      const pct = approvedAmt > 0 ? Math.round((realizedAmt / approvedAmt) * 100) : 0;
      let status = "Efisien (Aman)";
      if (pct > 95) status = "Overbudget / Kritis";
      else if (pct > 75) status = "Waspada Plafon";

      return [
        budgetReference(b.id),
        b.title,
        b.department_name || "Operasional",
        b.period ? b.period.slice(0, 7) : "-",
        approvedAmt,
        committedAmt,
        realizedAmt,
        sisaAmt,
        `${pct}%`,
        status
      ];
    });

    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([headers, ...data]);
    sheet["!cols"] = headers.map((_, i) => ({ wch: i === 1 ? 38 : 18 }));
    XLSX.utils.book_append_sheet(workbook, sheet, "Realisasi Anggaran");
    XLSX.writeFile(workbook, `Laporan_Realisasi_Anggaran_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <Layout>
      <div className="rab-page">
        {/* ── TOP HEADER ── */}
        <div className="rab-page-heading">
          <div>
            <span className="rab-eyebrow">MODUL AUDIT KEUANGAN & VARIANCE CONTROL</span>
            <h1>Realisasi Anggaran (Budget vs Actual)</h1>
            <p>Monitoring penyerapan pagu dana riil terhadap pengeluaran aktual operasional, honor pengajar, dan sarana LPK Creativa.</p>
          </div>
          <div className="rab-heading-actions">
            <button
              className="rab-button"
              disabled={isLoading}
              onClick={() => { void refresh(); void loadVerifiedExpenses(); }}
            >
              <RefreshCw size={16} /> Perbarui
            </button>
            <button className="rab-button" disabled={!filteredBudgets.length} onClick={exportRealisasiReport}>
              <FileDown size={16} /> Export Realisasi
            </button>
            <button
              className="rab-button rab-button-primary cursor-pointer shadow-sm hover:shadow"
              disabled={!approvedBudgets.length}
              onClick={() => openRealizeModalFor()}
              title={approvedBudgets.length ? "Catat realisasi anggaran" : "Setujui minimal satu RAB terlebih dahulu di menu Anggaran"}
            >
              <Plus size={18} /> Catat Realisasi Baru
            </button>
          </div>
        </div>

        {/* ── ALUR KEUANGAN ── */}
        <div className="rab-flow">
          <span
            onClick={() => navigate("/anggaran")}
            className="text-blue-600 hover:underline cursor-pointer font-semibold"
          >
            1. Pagu Anggaran (Buka Menu Anggaran)
          </span>
          <i>→</i>
          <span className="text-slate-500">2. Persetujuan Manajemen</span>
          <i>→</i>
          <span className="text-blue-700 font-bold"><Wallet size={16} /> 3. Pembayaran Beban Kas Riil</span>
          <i>→</i>
          <span className="text-emerald-700 font-bold"><BarChart2 size={16} /> 4. Realisasi Aktual & Kontrol Pagu</span>
        </div>

        {error && (
          <div className="rab-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        {/* ── 4 KARTU KPI EKSEKUTIF REALISASI (CFO METRICS) ── */}
        <div className="rab-stats">
          <section className="rab-stat rab-stat-green">
            <span className="rab-stat-icon"><CheckCircle2 size={21} /></span>
            <h2>Pagu Anggaran Disetujui</h2>
            <strong>{formatBudgetMoney(cfoMetrics.totalPagu)}</strong>
            <p>{approvedBudgets.length} pos pagu resmi telah diotorisasi</p>
          </section>

          <section className="rab-stat rab-stat-blue">
            <span className="rab-stat-icon"><BarChart2 size={21} /></span>
            <h2>Total Realisasi Pengeluaran</h2>
            <strong className="text-blue-700">{formatBudgetMoney(cfoMetrics.totalRealized)}</strong>
            <p>Pengeluaran kas riil yang telah dibayarkan</p>
          </section>

          <section className="rab-stat rab-stat-amber">
            <span className="rab-stat-icon"><TrendingUp size={21} /></span>
            <h2>Sisa Pagu Tersedia</h2>
            <strong className="text-emerald-700">{formatBudgetMoney(cfoMetrics.totalSisa)}</strong>
            <p>Saldo plafon aman yang belum terserap</p>
          </section>

          <section className="rab-stat rab-stat-rose">
            <span className="rab-stat-icon"><ShieldCheck size={21} /></span>
            <h2>Tingkat Penyerapan Pagu</h2>
            <strong className={cfoMetrics.absorptionRate > 95 ? "text-rose-600" : "text-emerald-600"}>
              {cfoMetrics.absorptionRate}%
            </strong>
            <div className="rab-progress-track">
              <div
                className={`rab-progress-bar ${cfoMetrics.absorptionRate > 95
                    ? "rab-progress-rose"
                    : cfoMetrics.absorptionRate > 75
                      ? "rab-progress-amber"
                      : "rab-progress-green"
                  }`}
                style={{ width: `${Math.min(100, cfoMetrics.absorptionRate)}%` }}
              />
            </div>
          </section>
        </div>

        {/* ── PANEL AUDIT REALISASI PER POS ANGGARAN ── */}
        <section className="rab-panel">
          <div className="rab-panel-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2>Laporan Penyerapan Anggaran (Data Riil Database)</h2>
              <p>Perbandingan nominal pagu yang disetujui terhadap beban kas riil yang telah terverifikasi.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="rab-button rab-button-small cursor-pointer"
                onClick={() => navigate("/anggaran")}
                title="Buka halaman Pagu Anggaran"
              >
                Lihat Pagu Anggaran
              </button>
            </div>
          </div>

          {/* Indikator Efisiensi */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-800">Status Ambang Batas Kontrol Biaya (Budget Variance Control)</h3>
                <p className="text-[11px] text-slate-500">
                  Parameter efisiensi: Hijau (&lt;75% Efisien), Kuning (75-95% Waspada Plafon), Merah (&gt;95% Overbudget).
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rab-badge-pill rab-pill-green">● Efisien (&lt; 75%)</span>
              <span className="rab-badge-pill rab-pill-amber">● Waspada (75 - 95%)</span>
              <span className="rab-badge-pill rab-pill-rose">● Kritis (&gt; 95%)</span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="rab-filters">
            <label className="rab-search">
              <Search size={17} />
              <input
                placeholder="Cari pos anggaran, nomor RAB, atau departemen…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </label>
            <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)}>
              {departmentsList.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="Semua Status">Semua Status Kontrol</option>
              <option value="Efisien">Efisien (Aman)</option>
              <option value="Waspada">Waspada Plafon</option>
              <option value="Overbudget">Overbudget / Kritis</option>
            </select>
            {(search || deptFilter !== "Semua Departemen" || statusFilter !== "Semua Status") && (
              <button
                className="rab-button"
                onClick={() => {
                  setSearch("");
                  setDeptFilter("Semua Departemen");
                  setStatusFilter("Semua Status");
                }}
              >
                Reset Filter
              </button>
            )}
          </div>

          {/* Tabel Realisasi */}
          <div className="rab-table-scroll">
            <table className="rab-table">
              <thead>
                <tr>
                  <th>Pos Anggaran / Judul RAB</th>
                  <th>Departemen</th>
                  <th>Pagu Disetujui</th>
                  <th>Komitmen (PO)</th>
                  <th>Realisasi Aktual</th>
                  <th>Sisa Pagu</th>
                  <th>% Penyerapan</th>
                  <th>Status Kontrol</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="rab-empty">
                      <p className="text-slate-500 font-medium py-4">Memuat data realisasi anggaran dari database…</p>
                    </td>
                  </tr>
                ) : filteredBudgets.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="rab-empty">
                      <div className="py-5 flex flex-col items-center gap-2">
                        <p className="text-slate-500 font-medium">
                          {approvedBudgets.length === 0
                            ? "Belum ada RAB berstatus Disetujui di database. Buat dan setujui RAB di halaman Anggaran terlebih dahulu."
                            : "Tidak ada data realisasi yang cocok dengan filter."}
                        </p>
                        {approvedBudgets.length === 0 && (
                          <button
                            className="rab-button rab-button-primary cursor-pointer"
                            onClick={() => navigate("/anggaran")}
                          >
                            Buka Halaman Anggaran (RAB)
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredBudgets.map(item => {
                    const approvedAmt = Number(item.approved_amount ?? item.total_amount ?? 0);
                    const committedAmt = Number(item.committed_amount || 0);
                    const realizedAmt = Number(item.realized_amount || 0);
                    const sisaAmt = Math.max(0, approvedAmt - committedAmt - realizedAmt);
                    const pct = approvedAmt > 0 ? Math.round((realizedAmt / approvedAmt) * 100) : 0;

                    let statusBadge = "rab-pill-green";
                    let statusText = "Efisien (Aman)";
                    if (pct > 95) {
                      statusBadge = "rab-pill-rose";
                      statusText = "Overbudget / Kritis";
                    } else if (pct > 75) {
                      statusBadge = "rab-pill-amber";
                      statusText = "Waspada Plafon";
                    }

                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.title}</strong>
                          <span className="rab-cell-caption">{budgetReference(item.id)}</span>
                        </td>
                        <td>
                          <span className="font-semibold text-slate-700">{item.department_name || "Operasional & Umum"}</span>
                          <span className="rab-cell-caption">{formatBudgetMonth(item.period || new Date().toISOString())}</span>
                        </td>
                        <td><strong className="text-slate-800">{formatBudgetMoney(approvedAmt)}</strong></td>
                        <td className="text-slate-600">{formatBudgetMoney(committedAmt)}</td>
                        <td><strong className="text-blue-700">{formatBudgetMoney(realizedAmt)}</strong></td>
                        <td><strong className="text-emerald-700">{formatBudgetMoney(sisaAmt)}</strong></td>
                        <td style={{ minWidth: 120 }}>
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                            <span>{pct}%</span>
                          </div>
                          <div className="rab-progress-track">
                            <div
                              className={`rab-progress-bar ${pct > 95 ? "rab-progress-rose" : pct > 75 ? "rab-progress-amber" : "rab-progress-green"
                                }`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        </td>
                        <td>
                          <span className={`rab-badge-pill ${statusBadge}`}>
                            {statusText}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <button
                              className="rab-button rab-button-small rab-button-primary cursor-pointer"
                              disabled={sisaAmt <= 0}
                              onClick={() => openRealizeModalFor(item)}
                              title="Catat bukti transaksi pengeluaran baru untuk RAB ini"
                            >
                              + Realisasi
                            </button>
                            <button
                              className="rab-button rab-button-small cursor-pointer"
                              onClick={() => setSelectedBudgetForDetail(item)}
                              title="Lihat rincian item pengeluaran"
                            >
                              Rincian
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── PANEL BUKU PENGELUARAN KAS RIIL TERVERIFIKASI ── */}
        <section className="rab-panel">
          <div className="rab-panel-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2>Arsip Beban Kas Riil Terverifikasi (Basis Realisasi)</h2>
              <p>Rincian transaksi riil pembayaran kas dari database yang membentuk angka pengeluaran aktual.</p>
            </div>
            <button
              className="rab-button rab-button-small cursor-pointer"
              onClick={() => navigate("/transaksi-pengeluaran")}
            >
              Buka Buku Pengeluaran
            </button>
          </div>

          <div className="rab-table-scroll">
            <table className="rab-table">
              <thead>
                <tr>
                  <th>Tanggal Bayar</th>
                  <th>Uraian Pengeluaran</th>
                  <th>Kategori</th>
                  <th>Pihak / Vendor</th>
                  <th>Sumber Dana</th>
                  <th>Nominal Dibayar</th>
                  <th>Status Kas</th>
                </tr>
              </thead>
              <tbody>
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="rab-empty">Belum ada arsip pengeluaran terverifikasi di database.</td>
                  </tr>
                ) : (
                  expenses.slice(0, 8).map((exp, i) => (
                    <tr key={exp.id || i}>
                      <td>{exp.tanggal}</td>
                      <td><strong>{exp.deskripsi}</strong></td>
                      <td><span className="rab-status bg-slate-100 text-slate-700">{exp.kategori || "Beban Operasional"}</span></td>
                      <td>{exp.vendor || "Vendor LPK"}</td>
                      <td><span className="font-mono text-xs">{exp.sumberDana || "Bank BCA"}</span></td>
                      <td><strong className="text-slate-800">{formatRp(exp.nominal)}</strong></td>
                      <td><span className="rab-status bg-emerald-100 text-emerald-700">{exp.status || "Paid"}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── MODAL CATAT REALISASI PENGELUARAN ── */}
        {showRealizeModal && (
          <div className="rab-modal-backdrop">
            <section className="rab-modal" style={{ maxWidth: 600 }}>
              <div className="rab-modal-heading">
                <div>
                  <h2>Catat Realisasi Pengeluaran Kas</h2>
                  <p>Mencatat bukti pembayaran riil ke database terhadap pagu anggaran yang telah disetujui.</p>
                </div>
                <button disabled={savingRealization} onClick={() => setShowRealizeModal(false)}>
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveRealization}>
                <div className="rab-form-body">
                  <label>
                    Pilih Pos Anggaran *
                    <select
                      required
                      value={formRealize.budgetId || targetBudgetForRealize?.id || ""}
                      onChange={e => {
                        const val = e.target.value;
                        const found = approvedBudgets.find(b => String(b.id) === String(val));
                        setTargetBudgetForRealize(found || null);
                        setFormRealize(p => ({
                          ...p,
                          budgetId: val,
                          deskripsi: found ? `Realisasi ${found.title}` : p.deskripsi
                        }));
                      }}
                    >
                      <option value="">Pilih Pos Anggaran</option>
                      {approvedBudgets.map(b => {
                        const sisa = Number(b.remaining_amount ?? (Number(b.approved_amount ?? b.total_amount) - Number(b.committed_amount || 0) - Number(b.realized_amount || 0)));
                        return (
                          <option key={b.id} value={b.id}>
                            {budgetReference(b.id)} - {b.title} (Sisa Pagu: {formatRp(Math.max(0, sisa))})
                          </option>
                        );
                      })}
                    </select>
                  </label>

                  <div className="rab-form-grid">
                    <label>
                      Nominal Realisasi (Rp) *
                      <input
                        required
                        type="number"
                        min="1"
                        step="0.01"
                        placeholder="Contoh: 1500000"
                        value={formRealize.nominal}
                        onChange={e => setFormRealize({ ...formRealize, nominal: e.target.value })}
                      />
                    </label>
                    <label>
                      Tanggal Pembayaran *
                      <input
                        required
                        type="date"
                        value={formRealize.tanggal}
                        onChange={e => setFormRealize({ ...formRealize, tanggal: e.target.value })}
                      />
                    </label>
                  </div>

                  <div className="rab-form-grid">
                    <label>
                      Sumber Dana / Akun Kas *
                      <select
                        value={formRealize.sumberDana}
                        onChange={e => {
                          const chosen = bankOptions.find(o => o.value === e.target.value);
                          setFormRealize({
                            ...formRealize,
                            sumberDana: e.target.value,
                            bankAccountId: chosen ? Number(chosen.bankAccountId || 0) : 0
                          });
                        }}
                      >
                        {bankOptions.map(opt => (
                          <option key={opt.id} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Penerima Dana / Vendor
                      <input
                        placeholder="Contoh: CV Mitra Sarana"
                        value={formRealize.vendor}
                        onChange={e => setFormRealize({ ...formRealize, vendor: e.target.value })}
                      />
                    </label>
                  </div>

                  <label>
                    Uraian / Keterangan Pembayaran *
                    <textarea
                      required
                      rows={2}
                      placeholder="Uraian kebutuhan yang dibayarkan..."
                      value={formRealize.deskripsi}
                      onChange={e => setFormRealize({ ...formRealize, deskripsi: e.target.value })}
                    />
                  </label>

                  <label>
                    Bukti Nota / Struk Transfer (JPG, PNG, WebP, PDF maks 8 MB — Opsional)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={e => {
                        const file = e.target.files?.[0] || null;
                        if (file && file.size > 8 * 1024 * 1024) {
                          Swal.fire("Ukuran Terlalu Besar", "File bukti maksimal 8 MB.", "warning");
                          e.target.value = "";
                          setProofFile(null);
                          return;
                        }
                        setProofFile(file);
                      }}
                    />
                  </label>

                  <label>
                    Link Dokumen Bukti (Opsional)
                    <input
                      type="url"
                      placeholder="https://drive.google.com/..."
                      value={formRealize.buktiLink}
                      onChange={e => setFormRealize({ ...formRealize, buktiLink: e.target.value })}
                    />
                  </label>
                </div>

                <div className="rab-modal-footer">
                  <button
                    type="button"
                    disabled={savingRealization}
                    className="rab-button"
                    onClick={() => setShowRealizeModal(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingRealization}
                    className="rab-button rab-button-primary"
                  >
                    {savingRealization ? "Menyimpan…" : "Simpan & Realisasikan"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {/* ── MODAL RINCIAN ITEM ANGGARAN ── */}
        {selectedBudgetForDetail && (
          <div className="rab-modal-backdrop">
            <section className="rab-modal" style={{ maxWidth: 700 }}>
              <div className="rab-modal-heading">
                <div>
                  <h2>Rincian Kebutuhan & Realisasi #{budgetReference(selectedBudgetForDetail.id)}</h2>
                  <p>{selectedBudgetForDetail.title} ({selectedBudgetForDetail.department_name || "Operasional & Umum"})</p>
                </div>
                <button onClick={() => setSelectedBudgetForDetail(null)}>
                  <X size={20} />
                </button>
              </div>

              <div className="rab-detail-body">
                <div className="rab-detail-total">
                  <span>Pagu Anggaran Disetujui</span>
                  <strong className="text-slate-900">{formatBudgetMoney(selectedBudgetForDetail.approved_amount ?? selectedBudgetForDetail.total_amount)}</strong>
                </div>
                <div className="rab-detail-total">
                  <span>Total Realisasi Aktual</span>
                  <strong className="text-blue-700">{formatBudgetMoney(selectedBudgetForDetail.realized_amount || 0)}</strong>
                </div>
                <div className="rab-detail-total">
                  <span>Sisa Saldo Pagu</span>
                  <strong className="text-emerald-700">
                    {formatBudgetMoney(
                      Math.max(
                        0,
                        Number(selectedBudgetForDetail.approved_amount ?? selectedBudgetForDetail.total_amount) -
                        Number(selectedBudgetForDetail.committed_amount || 0) -
                        Number(selectedBudgetForDetail.realized_amount || 0)
                      )
                    )}
                  </strong>
                </div>

                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide mt-4 mb-2">Item Rincian Anggaran:</h3>
                <div className="rab-table-scroll">
                  <table className="rab-table">
                    <thead>
                      <tr>
                        <th>Uraian Kebutuhan</th>
                        <th>Qty</th>
                        <th>Satuan</th>
                        <th>Harga</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedBudgetForDetail.items || []).map((it, idx) => (
                        <tr key={it.id || idx}>
                          <td><strong>{it.description}</strong><span className="rab-cell-caption">{it.category}</span></td>
                          <td>{it.quantity}</td>
                          <td>{it.unit}</td>
                          <td>{formatRp(it.unit_price)}</td>
                          <td><strong>{formatRp(it.total_amount || (it.quantity * it.unit_price))}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rab-modal-footer">
                <button className="rab-button" onClick={() => setSelectedBudgetForDetail(null)}>
                  Tutup
                </button>
                <button
                  className="rab-button rab-button-primary"
                  onClick={() => {
                    const target = selectedBudgetForDetail;
                    setSelectedBudgetForDetail(null);
                    openRealizeModalFor(target);
                  }}
                >
                  + Catat Realisasi untuk RAB Ini
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </Layout>
  );
}
