import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Layout from "../../components/Layout";
import {
  Activity,
  ArrowRight,
  BookOpen,
  FileBarChart2,
  GraduationCap,
  Mic,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";

const views = {
  "/lms/analytics-siswa": { key: "students", title: "Progres Siswa", description: "Pantau penyelesaian aktivitas belajar setiap siswa pada kelas yang dapat Anda akses." },
  "/lms/learning-progress": { key: "students", title: "Progres Siswa", description: "Pantau penyelesaian aktivitas belajar setiap siswa pada kelas yang dapat Anda akses." },
  "/lms/analytics-kelas": { key: "classes", title: "Progres Kelas", description: "Lihat perkembangan aktivitas dan jumlah siswa pada setiap kelas." },
  "/lms/analytics-kaiwa": { key: "kaiwa", title: "Analitik Percakapan", description: "Pantau hasil sesi Kaiwa yang sudah dievaluasi berdasarkan empat aspek penilaian." },
  "/lms/evaluasi-kaiwa": { key: "kaiwa", title: "Analitik Percakapan", description: "Pantau hasil sesi Kaiwa yang sudah dievaluasi berdasarkan empat aspek penilaian." },
  "/lms/laporan-akademik": { key: "academic", title: "Laporan Akademik", description: "Ringkasan siswa, kelas, aktivitas kurikulum, dan hasil evaluasi percakapan." },
  "/lms/siswa-notes": { key: "academic", title: "Laporan Akademik", description: "Ringkasan siswa, kelas, aktivitas kurikulum, dan hasil evaluasi percakapan." },
};

const emptyData = { students: [], classes: [], kaiwa: { summary: {}, students: [] }, academic: {} };
const number = (value, digits = 0) => value == null || value === "" ? "—" : Number(value).toLocaleString("id-ID", { maximumFractionDigits: digits });
const average = (values) => {
  const usable = values.map(Number).filter(Number.isFinite);
  return usable.length ? usable.reduce((sum, value) => sum + value, 0) / usable.length : null;
};

function MetricCard({ icon: Icon, label, value, note, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 ring-blue-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
  };
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40">
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ${tones[tone]}`}><Icon size={19} /></span>
        <h2 className="text-sm font-medium text-slate-600">{label}</h2>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
      {note && <p className="mt-1 text-xs leading-relaxed text-slate-500">{note}</p>}
    </article>
  );
}

function SearchField({ value, onChange, placeholder }) {
  return (
    <label className="relative block min-w-0 flex-1">
      <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
    </label>
  );
}

function ProgressCell({ value, totalActivities = null }) {
  if (totalActivities === 0) {
    return <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Aktivitas belum tersedia</span>;
  }
  if (value == null) return <span className="text-sm text-slate-400">Belum ada progres</span>;
  const safeValue = Math.max(0, Math.min(100, Number(value)));
  return (
    <div className="flex min-w-36 items-center gap-2.5">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${safeValue}%` }} /></div>
      <span className="w-12 text-right text-xs font-semibold tabular-nums text-slate-600">{number(safeValue, 1)}%</span>
    </div>
  );
}

function Score({ value }) {
  if (value == null) return <span className="text-slate-400">—</span>;
  return <span className="font-semibold tabular-nums text-slate-700">{number(value, 1)}<span className="font-normal text-slate-400"> / 5</span></span>;
}

function DataTable({ headers, rows, loading, empty, renderRow, minWidth = "min-w-[700px]" }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/40">
      <div className="overflow-x-auto">
        <table className={`w-full ${minWidth} text-left text-sm`}>
          <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500"><tr>{headers.map((header) => <th key={header} className="px-5 py-3.5 font-semibold">{header}</th>)}</tr></thead>
          {rows.length > 0 ? <tbody className="divide-y divide-slate-100">{rows.map(renderRow)}</tbody> : <tbody><tr><td colSpan={headers.length} className="px-5 py-14 text-center">
            <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-slate-100 text-slate-400"><FileBarChart2 size={20} /></div>
            <p className="mt-3 text-sm font-semibold text-slate-700">{loading ? "Memuat data laporan…" : empty}</p>
            {!loading && <p className="mt-1 text-xs text-slate-500">Coba ubah filter atau periksa pendaftaran kelas dan pengaturan kurikulum.</p>}
          </td></tr></tbody>}
        </table>
      </div>
    </div>
  );
}

