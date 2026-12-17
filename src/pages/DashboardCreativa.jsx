import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Layers,
  Presentation,
  School,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Layout from '../components/Layout';
import { useSEO } from '../hooks/useSEO';
import bannerStudents from '../assets/dashboard-students.webp';
import './DashboardCreativa.css';

const summaryCards = [
  { key: 'learning_students', label: 'Total Siswa yang Belajar', description: 'Di kelas aktif', icon: GraduationCap, color: 'bg-blue-50 text-blue-700' },
  { key: 'total_sensei', label: 'Total Sensei', icon: Presentation, color: 'bg-violet-50 text-violet-700' },
  { key: 'total_programs', label: 'Total Program', icon: Layers, color: 'bg-indigo-50 text-indigo-700' },
  { key: 'total_batches', label: 'Total Batch', icon: CalendarDays, color: 'bg-amber-50 text-amber-800' },
  { key: 'total_classes', label: 'Total Kelas', icon: School, color: 'bg-sky-50 text-sky-800' },
  { key: 'active_students', label: 'Jumlah Siswa Aktif', description: 'Status kepesertaan aktif', icon: Users, color: 'bg-emerald-50 text-emerald-800' },
];

const learningResources = [
  { title: 'Struktur Kurikulum', description: 'Course, modul, lesson, dan aktivitas pembelajaran.', path: '/lms/courses' },
  { title: 'Minato & Marugoto', description: 'Latihan menyimak, membaca, menulis, dan berbicara.', path: '/lms/listening' },
  { title: 'Latihan Kaiwa', description: 'Simulasi percakapan dan evaluasi berbantuan AI.', path: '/lms/kaiwa' },
];

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' });
const numberFormat = new Intl.NumberFormat('id-ID');

