import { Fragment, useState, useMemo, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Layout from '../../components/Layout';
import {
  ChevronRight,
  ChevronDown,
  BookOpen,
  FileText,
  TrendingUp,
  Mic,
  GraduationCap,
  Sparkles,
  Check,
  Users,
  Eye,
  Plus,
  CheckCircle2
} from 'lucide-react';
import Swal from 'sweetalert2';
import animeGirlCheerImg from '../../assets/anime_girl_cheer.jpg';
import { getAvatarFromEmail } from '../../services/lmsStudentData';

function getLetterGrade(score) {
  if (score === null || score === undefined) return '-';
  const n = Number(score);
  if (n >= 90) return 'A';
  if (n >= 80) return 'B+';
  if (n >= 75) return 'B';
  if (n >= 65) return 'C';
  return 'D';
}

export default function LmsNilai() {
  const [selectedCourseId, setSelectedCourseId] = useState('1');
  const [selectedClassId, setSelectedClassId] = useState('ALL_ENROLLED');
  const [selectedSemester, setSelectedSemester] = useState('Semester Ganjil 2026');
  const [activeTab, setActiveTab] = useState('rekap');
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [items, setItems] = useState([]);
  const [studentGrades, setStudentGrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('ALL');
  const [expandedGradeStudents, setExpandedGradeStudents] = useState(() => new Set());

  const fetchRealGrades = useCallback(async (clsId = selectedClassId) => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await axios.get(`/api/lms_academic.php?action=gradebook&course_id=${encodeURIComponent(selectedCourseId)}&class_id=${encodeURIComponent(clsId)}`);
      if (res.data?.status === 'success') {
        setCourses(res.data.courses || []);
        setClasses(res.data.classes || []);
        setItems(res.data.items || []);
        setStudentGrades(res.data.student_grades || []);
      } else {
        setLoadError(res.data?.message || 'Data nilai belum dapat dimuat.');
      }
    } catch (err) {
      console.error('Gagal mengambil nilai dari Gradebook DB:', err);
      setLoadError(err.response?.data?.message || 'Gagal memuat data nilai. Coba muat ulang halaman.');
      setStudentGrades([]);
    } finally {
      setLoading(false);
    }
  }, [selectedClassId, selectedCourseId]);

  useEffect(() => {
    fetchRealGrades(selectedClassId);
  }, [selectedClassId, fetchRealGrades]);

  useEffect(() => {
    if (courses.length && !courses.some(course => String(course.id) === String(selectedCourseId))) {
      setSelectedCourseId(String(courses[0].id));
    }
  }, [courses, selectedCourseId]);

  const studentSummaries = useMemo(() => {
    return studentGrades.map((st, idx) => {
      const avg = st.final_grade !== null ? Number(st.final_grade) : null;
      return {
        id: st.student_id,
        key: `${st.student_id}:${st.class_id ?? 'none'}`,
        no: idx + 1,
        studentId: st.nis || `TGCJ-${st.student_id}`,
        name: st.student_name,
        classRoom: st.class_name || '-',
        classId: st.class_id === null || st.class_id === undefined ? null : Number(st.class_id),
        level: st.level || 'N5',
        batch: st.batch || '-',
        avatar: getAvatarFromEmail(st.email, st.student_name),
        scores: st.scores || {},
        kaiwaStars: st.kaiwa_stars,
        gradedCount: st.graded_count || 0,
        avgScore: avg,
        letterGrade: getLetterGrade(avg),
        attendance: st.scores?.kehadiran !== null && st.scores?.kehadiran !== undefined ? `${st.scores.kehadiran}%` : '-',
        status: st.status
      };
    });
  }, [studentGrades]);

  const activeStudent = useMemo(() => {
    if (studentSummaries.length === 0 || selectedStudentId === 'ALL') return null;
    return studentSummaries.find((s) => s.key === selectedStudentId) || studentSummaries[0];
  }, [studentSummaries, selectedStudentId]);

  const topCardMetrics = useMemo(() => {
    if (selectedStudentId !== 'ALL' && activeStudent) {
      const s = activeStudent.scores || {};
      const avg = activeStudent.avgScore !== null ? Math.round(activeStudent.avgScore) : 0;
      return {
        overall: avg,
        hasOverall: activeStudent.avgScore !== null,
        tugas: s.tugas ?? '-',
        quiz: s.quiz ?? '-',
        ukom: s.ukom ?? '-',
        kaiwa: s.kaiwa ?? '-'
      };
    }

    const avgField = (key) => {
      const vals = studentGrades
        .map((st) => st.scores?.[key])
        .filter((v) => v !== null && v !== undefined);
      if (vals.length === 0) return '-';
      return Math.round(vals.reduce((a, b) => a + Number(b), 0) / vals.length);
    };

    const withFinal = studentGrades.filter((s) => s.final_grade !== null);
    const overall =
      withFinal.length > 0
        ? Math.round(withFinal.reduce((a, s) => a + Number(s.final_grade), 0) / withFinal.length)
        : 0;

    return {
      overall,
      hasOverall: withFinal.length > 0,
      tugas: avgField('tugas'),
      quiz: avgField('quiz'),
      ukom: avgField('ukom'),
      kaiwa: avgField('kaiwa')
    };
  }, [selectedStudentId, activeStudent, studentGrades]);

  const weightOf = useCallback(
    (type, fallback) => {
      const found = items.find((i) => i.item_type === type);
      return found ? parseFloat(found.weight_percent) : fallback;
    },
    [items]
  );

  const gradeGroupsForStudent = useCallback((student) => {
    const s = student?.scores || {};
    const defs = [
      { id: 'tugas', title: 'Tugas Harian & Sakubun', weight: weightOf('tugas', 20), iconBg: 'bg-blue-500', icon: BookOpen },
      { id: 'quiz', title: 'Quiz Evaluasi', weight: weightOf('quiz', 20), iconBg: 'bg-purple-500', icon: FileText },
      { id: 'kaiwa', title: 'Percakapan Kaiwa AI', weight: weightOf('kaiwa', 25), iconBg: 'bg-emerald-500', icon: Mic },
      { id: 'kehadiran', title: 'Presensi Kelas', weight: weightOf('kehadiran', 10), iconBg: 'bg-amber-500', icon: CheckCircle2 },
      { id: 'ukom', title: 'Ujian Kompetensi (UKOM)', weight: weightOf('ukom', 25), iconBg: 'bg-rose-500', icon: GraduationCap }
    ];

    return defs.map((d, idx) => {
      const raw = s[d.id];
      const numeric = raw !== null && raw !== undefined ? Number(raw) : null;
      const contrib = numeric !== null ? Number(((numeric * d.weight) / 100).toFixed(1)) : '-';
      return {
        no: idx + 1,
        ...d,
        score: numeric !== null ? numeric : '-',
        finalScore: contrib,
        status: numeric !== null ? 'Tercatat di Gradebook' : 'Belum Ada Nilai'
      };
    });
  }, [weightOf]);

  const gradeGroups = useMemo(
    () => activeStudent ? gradeGroupsForStudent(activeStudent) : [],
    [activeStudent, gradeGroupsForStudent]
  );

  const detailStudents = useMemo(() => {
    if (selectedStudentId === 'ALL') return studentSummaries;
    return activeStudent ? [activeStudent] : [];
  }, [activeStudent, selectedStudentId, studentSummaries]);

  const toggleGradeStudent = (studentKey) => {
    setExpandedGradeStudents((current) => {
      const next = new Set(current);
      if (next.has(studentKey)) next.delete(studentKey);
      else next.add(studentKey);
      return next;
    });
  };

  const classComparison = useMemo(() => {
    const comparisonStudents = activeStudent?.classId
      ? studentGrades.filter((student) => Number(student.class_id) === activeStudent.classId)
      : [];
    const comps = [
      { key: 'tugas', title: 'Tugas Harian' },
      { key: 'quiz', title: 'Quiz Evaluasi' },
      { key: 'kaiwa', title: 'Praktik Kaiwa AI' },
      { key: 'kehadiran', title: 'Presensi Kelas' },
      { key: 'ukom', title: 'Ujian Kompetensi' }
    ];
    return comps.map((c) => {
      const vals = comparisonStudents
        .map((st) => st.scores?.[c.key])
        .filter((v) => v !== null && v !== undefined)
        .map(Number);
      const classAvg = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
      const highest = vals.length > 0 ? Math.max(...vals) : null;
      const studentVal =
        activeStudent?.scores?.[c.key] !== null && activeStudent?.scores?.[c.key] !== undefined
          ? Number(activeStudent.scores[c.key])
          : null;
      return { title: c.title, student: studentVal, classAvg, highest };
    });
  }, [studentGrades, activeStudent]);

  const handleShowDetail = (row) => {
    Swal.fire({
      title: row.title,
      html: `
        <div class="text-left text-xs space-y-2 mt-3 text-slate-600">
          <div class="p-3 bg-slate-50 rounded-2xl space-y-1.5 border border-slate-200">
            <div class="flex justify-between"><span>Bobot Penilaian:</span> <b>${row.weight}%</b></div>
            <div class="flex justify-between text-blue-600 font-bold"><span>Nilai Murni:</span> <b>${row.score} / 100</b></div>
            <div class="flex justify-between text-emerald-600 font-bold"><span>Kontribusi Nilai Akhir:</span> <b>+${row.finalScore} poin</b></div>
            <div class="flex justify-between"><span>Status:</span> <b>${row.status}</b></div>
          </div>
        </div>
      `,
      icon: 'info',
      confirmButtonText: 'Tutup',
      confirmButtonColor: '#2563eb'
    });
  };

  const dashOffset = 301.6 * (1 - Math.min(100, topCardMetrics.overall) / 100);

  return (
    <Layout>
      <div className="min-h-screen bg-[#f8fafc] pb-16 font-sans">
        {/* HEADER */}
        <div className="bg-white border-b border-slate-200/80 px-4 md:px-8 py-5">
          <div className="max-w-[1450px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-1.5">
                <span>Dashboard</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                <span className="text-blue-600 font-semibold">Nilai Siswa</span>
              </div>
              <p className="text-xs md:text-sm text-slate-500 mt-0.5">
                Seluruh nilai otomatis ditarik dari Tugas, Quiz, Kaiwa AI, Presensi, dan UKOM per kelas terdaftar.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {courses.length > 0 && (
                <div className="relative">
                  <select
                    value={selectedCourseId}
                    onChange={(e) => {
                      setSelectedCourseId(e.target.value);
                      setSelectedClassId('ALL_ENROLLED');
                      setSelectedStudentId('ALL');
                    }}
                    aria-label="Pilih kurikulum"
                    className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 outline-none cursor-pointer pr-7 appearance-none shadow-xs hover:border-blue-400 transition-all"
                  >
                    {courses.map(course => <option key={course.id} value={String(course.id)}>{course.title}</option>)}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}
              {studentSummaries.length > 0 && (
                <div className="relative">
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="bg-white border border-blue-200 text-blue-700 rounded-xl px-3.5 py-2 text-xs font-bold outline-none cursor-pointer pr-7 appearance-none shadow-xs hover:border-blue-400 transition-all"
                  >
                    <option value="ALL">Semua Siswa Kelas</option>
                    {studentSummaries.map((s) => (
                        <option key={s.key} value={s.key}>
                        {s.name} ({s.classRoom})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-blue-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              <div className="relative">
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setSelectedStudentId('ALL');
                  }}
                  className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 outline-none cursor-pointer pr-7 appearance-none shadow-xs hover:border-blue-400 transition-all"
                >
                  <option value="ALL_ENROLLED">Semua Kelas pada Kurikulum Terpilih</option>
                  {classes.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name} ({c.enrolled_count} siswa)
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative">
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 outline-none cursor-pointer pr-7 appearance-none shadow-xs hover:border-blue-400 transition-all"
                >
                  <option value="Semester Ganjil 2026">Semester Ganjil 2026</option>
                  <option value="Semester Genap 2026">Semester Genap 2026</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        {/* MAIN BODY */}
        <div className="max-w-[1450px] mx-auto px-4 md:px-8 mt-6 space-y-6">
          {/* TOP GAUGE & 4 SUMMARY CARDS */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 md:p-8 shadow-xs">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 xl:col-span-3 flex items-center justify-center lg:border-r lg:border-slate-100 lg:pr-6">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r="48"
                      className="text-slate-100"
                      strokeWidth="10"
                      stroke="currentColor"
                      fill="transparent"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="48"
                      stroke="url(#grade-gradient)"
                      strokeWidth="10"
                      strokeDasharray="301.6"
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                      fill="transparent"
                      className="transition-all duration-700 ease-out"
                    />
                    <defs>
                      <linearGradient id="grade-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#10b981" />
                        <stop offset="100%" stopColor="#06b6d4" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute text-center">
                    <span className="text-3xl font-black text-slate-900 tracking-tight block">
                      {topCardMetrics.hasOverall ? topCardMetrics.overall : '-'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400 block -mt-0.5">
                      dari 100
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 xl:col-span-9 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <TrendingUp className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900">
                        {selectedStudentId !== 'ALL' && activeStudent
                          ? `Nilai Terbobot: ${activeStudent.name}`
                          : 'Rata-rata Nilai Kelas Terdaftar'}
                      </h2>
                      <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                        {topCardMetrics.hasOverall
                          ? `Predikat: ${getLetterGrade(topCardMetrics.overall)}`
                          : 'Menunggu komponen dinilai'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-lg font-black text-slate-900 leading-none">{topCardMetrics.tugas}</div>
                      <div className="text-[11px] font-bold text-slate-500 mt-1">Tugas</div>
                    </div>
                  </div>

                  <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-lg font-black text-slate-900 leading-none">{topCardMetrics.quiz}</div>
                      <div className="text-[11px] font-bold text-slate-500 mt-1">Quiz</div>
                    </div>
                  </div>

                  <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-lg font-black text-slate-900 leading-none">{topCardMetrics.ukom}</div>
                      <div className="text-[11px] font-bold text-slate-500 mt-1">UKOM</div>
                    </div>
                  </div>

                  <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                      <Mic className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-lg font-black text-slate-900 leading-none">{topCardMetrics.kaiwa}</div>
                      <div className="text-[11px] font-bold text-slate-500 mt-1">Kaiwa AI</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* TABS */}
          <div className="flex items-center gap-6 border-b border-slate-200 px-2 overflow-x-auto">
            {[
              { id: 'rekap', label: 'Rekap Nilai Siswa', icon: Users },
              { id: 'rincian', label: `Lembar Nilai Rinci ${activeStudent ? `(${activeStudent.name})` : ''}` },
              { id: 'grafik', label: 'Grafik Perkembangan' },
              { id: 'perbandingan', label: 'Perbandingan Kelas' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`pb-3 text-xs md:text-sm font-bold border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${activeTab === t.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
              >
                {t.icon && <t.icon className="w-4 h-4" />}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: REKAP */}
          {activeTab === 'rekap' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Rekapitulasi Nilai Siswa Terdaftar Kelas</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sumber data langsung dari Gradebook MySQL. Siswa harus terdaftar di kelas (mis. N5 Pagi) terlebih dahulu.
                  </p>
                </div>
                <Link
                  to="/lms/gradebook"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Kelola di Gradebook</span>
                </Link>
              </div>

              {loading ? (
                <div className="p-10 text-center text-xs text-slate-400">Memuat rekap nilai dari database...</div>
              ) : loadError ? (
                <div role="alert" className="p-10 text-center text-sm text-rose-700">{loadError}</div>
              ) : studentSummaries.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center justify-center">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                    <Users className="w-7 h-7" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">Belum Ada Siswa Terdaftar di Kelas Ini</h4>
                  <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4 leading-relaxed">
                    Daftarkan siswa Program Intensif / Dana Talang ke kelas masing-masing di Manajemen Kelas atau Enrollment.
                  </p>
                  <Link
                    to="/lms/classes"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Kelola Kelas & Siswa</span>
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4 w-12 text-center">No</th>
                        <th className="py-3 px-4">Siswa</th>
                        <th className="py-3 px-4">Kelas</th>
                        <th className="py-3 px-4 text-center">Tugas</th>
                        <th className="py-3 px-4 text-center">Komponen</th>
                        <th className="py-3 px-4 text-center">Nilai Akhir</th>
                        <th className="py-3 px-4 text-center">Predikat</th>
                        <th className="py-3 px-4 text-center">Kehadiran</th>
                        <th className="py-3 px-4 text-right pr-6">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {studentSummaries.map((s) => (
                        <tr key={s.key} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 text-center font-bold text-slate-400">{s.no}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={s.avatar}
                                alt={s.name}
                                className="w-8 h-8 rounded-full object-cover border border-slate-200"
                              />
                              <div>
                                <div className="font-extrabold text-slate-900">{s.name}</div>
                                <div className="text-[10px] text-slate-400">{s.studentId}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-700">{s.classRoom}</td>
                          <td className="py-3 px-4 text-center font-bold text-blue-600">{s.scores?.tugas ?? '-'}</td>
                          <td className="py-3 px-4 text-center font-bold text-slate-600">{s.gradedCount}/5</td>
                          <td className="py-3 px-4 text-center font-extrabold text-slate-900">
                            {s.avgScore !== null ? `${s.avgScore} / 100` : '-'}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black ${s.letterGrade === 'A'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : s.letterGrade === 'B+' || s.letterGrade === 'B'
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                            >
                              {s.letterGrade}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center text-slate-600 font-bold">{s.attendance}</td>
                          <td className="py-3 px-4 text-right pr-6">
                            <button
                              onClick={() => {
                                setSelectedStudentId(s.key);
                                setActiveTab('rincian');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs border border-blue-200/80 transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat Lembar Nilai</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RINCIAN NILAI */}
          {activeTab === 'rincian' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
              {!detailStudents.length ? (
                <div className="p-10 text-center">
                  <h3 className="font-bold text-slate-800">Pilih siswa untuk melihat lembar nilai rinci</h3>
                  <p className="mt-1 text-sm text-slate-500">Gunakan pilihan siswa di bagian atas, atau pilih “Lihat Lembar Nilai” dari tabel rekap.</p>
                </div>
              ) : (
              <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="text-xs font-semibold text-slate-500">{detailStudents.length} siswa · buka nama siswa untuk melihat rinciannya</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedGradeStudents(new Set(detailStudents.map((student) => student.key)))}
                    className="min-h-9 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 hover:bg-blue-100"
                  >Buka semua</button>
                  <button
                    type="button"
                    onClick={() => setExpandedGradeStudents(new Set())}
                    className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >Tutup semua</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">Komponen Penilaian</th>
                      <th className="py-3 px-4 text-center">Nilai Murni</th>
                      <th className="py-3 px-4 text-center">Bobot</th>
                      <th className="py-3 px-4 text-center">Kontribusi</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {detailStudents.map((student) => <Fragment key={student.key}>
                      <tr className="bg-slate-50/80">
                        <td colSpan={6} className="px-4 py-2.5">
                          <button
                            type="button"
                            aria-expanded={expandedGradeStudents.has(student.key)}
                            onClick={() => toggleGradeStudent(student.key)}
                            className="flex min-h-9 w-full items-center justify-between gap-3 text-left"
                          >
                            <span>
                              <span className="font-extrabold text-slate-900">{student.name}</span>
                              <span className="ml-2 font-semibold text-slate-500">{student.classRoom} · {student.studentId}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-[11px] font-bold text-blue-700">
                              {expandedGradeStudents.has(student.key) ? 'Tutup' : 'Buka'}
                              <ChevronDown className={`h-4 w-4 transition-transform ${expandedGradeStudents.has(student.key) ? 'rotate-180' : ''}`} />
                            </span>
                          </button>
                        </td>
                      </tr>
                      {expandedGradeStudents.has(student.key) && gradeGroupsForStudent(student).map((row) => (
                        <tr
                          key={`${student.key}-${row.id}`}
                          onClick={() => handleShowDetail(row)}
                          className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-4 text-center font-bold text-slate-400">{row.no}</td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-7 h-7 rounded-lg ${row.iconBg} text-white flex items-center justify-center shadow-xs`}>
                                <row.icon className="w-3.5 h-3.5" />
                              </div>
                              <span className="font-extrabold text-slate-900">{row.title}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center font-black text-slate-900">{row.score}</td>
                          <td className="py-3.5 px-4 text-center text-slate-500">{row.weight}%</td>
                          <td className="py-3.5 px-4 text-center font-bold text-blue-700">{row.finalScore}</td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${row.score !== '-'
                                  ? 'bg-emerald-50 text-emerald-600 border-emerald-200/60'
                                  : 'bg-slate-50 text-slate-400 border-slate-200'
                                }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </Fragment>)}
                  </tbody>
                </table>
              </div>
              </>
              )}
            </div>
          )}

          {/* TAB 3: GRAFIK */}
          {activeTab === 'grafik' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 md:p-8 shadow-xs space-y-6">
              {!activeStudent ? (
                <div className="py-8 text-center">
                  <h3 className="font-bold text-slate-800">Pilih siswa untuk melihat grafik nilai</h3>
                  <p className="mt-1 text-sm text-slate-500">Grafik menampilkan nilai per komponen untuk satu siswa.</p>
                </div>
              ) : <>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Grafik Capaian Nilai {activeStudent ? `— ${activeStudent.name}` : ''}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Nilai murni per komponen penilaian di MySQL Gradebook.</p>
                </div>
                <Check className="w-5 h-5 text-emerald-600" />
              </div>

              <div className="h-64 flex items-end justify-between gap-4 pt-8 border-b border-slate-100">
                {gradeGroups.map((g) => {
                  const val = typeof g.score === 'number' ? g.score : 0;
                  return (
                    <div key={g.id} className="flex-1 flex flex-col items-center gap-2 group">
                      <span className="text-[11px] font-bold text-slate-700">{val > 0 ? val : '-'}</span>
                      <div
                        className={`w-full max-w-[54px] ${g.iconBg} rounded-t-xl transition-all shadow-xs`}
                        style={{ height: `${Math.max(6, (val / 100) * 170)}px`, opacity: val > 0 ? 1 : 0.2 }}
                      />
                      <span className="text-[10px] font-bold text-slate-500 text-center truncate w-full mt-1">
                        {g.title}
                      </span>
                    </div>
                  );
                })}
              </div>
              </>}
            </div>
          )}

          {/* TAB 4: PERBANDINGAN */}
          {activeTab === 'perbandingan' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 md:p-8 shadow-xs space-y-6">
              {!activeStudent ? (
                <div className="py-8 text-center">
                  <h3 className="font-bold text-slate-800">Pilih siswa untuk melihat perbandingan kelas</h3>
                  <p className="mt-1 text-sm text-slate-500">Perbandingan menggunakan nilai siswa tersebut dan rata-rata teman sekelasnya.</p>
                </div>
              ) : <>
              <div>
                <h3 className="text-base font-bold text-slate-900">Perbandingan dengan Rata-rata Kelas</h3>
                <p className="text-xs text-slate-500 mt-0.5">Membandingkan capaian siswa terhadap rata-rata & nilai tertinggi kelas aktif.</p>
              </div>

              <div className="space-y-4">
                {classComparison.map((row, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800">{row.title}</span>
                      <span className="text-blue-600">
                        Siswa: <b>{row.student ?? '-'}</b> / Rata-rata: {row.classAvg ?? '-'} / Tertinggi: {row.highest ?? '-'}
                      </span>
                    </div>
                    <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden flex">
                      <div className="bg-blue-600 h-full rounded-full transition-all" style={{ width: `${row.student ?? 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              </>}
            </div>
          )}

          {/* BOTTOM MOTIVATION CARD */}
          <div className="relative bg-gradient-to-r from-pink-50 via-rose-50/60 to-pink-50/30 border border-pink-100/90 rounded-3xl p-6 md:p-8 shadow-xs overflow-hidden flex flex-col sm:flex-row items-center gap-6">
            <div className="w-36 h-36 sm:w-40 sm:h-40 flex-shrink-0 rounded-2xl overflow-hidden border border-pink-200 shadow-sm bg-white">
              <img
                src={animeGirlCheerImg}
                alt="Anime Schoolgirl Cheering"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 text-center sm:text-left">
              <h3 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight flex items-center justify-center sm:justify-start gap-2">
                <span>Terus Semangat!</span>
                <Sparkles className="w-5 h-5 text-pink-500 fill-pink-400" />
              </h3>
              <div className="text-sm md:text-base font-extrabold text-pink-600 mt-1 font-sans">継続は力なり</div>
              <p className="text-xs md:text-sm text-slate-600 mt-1.5 leading-relaxed">
                Setiap usaha hari ini adalah langkah menuju masa depan yang lebih baik.
              </p>
              <div className="mt-3 flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-pink-700 bg-pink-100/60 px-3 py-1 rounded-xl w-fit">
                <span>Gambatte kudasai! Raih impianmu ke Jepang!</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
