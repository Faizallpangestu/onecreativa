import { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from "axios";
import * as XLSX from "xlsx";
import Swal from "sweetalert2";
import Layout from "../../components/Layout";
import {
  FileSpreadsheet,
  Award,
  CheckCircle2,
  Download,
  Search,
  Edit3,
  SlidersHorizontal,
  Users,
  TrendingUp,
  AlertCircle,
  X,
  Save,
  BookOpen,
  Star,
  RefreshCw,
  GraduationCap
} from "lucide-react";
import quizChecklist from "../../assets/quiz_exam_checklist.jpg";

const COMPONENT_FIELDS = [
  { key: "tugas", label: "Tugas (Sakubun)" },
  { key: "quiz", label: "Quiz" },
  { key: "kaiwa", label: "Kaiwa AI" },
  { key: "kehadiran", label: "Presensi" },
  { key: "ukom", label: "UKOM" }
];

const SOURCE_LABELS = {
  manual: "Input Manual",
  submissions: "Dari Tugas LMS",
  quiz_attempts: "Dari Quiz LMS",
  kaiwa_sessions: "Dari Kaiwa AI",
  attendance: "Dari Presensi",
  empty: "Belum Ada Data"
};

function getInitialTab(pathname) {
  if (pathname.includes("activity-completion")) return "activity";
  if (pathname.includes("course-completion")) return "completion";
  return "gradebook";
}

function getStatusBadge(status) {
  if (status === "Lulus") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "Remedial") return "bg-rose-50 text-rose-700 border-rose-200";
  if (status === "Dalam Proses") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export default function LmsGradebook() {
  const location = useLocation();
  const [courseId, setCourseId] = useState(1);
  const [classId, setClassId] = useState("ALL_ENROLLED");
  const [data, setData] = useState({
    items: [],
    courses: [],
    classes: [],
    student_grades: [],
    passing_grade: 75
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => getInitialTab(location.pathname));
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("ALL");

  // Modal Edit Nilai Siswa
  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState({
    tugas: "",
    quiz: "",
    kaiwa: "",
    kehadiran: "",
    ukom: "",
    feedback: ""
  });
  const [savingScore, setSavingScore] = useState(false);

  // Modal Edit Bobot Komponen
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [weightForm, setWeightForm] = useState({});
  const [savingWeights, setSavingWeights] = useState(false);
  const [syncingWeb, setSyncingWeb] = useState(false);

  useEffect(() => {
    setActiveTab(getInitialTab(location.pathname));
  }, [location.pathname]);

  useEffect(() => {
    const availableCourses = data.courses || [];
    if (availableCourses.length && !availableCourses.some((course) => Number(course.id) === Number(courseId))) {
      setCourseId(Number(availableCourses[0].id));
    }
  }, [data.courses, courseId]);

  const fetchGradebook = useCallback(async (targetCourseId = courseId, targetClassId = classId) => {
    try {
      setLoading(true);
      const res = await axios.get(`/api/lms_academic.php?action=gradebook&course_id=${targetCourseId}&class_id=${encodeURIComponent(targetClassId)}`);
      if (res.data?.status === "success") {
        setData(res.data);
      }
    } catch (err) {
      console.error(err);
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: err.response?.data?.message || "Gagal memuat data Gradebook dari server",
        showConfirmButton: false,
        timer: 2600
      });
    } finally {
      setLoading(false);
    }
  }, [courseId, classId]);

  useEffect(() => {
    fetchGradebook(courseId, classId);
  }, [courseId, classId, fetchGradebook]);

  const availableBatches = useMemo(() => {
    const set = new Set();
    (data.student_grades || []).forEach((s) => {
      if (s.batch && s.batch !== "-") set.add(s.batch);
    });
    return Array.from(set);
  }, [data.student_grades]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data.student_grades || []).filter((st) => {
      if (selectedBatch !== "ALL" && st.batch !== selectedBatch) return false;
      if (!q) return true;
      return (
        (st.student_name || "").toLowerCase().includes(q) ||
        (st.nis || "").toLowerCase().includes(q) ||
        (st.email || "").toLowerCase().includes(q)
      );
    });
  }, [data.student_grades, selectedBatch, searchQuery]);

  const summaryStats = useMemo(() => {
    const total = filteredStudents.length;
    const withGrades = filteredStudents.filter((s) => s.final_grade !== null);
    const avgFinal =
      withGrades.length > 0
        ? (withGrades.reduce((acc, s) => acc + Number(s.final_grade), 0) / withGrades.length).toFixed(1)
        : "0.0";
    const passed = filteredStudents.filter((s) => s.status === "Lulus").length;
    const remedialOrPending = filteredStudents.filter(
      (s) => s.status === "Remedial" || s.status === "Dalam Proses"
    ).length;
    return { total, avgFinal, passed, remedialOrPending };
  }, [filteredStudents]);

  const openEditModal = (st) => {
    setEditingStudent(st);
    setEditForm({
      tugas: st.scores?.tugas ?? "",
      quiz: st.scores?.quiz ?? "",
      kaiwa: st.scores?.kaiwa ?? "",
      kehadiran: st.scores?.kehadiran ?? "",
      ukom: st.scores?.ukom ?? "",
      feedback: st.feedback || ""
    });
  };

  const handleSaveScore = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingScore(true);
    try {
      const payloadScores = {};
      COMPONENT_FIELDS.forEach(({ key }) => {
        const raw = editForm[key];
        payloadScores[key] = raw === "" || raw === null ? null : Number(raw);
      });
      const res = await axios.post("/api/lms_academic.php?action=save_gradebook_score", {
        course_id: courseId,
        student_id: editingStudent.student_id,
        scores: payloadScores,
        feedback: editForm.feedback
      });
      if (res.data?.status === "success") {
        setEditingStudent(null);
        await fetchGradebook(courseId);
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: `Nilai ${editingStudent.student_name} berhasil disimpan`,
          showConfirmButton: false,
          timer: 2000
        });
      }
    } catch (err) {
      Swal.fire(
        "Gagal Menyimpan",
        err.response?.data?.message || "Pastikan nilai 0-100 dan akun Anda memiliki akses pengajar/admin.",
        "error"
      );
    } finally {
      setSavingScore(false);
    }
  };

  const openWeightModal = () => {
    const initial = {};
    (data.items || []).forEach((it) => {
      initial[it.id] = parseFloat(it.weight_percent) || 0;
    });
    setWeightForm(initial);
    setShowWeightModal(true);
  };

  const totalWeightInput = useMemo(() => {
    return Object.values(weightForm).reduce((acc, v) => acc + (parseFloat(v) || 0), 0);
  }, [weightForm]);

  const handleSaveWeights = async (e) => {
    e.preventDefault();
    if (Math.abs(totalWeightInput - 100) > 0.01) {
      Swal.fire("Bobot Tidak Valid", "Total seluruh bobot komponen harus tepat 100%.", "warning");
      return;
    }
    setSavingWeights(true);
    try {
      const res = await axios.post("/api/lms_academic.php?action=save_gradebook_weights", {
        course_id: courseId,
        weights: weightForm
      });
      if (res.data?.status === "success") {
        setShowWeightModal(false);
        await fetchGradebook(courseId);
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: "Bobot penilaian diperbarui",
          showConfirmButton: false,
          timer: 1800
        });
      }
    } catch (err) {
      Swal.fire("Gagal Menyimpan Bobot", err.response?.data?.message || "Terjadi kesalahan.", "error");
    } finally {
      setSavingWeights(false);
    }
  };

  const handleSyncWeb = async () => {
    if (syncingWeb) return;
    setSyncingWeb(true);
    try {
      const res = await axios.post("/api/lms_academic.php?action=sync_web_students");
      await fetchGradebook(courseId);
      if (res.data?.status === "success") {
        const d = res.data.data || {};
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: `Sinkron creativabridging.com: +${d.inserted ?? 0} baru, ${d.updated ?? 0} update, ${d.archived ?? 0} dinonaktifkan`,
          showConfirmButton: false,
          timer: 2600
        });
      }
    } catch (err) {
      Swal.fire("Gagal Sinkron", err.response?.data?.message || "Tidak dapat terhubung ke creativabridging.com", "error");
    } finally {
      setSyncingWeb(false);
    }
  };

  const handleExportExcel = () => {
    if (filteredStudents.length === 0) {
      Swal.fire("Data Kosong", "Tidak ada data siswa untuk diekspor.", "info");
      return;
    }
    const activeCourse = (data.courses || []).find((c) => Number(c.id) === Number(courseId));
    const exportRows = filteredStudents.map((st, idx) => ({
      No: idx + 1,
      NIS: st.nis || "-",
      "Nama Siswa": st.student_name,
      Kelas: st.class_name || "-",
      Batch: st.batch || "-",
      Level: st.level || "-",
      "Tugas (%)": st.scores?.tugas ?? "-",
      "Quiz (%)": st.scores?.quiz ?? "-",
      "Kaiwa AI (%)": st.scores?.kaiwa ?? "-",
      "Presensi (%)": st.scores?.kehadiran ?? "-",
      "UKOM (%)": st.scores?.ukom ?? "-",
      "Komponen Dinilai": `${st.graded_count || 0}/5`,
      "Nilai Akhir Terbobot": st.final_grade ?? "-",
      Status: st.status,
      "Progres Aktivitas (%)": st.completion?.activity_percent ?? 0,
      "Catatan Pengajar": st.feedback || ""
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Gradebook");
    const safeCourse = (activeCourse?.title || `Course_${courseId}`)
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .slice(0, 30);
    XLSX.writeFile(wb, `Rekap_Gradebook_${safeCourse}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const getWeightLabel = (type, fallback) => {
    const found = (data.items || []).find((it) => it.item_type === type);
    return found ? `${parseFloat(found.weight_percent)}%` : `${fallback}%`;
  };

  return (
    <Layout appearance={{}}>
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* Hero Banner */}
        <div className="relative rounded-3xl bg-gradient-to-r from-[#0d2238] via-[#0f2e4d] to-[#143d63] shadow-md overflow-hidden text-white p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 min-h-[160px]">
          <div
            className="absolute right-0 top-0 bottom-0 w-full md:w-3/5 opacity-40 md:opacity-90 pointer-events-none bg-right bg-cover"
            style={{
              backgroundImage: `url(${quizChecklist})`,
              maskImage: "linear-gradient(to right, transparent, black 30%)",
              WebkitMaskImage: "linear-gradient(to right, transparent, black 30%)"
            }}
          />

          <div className="relative z-10 max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 backdrop-blur-md border border-white/20 text-slate-200">
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-300" />
              Gradebook Terbobot & Pelacakan Kelulusan
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              Buku Nilai (Gradebook) & Completion
            </h1>
            <p className="text-xs md:text-sm text-slate-200/90 leading-relaxed font-normal">
              Agregasi otomatis nilai riil dari Tugas, Quiz, Percakapan Kaiwa AI, Presensi, dan Ujian Kompetensi (KKM: {data.passing_grade}).
            </p>
          </div>

          <div className="relative z-10 self-start md:self-center shrink-0 hidden sm:block">
            <div className="px-5 py-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-center shadow-lg min-w-[140px]">
              <div className="text-[11px] font-medium text-slate-300">
                {new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(new Date())}
              </div>
              <div className="text-sm font-extrabold text-white mt-0.5">
                {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date())}
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar: Course, Batch, Search, Action Buttons */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="flex items-center gap-2 min-w-[200px]">
              <GraduationCap className="w-4 h-4 text-rose-500 shrink-0" />
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full sm:w-56 text-xs font-bold text-slate-800 bg-rose-50/70 border border-rose-200/80 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
              >
                <option value="ALL_ENROLLED">Semua Kelas pada Kurikulum Terpilih</option>
                {(data.classes || []).map((cls) => (
                  <option key={cls.id} value={String(cls.id)}>
                    {cls.name} ({cls.enrolled_count} siswa)
                  </option>
                ))}
                <option value="UNASSIGNED">Belum Masuk Kelas</option>
              </select>
            </div>

            <div className="flex items-center gap-2 min-w-[220px] flex-1 sm:flex-initial">
              <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(Number(e.target.value));
                  setClassId("ALL_ENROLLED");
                  setSelectedBatch("ALL");
                }}
                className="w-full sm:w-64 text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                {(data.courses || []).length > 0 ? (
                  data.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))
                ) : (
                  <option value={1}>Bahasa Jepang Dasar (JF Standard A1 / JLPT N5)</option>
                )}
              </select>
            </div>

            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="ALL">Semua Batch</option>
              {availableBatches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / NIS siswa..."
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncWeb}
              disabled={syncingWeb}
              title="Tarik data terbaru dari creativabridging.com (Intensif & Dana Talang)"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingWeb ? "animate-spin" : ""}`} />
              <span>{syncingWeb ? "Menyinkron..." : "Sinkron Web"}</span>
            </button>
            <button
              type="button"
              onClick={openWeightModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <span>Atur Bobot</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Excel</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-400">Total Siswa Aktif</div>
              <div className="text-xl font-black text-slate-900">{summaryStats.total}</div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-400">Rata-rata Nilai Akhir</div>
              <div className="text-xl font-black text-slate-900">{summaryStats.avgFinal}</div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-400">Siswa Lulus KKM</div>
              <div className="text-xl font-black text-emerald-700">{summaryStats.passed}</div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-400">Dalam Proses / Remedial</div>
              <div className="text-xl font-black text-amber-700">{summaryStats.remedialOrPending}</div>
            </div>
          </div>
        </div>

        {/* Assessment Weight Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {data.items?.map((item) => (
            <div key={item.id} className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate" title={item.item_name}>
                {item.item_name}
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-xl font-black text-slate-900">{parseFloat(item.weight_percent)}%</span>
                <span className="text-[10px] font-medium text-slate-500">Bobot</span>
              </div>
            </div>
          ))}
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("gradebook")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeTab === "gradebook"
              ? "bg-blue-600 text-white shadow-md shadow-blue-200"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
          >
            Gradebook Terbobot
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeTab === "activity"
              ? "bg-blue-600 text-white shadow-md shadow-blue-200"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
          >
            Activity Completion
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("completion")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeTab === "completion"
              ? "bg-blue-600 text-white shadow-md shadow-blue-200"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
          >
            Course Completion Status
          </button>
        </div>

        {/* Tab 1: Gradebook Table */}
        {activeTab === "gradebook" && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Rekap Nilai Riil Siswa Per Kategori</h3>
                <p className="text-xs text-slate-500">
                  Nilai ditarik otomatis dari Tugas, Quiz, Kaiwa AI, Presensi & input manual pengajar. Klik tombol Input / Edit Nilai untuk menilai langsung.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                Menampilkan {filteredStudents.length} siswa
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3.5">Nama Siswa</th>
                    <th className="px-3 py-3.5 text-center">Tugas ({getWeightLabel("tugas", 20)})</th>
                    <th className="px-3 py-3.5 text-center">Quiz ({getWeightLabel("quiz", 20)})</th>
                    <th className="px-3 py-3.5 text-center">Kaiwa AI ({getWeightLabel("kaiwa", 25)})</th>
                    <th className="px-3 py-3.5 text-center">Presensi ({getWeightLabel("kehadiran", 10)})</th>
                    <th className="px-3 py-3.5 text-center">UKOM ({getWeightLabel("ukom", 25)})</th>
                    <th className="px-4 py-3.5 text-center">Nilai Akhir</th>
                    <th className="px-4 py-3.5 text-center">Status</th>
                    <th className="px-6 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="text-center py-10 text-slate-400">
                        Memuat data nilai dari database...
                      </td>
                    </tr>
                  ) : filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-10 text-slate-500">
                        <div className="font-semibold text-slate-600">
                          {classId === "UNASSIGNED"
                            ? "Semua siswa aktif sudah terdaftar di kelas."
                            : "Belum ada siswa yang didaftarkan pada kelas terpilih."}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Daftarkan siswa ke kelas masing-masing (mis. N5 Pagi / N5 Siang) melalui{" "}
                          <Link to="/lms/classes" className="text-blue-600 font-bold hover:underline">
                            Manajemen Kelas
                          </Link>{" "}
                          atau{" "}
                          <Link to="/lms/enrollment" className="text-blue-600 font-bold hover:underline">
                            Enrollment
                          </Link>.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st) => (
                      <tr key={`${st.student_id}-${st.class_id || "none"}`} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">{st.student_name}</div>
                          <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-1 mt-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                              {st.class_name || "Belum Masuk Kelas"}
                            </span>
                            <span>• {st.nis ? `${st.nis} • ` : ""}{st.batch} • Level {st.level}</span>
                          </div>
                        </td>
                        {COMPONENT_FIELDS.map(({ key }) => {
                          const val = st.scores?.[key];
                          const src = st.sources?.[key] || "empty";
                          return (
                            <td key={key} className="px-3 py-4 text-center" title={SOURCE_LABELS[src] || ""}>
                              {val !== null && val !== undefined ? (
                                <div>
                                  <span className={`font-bold ${key === "kaiwa" ? "text-rose-600" : "text-slate-800"}`}>
                                    {val}
                                  </span>
                                  {key === "kaiwa" && st.kaiwa_stars !== null && (
                                    <div className="text-[10px] text-amber-600 font-semibold">
                                      ★ {st.kaiwa_stars}
                                    </div>
                                  )}
                                  {src === "manual" && (
                                    <div className="text-[9px] text-blue-500 font-medium">Manual</div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 font-semibold">-</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-4 py-4 text-center">
                          {st.final_grade !== null ? (
                            <div>
                              <span className="text-sm font-black text-blue-700">{st.final_grade}</span>
                              <div className="text-[10px] text-slate-400">{st.graded_count}/5 komponen</div>
                            </div>
                          ) : (
                            <span className="text-slate-300 font-bold">-</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(st.status)}`}>
                            {st.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(st)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Nilai</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Activity Completion */}
        {activeTab === "activity" && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Progres Penyelesaian Aktivitas Belajar</h3>
              <p className="text-xs text-slate-500">
                Melacak jumlah aktivitas pembelajaran yang telah diselesaikan tiap siswa pada course terpilih.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3.5">Nama Siswa</th>
                    <th className="px-4 py-3.5 text-center">Batch & Level</th>
                    <th className="px-4 py-3.5 text-center">Aktivitas Selesai</th>
                    <th className="px-6 py-3.5">Persentase Progres</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((st) => {
                    const comp = st.completion || {};
                    const pct = comp.activity_percent || 0;
                    return (
                      <tr key={`${st.student_id}-${st.class_id || "none"}`} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">{st.student_name}</div>
                          <div className="text-[10px] text-rose-600 font-semibold">{st.class_name}</div>
                        </td>
                        <td className="px-4 py-4 text-center">{st.batch} • {st.level}</td>
                        <td className="px-4 py-4 text-center font-semibold">
                          {comp.completed_activities || 0} / {comp.total_activities || 0} aktivitas
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-bold text-slate-700 w-10 text-right">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Course Completion Status */}
        {activeTab === "completion" && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Evaluasi Syarat Kelulusan Course Per Siswa</h3>
                <p className="text-xs text-slate-500">
                  Pemetaan pemenuhan syarat akademik: Kaiwa AI (&ge; 3.8 ★), Presensi (&ge; 85%), UKOM (&ge; 70), dan Nilai Akhir (&ge; {data.passing_grade}).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50/80 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">Nama Siswa</th>
                      <th className="px-4 py-3.5 text-center">Kaiwa &ge; 3.8★</th>
                      <th className="px-4 py-3.5 text-center">Presensi &ge; 85%</th>
                      <th className="px-4 py-3.5 text-center">UKOM &ge; 70</th>
                      <th className="px-4 py-3.5 text-center">Nilai Akhir</th>
                      <th className="px-6 py-3.5 text-right">Status Kelulusan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((st) => {
                      const c = st.completion || {};
                      return (
                        <tr key={`${st.student_id}-${st.class_id || "none"}`} className="hover:bg-slate-50/70">
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900">{st.student_name}</div>
                            <div className="text-[10px] text-rose-600 font-semibold">{st.class_name}</div>
                          </td>
                          <td className="px-4 py-4 text-center">
                            {c.meets_kaiwa ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> {st.kaiwa_stars}
                              </span>
                            ) : (
                              <span className="text-slate-400">{st.kaiwa_stars !== null ? `${st.kaiwa_stars} ★` : "-"}</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-center">
                            <span className={c.meets_attendance ? "text-emerald-700 font-bold" : "text-slate-400"}>
                              {st.scores?.kehadiran !== null ? `${st.scores.kehadiran}%` : "-"}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-center">
                            <span className={c.meets_ukom ? "text-emerald-700 font-bold" : "text-slate-400"}>
                              {st.scores?.ukom ?? "-"}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-center font-black text-blue-700">
                            {st.final_grade ?? "-"}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(st.status)}`}>
                              {st.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Kriteria Kelulusan Course (Course Completion Criteria)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-100 bg-slate-50 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Syarat Kelulusan Akademik:</span>
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                    <li>Menyelesaikan aktivitas wajib pada modul course terkait.</li>
                    <li>Mencapai rata-rata skor Kaiwa AI minimal 3.8 / 5.0 bintang.</li>
                    <li>Lulus Ujian Kompetensi Akhir (UKOM) dengan skor minimal 70.</li>
                    <li>Kehadiran minimal 85% dari total pertemuan kelas.</li>
                  </ul>
                </div>
                <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/50 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-blue-900 text-xs">
                    <Award className="w-4 h-4 text-blue-600" />
                    <span>Sertifikat Digital LPK Creativa:</span>
                  </div>
                  <p className="text-xs text-blue-800 leading-relaxed">
                    Siswa yang memenuhi kriteria kelulusan dan melampaui KKM ({data.passing_grade}) berhak memperoleh Sertifikat Kelulusan Program Intensif serta transkrip capaian Can-do JF Standard.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Input / Edit Nilai Siswa */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Input / Edit Nilai Gradebook</h3>
                <p className="text-xs text-slate-500">
                  {editingStudent.student_name} • {editingStudent.batch} ({editingStudent.level})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveScore} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {COMPONENT_FIELDS.map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {label} <span className="text-slate-400 font-normal">(0–100)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      placeholder="Kosongkan = otomatis / belum ada"
                      value={editForm[key]}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, [key]: e.target.value }))}
                      className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Catatan / Umpan Balik Pengajar</label>
                <textarea
                  rows={2}
                  value={editForm.feedback}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, feedback: e.target.value }))}
                  placeholder="Contoh: Penguasaan partikel dan kaiwa sudah sangat baik..."
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingScore}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingScore ? "Menyimpan..." : "Simpan Nilai"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Atur Bobot Komponen */}
      {showWeightModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Atur Bobot Penilaian Course</h3>
                <p className="text-xs text-slate-500">Total keseluruhan bobot harus berjumlah tepat 100%.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowWeightModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWeights} className="p-6 space-y-3">
              {(data.items || []).map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700 flex-1">{it.item_name}</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={weightForm[it.id] ?? 0}
                      onChange={(e) =>
                        setWeightForm((prev) => ({ ...prev, [it.id]: e.target.value }))
                      }
                      className="w-20 text-right text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                    />
                    <span className="text-xs font-bold text-slate-500">%</span>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-extrabold">
                <span>Total Bobot</span>
                <span className={Math.abs(totalWeightInput - 100) < 0.01 ? "text-emerald-600" : "text-rose-600"}>
                  {totalWeightInput}%
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWeightModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWeights}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingWeights ? "Menyimpan..." : "Simpan Bobot"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