export default function DashboardCreativa() {
  useSEO({
    title: 'Dashboard LMS & Akademik',
    description: 'Ringkasan kegiatan belajar bahasa Jepang LPK Creativa.',
  });

  const [timeNow, setTimeNow] = useState(() => new Date());
  const [students, setStudents] = useState(null);
  const [studentError, setStudentError] = useState(false);
  const [studentAttempt, setStudentAttempt] = useState(0);
  const [lmsStats, setLmsStats] = useState(null);
  const [summaryError, setSummaryError] = useState(false);
  const [summaryAttempt, setSummaryAttempt] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setTimeNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const request = new AbortController();

    axios.get('/api/dashboard_stats.php', { signal: request.signal })
      .then(({ data }) => {
        if (request.signal.aborted) return;
        if (data?.status !== 'success' || !Array.isArray(data.students)) {
          setStudentError(true);
          return;
        }
        setStudents(data.students.slice(0, 5));
      })
      .catch(() => {
        if (!request.signal.aborted) setStudentError(true);
      });

    return () => request.abort();
  }, [studentAttempt]);

  useEffect(() => {
    const request = new AbortController();

    axios.get('/api/lms_academic.php?action=dashboard_summary', { signal: request.signal })
      .then(({ data }) => {
        if (request.signal.aborted) return;
        if (data?.status !== 'success' || !summaryCards.every(({ key }) => Number.isInteger(data.stats?.[key]) && data.stats[key] >= 0)) {
          setSummaryError(true);
          return;
        }
        setLmsStats(data.stats);
      })
      .catch(() => {
        if (!request.signal.aborted) setSummaryError(true);
      });

    return () => request.abort();
  }, [summaryAttempt]);

  const hour = timeNow.getHours();
  const greeting = hour < 12 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
  const chartData = lmsStats ? [
    { name: 'Belajar', label: 'Siswa yang belajar', total: lmsStats.learning_students },
    { name: 'Sensei', label: 'Total sensei', total: lmsStats.total_sensei },
    { name: 'Program', label: 'Total program', total: lmsStats.total_programs },
    { name: 'Batch', label: 'Total batch', total: lmsStats.total_batches },
    { name: 'Kelas', label: 'Total kelas', total: lmsStats.total_classes },
    { name: 'Aktif', label: 'Siswa aktif', total: lmsStats.active_students },
  ] : [];

  return (
    <Layout appearance="lms-dashboard">
      <div className="min-h-full bg-[#f3f6fc]">
        <div className="lms-dashboard mx-auto max-w-[1480px] space-y-6 px-3 py-4 sm:space-y-8 sm:px-6 sm:py-6 xl:px-8">
          <header className="lms-dashboard-hero">
            <img src={bannerStudents} alt="" width={1280} height={714} className="lms-dashboard-hero-image" />
            <div className="relative z-10 max-w-lg">
              <div className="mb-3 flex items-center gap-2 text-xs font-medium text-blue-100 sm:text-sm">
                <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" />
                <time>{dateFormat.format(timeNow)}</time>
              </div>
              <h1 className="text-[clamp(1.55rem,4.5vw,2.5rem)] font-extrabold leading-tight tracking-tight text-white">
                {greeting}, <span className="text-blue-200">Admin LMS</span>
              </h1>
            </div>
          </header>

          <section aria-labelledby="lms-summary-heading">
            <h2 id="lms-summary-heading" className="mb-3 text-lg font-extrabold tracking-tight text-slate-900 sm:mb-4 sm:text-xl">Ringkasan Akademik</h2>
            {summaryError && (
              <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-x-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm text-rose-800">
                <p>Ringkasan LMS gagal dimuat.</p>
                <button
                  type="button"
                  className="min-h-11 px-2 font-bold underline underline-offset-2"
                  onClick={() => {
                    setSummaryError(false);
                    setSummaryAttempt(attempt => attempt + 1);
                  }}
                >
                  Coba lagi
                </button>
              </div>
            )}
            <dl aria-label="Ringkasan LMS" aria-busy={!lmsStats && !summaryError} className="lms-dashboard-kpis">
              {summaryCards.map(({ key, label, description, icon: Icon, color }) => (
                <div key={key} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
                  <dt className="flex min-h-9 items-center gap-2 text-xs font-semibold leading-4 text-slate-700 sm:text-sm sm:leading-5">
                    <span aria-hidden="true" className={'grid h-8 w-8 shrink-0 place-items-center rounded-lg ' + color}>
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0">{label}</span>
                  </dt>
                  <dd className="mt-2.5 text-[1.65rem] font-extrabold leading-none tabular-nums text-slate-950 sm:text-3xl">
                    {lmsStats ? numberFormat.format(lmsStats[key]) : (summaryError ? '—' : '…')}
                  </dd>
                  {description && <dd className="mt-1.5 text-xs leading-4 text-slate-600">{description}</dd>}
                </div>
              ))}
            </dl>
          </section>

          <div className="lms-dashboard-workspace">
            <section aria-labelledby="lms-chart-heading" className="lms-dashboard-panel">
              <div className="mb-2">
                <h2 id="lms-chart-heading" className="text-lg font-extrabold tracking-tight text-slate-900">Statistik Akademik</h2>
                <p className="mt-0.5 text-xs text-slate-600">Perbandingan enam ringkasan LMS</p>
              </div>
              {lmsStats ? (
                <div role="img" aria-label={'Grafik statistik LMS: ' + chartData.map(({ label, total }) => label + ' ' + numberFormat.format(total)).join(', ')} className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 8 }}>
                      <CartesianGrid vertical={false} stroke="#e8edf5" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 11 }} />
                      <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                      <Tooltip formatter={(value) => [numberFormat.format(value), 'Jumlah']} cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgb(15 23 42 / 8%)' }} />
                      <Bar dataKey="total" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p role="status" className="grid h-56 place-items-center text-sm text-slate-600">
                  {summaryError ? 'Statistik akademik belum tersedia.' : 'Memuat statistik akademik…'}
                </p>
              )}
            </section>

            <section aria-labelledby="lms-students-heading" className="lms-dashboard-panel">
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <h2 id="lms-students-heading" className="text-lg font-extrabold tracking-tight text-slate-900">Peserta Terbaru</h2>
                <Link className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-bold text-blue-700 hover:text-blue-900" to="/lms/siswa">
                  Data Siswa <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>

              {studentError ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-x-2 rounded-xl bg-rose-50 px-3 py-1.5 text-sm text-rose-800">
                  <p>Daftar peserta gagal dimuat.</p>
                  <button
                    type="button"
                    className="min-h-11 px-2 font-bold underline underline-offset-2"
                    onClick={() => {
                      setStudentError(false);
                      setStudentAttempt(attempt => attempt + 1);
                    }}
                  >
                    Coba lagi
                  </button>
                </div>
              ) : students?.length ? (
                <ul className="divide-y divide-slate-100">
                  {students.map((student) => {
                    const initials = student.name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?';
                    const metadata = [student.id != null ? '#' + student.id : null, student.batch].filter(Boolean).join(' · ');
                    return (
                      <li key={student.id} className="flex min-w-0 items-center gap-3 py-2.5">
                        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-xs font-bold text-blue-800">{initials}</span>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold leading-5 text-slate-900">{student.name || 'Nama belum diisi'}</p>
                          {metadata && <p className="break-words text-xs leading-4 text-slate-600">{metadata}</p>}
                        </div>
                        {student.level && <span className="max-w-[34%] break-words rounded-md bg-slate-100 px-2 py-1 text-center text-xs font-semibold text-slate-700">{student.level}</span>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p role="status" className="py-5 text-sm text-slate-600">
                  {students ? 'Belum ada peserta tersimpan.' : 'Memuat peserta terbaru…'}
                </p>
              )}
            </section>
          </div>

          <details className="lms-dashboard-panel lms-dashboard-resources group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-900">
              Panduan Kurikulum
              <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-600 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="grid gap-x-5 sm:grid-cols-2">
              {learningResources.map(({ title, description, path }) => (
                <li key={path} className="border-t border-slate-100">
                  <Link to={path} className="flex min-h-11 items-center justify-between gap-3 py-3 text-sm hover:text-blue-800">
                    <span>
                      <span className="block font-bold">{title}</span>
                      <span className="mt-0.5 block text-xs leading-4 text-slate-600">{description}</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </Layout>
  );
}