function ReportSection({ title, description, count, children }) {
  return <section className="space-y-4">
    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
      <div><h2 className="text-base font-bold text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>
      {count != null && <span className="text-xs font-medium text-slate-500">{number(count)} data</span>}
    </div>
    {children}
  </section>;
}

export default function LmsAnalytics() {
  const { pathname } = useLocation();
  const view = views[pathname] || views["/lms/laporan-akademik"];
  const [data, setData] = useState(emptyData);
  const [classId, setClassId] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/lms_analytics.php", { credentials: "include" });
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Laporan belum dapat dimuat.");
      setData({ ...emptyData, ...(result.data || {}), kaiwa: { ...emptyData.kaiwa, ...(result.data?.kaiwa || {}) } });
    } catch (err) {
      setError(err.message || "Terjadi kesalahan saat memuat laporan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const classOptions = useMemo(() => data.classes || [], [data.classes]);
  const query = search.trim().toLocaleLowerCase("id-ID");
  const visibleStudents = useMemo(() => (data.students || []).filter((student) =>
    (classId === "all" || String(student.class_id) === classId) &&
    `${student.student_name} ${student.nis || ""} ${student.class_name}`.toLocaleLowerCase("id-ID").includes(query)
  ), [data.students, classId, query]);
  const visibleClasses = useMemo(() => classOptions.filter((row) =>
    `${row.class_name} ${row.course_title || ""} ${row.level || ""}`.toLocaleLowerCase("id-ID").includes(query)
  ), [classOptions, query]);
  const visibleKaiwa = useMemo(() => (data.kaiwa?.students || []).filter((student) =>
    `${student.student_name}`.toLocaleLowerCase("id-ID").includes(query)
  ), [data.kaiwa, query]);
  const academic = data.academic || {};
  const kaiwa = data.kaiwa?.summary || {};
  const filteredProgress = average(visibleStudents.filter((row) => row.progress_percent != null).map((row) => row.progress_percent));

  return <Layout appearance={{}}>
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700"><span className="h-2 w-2 rounded-full bg-emerald-500" />Analitik pembelajaran</div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{view.title}</h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500">{view.description}</p>
          </div>
          <button onClick={load} disabled={loading} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-wait disabled:opacity-60">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />{loading ? "Memuat…" : "Muat ulang"}
          </button>
        </div>
      </header>

      {error && <div role="alert" className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center"><span>{error}</span><button onClick={load} className="inline-flex items-center gap-1.5 self-start font-semibold hover:underline sm:self-auto">Coba lagi <ArrowRight size={14} /></button></div>}

      {view.key === "students" && <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard icon={Users} label="Siswa pada filter ini" value={loading ? "…" : number(visibleStudents.length)} note="Sesuai kelas dan pencarian" />
          <MetricCard icon={Activity} label="Rata-rata progres" value={loading ? "…" : filteredProgress == null ? "Belum tersedia" : `${number(filteredProgress, 1)}%`} note={filteredProgress == null ? "Kurikulum belum memiliki aktivitas wajib" : "Rata-rata siswa yang memiliki data progres"} tone="emerald" />
          <MetricCard icon={BookOpen} label="Aktivitas selesai" value={loading ? "…" : number(visibleStudents.reduce((sum, row) => sum + Number(row.completed_activities || 0), 0))} note="Jumlah aktivitas wajib yang dituntaskan" tone="violet" />
        </section>
        <ReportSection title="Rincian progres siswa" description="Gunakan filter untuk menemukan siswa atau kelas tertentu." count={visibleStudents.length}>
          <div className="flex flex-col gap-3 sm:flex-row">
            <select aria-label="Filter kelas" value={classId} onChange={(event) => setClassId(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"><option value="all">Semua kelas</option>{classOptions.map((row) => <option key={row.class_id} value={row.class_id}>{row.class_name}</option>)}</select>
            <SearchField value={search} onChange={setSearch} placeholder="Cari nama siswa, NIS, atau kelas…" />
          </div>
          <DataTable headers={["Siswa", "Kelas", "Kurikulum", "Aktivitas selesai", "Progres"]} rows={visibleStudents} loading={loading} empty="Siswa tidak ditemukan pada kelas yang dipilih." renderRow={(row) => <tr key={`${row.class_id}-${row.student_id}`} className="transition hover:bg-slate-50/70">
            <td className="px-5 py-4"><div className="font-semibold text-slate-800">{row.student_name}</div><div className="mt-0.5 text-xs text-slate-500">NIS {row.nis || "belum tersedia"}</div></td>
            <td className="px-5 py-4 text-slate-600">{row.class_name}</td>
            <td className="px-5 py-4 text-slate-600">{row.course_title || <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Kurikulum belum terhubung</span>}</td>
            <td className="px-5 py-4 tabular-nums text-slate-600">{number(row.completed_activities)} / {number(row.total_activities)}</td>
            <td className="px-5 py-4"><ProgressCell value={row.progress_percent} totalActivities={Number(row.total_activities)} /></td>
          </tr>} />
        </ReportSection>
      </>}

      {view.key === "classes" && <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard icon={BookOpen} label="Kelas dengan siswa" value={loading ? "…" : number(classOptions.length)} note="Kelas dalam cakupan akun Anda" />
          <MetricCard icon={Users} label="Siswa terdaftar" value={loading ? "…" : number(academic.student_count)} note="Terdaftar pada kelas yang dipantau" tone="emerald" />
          <MetricCard icon={Activity} label="Aktivitas wajib selesai" value={loading ? "…" : `${number(academic.completed_activities)} / ${number(academic.total_activities)}`} note="Akumulasi aktivitas di semua kelas" tone="violet" />
        </section>
        <ReportSection title="Perbandingan kelas" description="Periksa keterhubungan kurikulum dan aktivitas wajib setiap kelas." count={visibleClasses.length}>
          <SearchField value={search} onChange={setSearch} placeholder="Cari nama kelas atau kurikulum…" />
          <DataTable headers={["Kelas", "Kurikulum", "Siswa", "Aktivitas selesai", "Rata-rata progres"]} rows={visibleClasses} loading={loading} empty="Kelas tidak ditemukan atau belum memiliki siswa terdaftar." renderRow={(row) => <tr key={row.class_id} className="transition hover:bg-slate-50/70">
            <td className="px-5 py-4"><div className="font-semibold text-slate-800">{row.class_name}</div><div className="mt-0.5 text-xs text-slate-500">{row.level || "Level belum diatur"}</div></td>
            <td className="px-5 py-4">{row.course_title ? <span className="text-slate-600">{row.course_title}</span> : <Link to="/lms/classes" className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 hover:bg-amber-100">Hubungkan kurikulum <ArrowRight size={12} /></Link>}</td>
            <td className="px-5 py-4 tabular-nums text-slate-600">{number(row.student_count)}</td>
            <td className="px-5 py-4 tabular-nums text-slate-600">{number(row.completed_activities)} / {number(row.total_activities)}</td>
            <td className="px-5 py-4"><ProgressCell value={row.average_progress} totalActivities={Number(row.total_activities)} /></td>
          </tr>} />
        </ReportSection>
      </>}

      {view.key === "kaiwa" && <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <MetricCard icon={Mic} label="Sesi dievaluasi" value={loading ? "…" : number(kaiwa.session_count)} note="Sesi dengan hasil evaluasi" />
          <MetricCard icon={GraduationCap} label="Skor keseluruhan" value={kaiwa.average_score == null ? "—" : `${number(kaiwa.average_score, 1)} / 5`} note="Rata-rata seluruh siswa" tone="emerald" />
          <MetricCard icon={BookOpen} label="Tata bahasa" value={kaiwa.grammar == null ? "—" : `${number(kaiwa.grammar, 1)} / 5`} tone="violet" />
          <MetricCard icon={BookOpen} label="Kosakata" value={kaiwa.vocabulary == null ? "—" : `${number(kaiwa.vocabulary, 1)} / 5`} tone="amber" />
          <MetricCard icon={Activity} label="Kelancaran · Kewajaran" value={`${number(kaiwa.fluency, 1)} · ${number(kaiwa.naturalness, 1)}`} note="Skala masing-masing 0–5" />
        </section>
        <ReportSection title="Hasil per siswa" description="Nilai diambil dari sesi Kaiwa yang telah dievaluasi." count={visibleKaiwa.length}>
          <SearchField value={search} onChange={setSearch} placeholder="Cari nama siswa…" />
          <DataTable headers={["Siswa", "Sesi", "Tata bahasa", "Kosakata", "Kelancaran", "Kewajaran", "Rata-rata", "Terakhir"]} rows={visibleKaiwa} loading={loading} empty="Belum ada sesi Kaiwa yang selesai dievaluasi." minWidth="min-w-[900px]" renderRow={(row) => <tr key={row.user_id} className="transition hover:bg-slate-50/70">
            <td className="px-5 py-4 font-semibold text-slate-800">{row.student_name}</td><td className="px-5 py-4 tabular-nums text-slate-600">{number(row.session_count)}</td>
            <td className="px-5 py-4"><Score value={row.grammar} /></td><td className="px-5 py-4"><Score value={row.vocabulary} /></td><td className="px-5 py-4"><Score value={row.fluency} /></td><td className="px-5 py-4"><Score value={row.naturalness} /></td><td className="px-5 py-4"><Score value={row.average_score} /></td>
            <td className="px-5 py-4 text-slate-500">{row.last_session ? new Date(row.last_session).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
          </tr>} />
        </ReportSection>
      </>}

      {view.key === "academic" && <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={Users} label="Siswa terdaftar" value={loading ? "…" : number(academic.student_count)} note="Pada kelas yang dipantau" />
          <MetricCard icon={BookOpen} label="Kelas terpantau" value={loading ? "…" : number(academic.class_count)} note="Kelas yang memiliki siswa" tone="emerald" />
          <MetricCard icon={Activity} label="Rata-rata progres" value={academic.average_progress == null ? "Belum tersedia" : `${number(academic.average_progress, 1)}%`} note={academic.total_activities > 0 ? "Berdasarkan aktivitas wajib" : "Aktivitas wajib belum ditambahkan ke kurikulum"} tone="violet" />
          <MetricCard icon={Mic} label="Sesi Kaiwa dievaluasi" value={loading ? "…" : number(academic.kaiwa_sessions)} note="Hasil evaluasi yang tercatat" tone="amber" />
        </section>
        <ReportSection title="Ringkasan per kelas" description="Gunakan ringkasan ini untuk melihat kelas yang siap dipantau dan yang masih perlu disiapkan." count={visibleClasses.length}>
          <SearchField value={search} onChange={setSearch} placeholder="Cari nama kelas atau kurikulum…" />
          <DataTable headers={["Kelas", "Kurikulum", "Siswa", "Aktivitas selesai", "Progres"]} rows={visibleClasses} loading={loading} empty="Belum ada data kelas yang dapat ditampilkan." renderRow={(row) => <tr key={row.class_id} className="transition hover:bg-slate-50/70">
            <td className="px-5 py-4 font-semibold text-slate-800">{row.class_name}<div className="mt-0.5 text-xs font-normal text-slate-500">{row.level || "Level belum diatur"}</div></td>
            <td className="px-5 py-4">{row.course_title ? <span className="text-slate-600">{row.course_title}</span> : <Link to="/lms/classes" className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 hover:bg-amber-100">Belum terhubung <ArrowRight size={12} /></Link>}</td>
            <td className="px-5 py-4 tabular-nums text-slate-600">{number(row.student_count)}</td><td className="px-5 py-4 tabular-nums text-slate-600">{number(row.completed_activities)} / {number(row.total_activities)}</td>
            <td className="px-5 py-4"><ProgressCell value={row.average_progress} totalActivities={Number(row.total_activities)} /></td>
          </tr>} />
        </ReportSection>
      </>}
    </main>
  </Layout>;
}
