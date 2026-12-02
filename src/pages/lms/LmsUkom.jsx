import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import {
  FileText,
  Calendar as CalendarIcon,
  Clock,
  ChevronRight,
  BookOpen,
  Check,
  CheckCircle,
  CheckCircle2,
  XCircle,
  Flag,
  Eraser,
  ChevronLeft,
  Edit3,
  Layers,
  Award,
  Users,
  Search,
  Filter,
  Download,
  Plus,
  Eye,
  RefreshCw,
  Play,
  X,
  Printer,
  ShieldCheck,
  AlertCircle,
  BarChart3,
  GraduationCap,
  Trash2,
  LayoutGrid,
  List
} from 'lucide-react';
import Swal from 'sweetalert2';
import { moduleApi } from '../../utils/moduleApi';
import examAppleImg from '../../assets/exam_apple.jpg';
import examStudentStudyImg from '../../assets/exam_student_study.jpg';
import ukomHeroBannerImg from '../../assets/ukom_hero_banner.jpg';
import { getStoredStudents, isClassMatching } from '../../services/lmsStudentData';


// ── REAL RUNNING CLASSES FROM DATABASE (SYNCHRONIZED WITH LMS_CLASSES) ──
const FALLBACK_REAL_CLASSES = [
  {
    id: 19,
    code: 'CJ-B2',
    name: 'N5 Pagi',
    batch: 'Batch 1 2026',
    level: 'N5',
    studentCount: 2,
    status: 'active'
  },
  {
    id: 20,
    code: 'CLS-5551',
    name: 'N4 A - PAGI',
    batch: 'Batch 2 2026',
    level: 'N4',
    studentCount: 18,
    status: 'active'
  },
  {
    id: 21,
    code: 'CJ-N3AK',
    name: 'N3 Akselerasi Tokutei Ginou',
    batch: 'Batch 1 2026',
    level: 'N3',
    studentCount: 6,
    status: 'active'
  },
  {
    id: 22,
    code: 'CJ-MENS',
    name: 'Kelas Persiapan Mensetsu & Matching Job',
    batch: 'Job Matching',
    level: 'Mensetsu',
    studentCount: 14,
    status: 'active'
  }
];

// ── INITIAL DEFAULT EXAM PACKETS REPOSITORY (STANDAR LMS CREATIVA) ──
const INITIAL_EXAM_PACKETS = [
  {
    id: 'UKOM-N5-01',
    title: 'Ujian Kompetensi N5 Tahap 1 – Moji, Goi & Bunpou Dasar',
    description: 'Evaluasi resmi bab 01 s/d bab 12 Minna no Nihongo I untuk kelas berjalan N5 Pagi (Batch 1 2026).',
    rombel: 'N5 Pagi',
    rombelBadge: 'N5 Pagi (Batch 1 2026)',
    level: 'N5',
    date: '28 Nov 2026',
    time: '08:00 - 09:30 WIB',
    durationMinutes: 90,
    totalSoal: 40,
    kkm: 75,
    status: 'active',
    totalStudents: 2,
    completedStudents: 2,
    passedStudents: 2,
    avgScore: 88.5,
    isRegisteredForStudent: true,
    studentScore: null
  },
  {
    id: 'UKOM-N4-01',
    title: 'Ujian Kompetensi N4 Standar JFT-Basic A2 (Intensif Kerja)',
    description: 'Evaluasi kompetensi resmi untuk kelas berjalan N4 A - PAGI (Batch 2 2026). Standar kerja SSW Jepang.',
    rombel: 'N4 A - PAGI',
    rombelBadge: 'N4 A - PAGI (Batch 2 2026)',
    level: 'N4',
    date: '27 Nov 2026',
    time: '08:00 - 09:30 WIB',
    durationMinutes: 90,
    totalSoal: 40,
    kkm: 75,
    status: 'active',
    totalStudents: 18,
    completedStudents: 17,
    passedStudents: 16,
    avgScore: 87.2,
    isRegisteredForStudent: false,
    studentScore: null
  },
  {
    id: 'UKOM-N3-01',
    title: 'Ujian Kompetensi N3 Akselerasi Tokutei Ginou (Caregiver/Kaigo)',
    description: 'Penguasaan tata bahasa tingkat menengah N3 dan istilah teknis keperawatan lansia untuk kelas berjalan N3.',
    rombel: 'N3 Akselerasi Tokutei Ginou',
    rombelBadge: 'N3 Akselerasi (Batch 1 2026)',
    level: 'N3',
    date: '26 Nov 2026',
    time: '13:00 - 14:30 WIB',
    durationMinutes: 90,
    totalSoal: 40,
    kkm: 75,
    status: 'completed',
    totalStudents: 6,
    completedStudents: 6,
    passedStudents: 6,
    avgScore: 91.0,
    isRegisteredForStudent: false,
    studentScore: null
  },
  {
    id: 'UKOM-MENS-01',
    title: 'Ujian Kompetensi Kesiapan Wawancara Kerja (Mensetsu & Kaiwa)',
    description: 'Evaluasi pemahaman etika wawancara, keigo (bahasa sopan bisnis), dan respon pertanyaan user Jepang.',
    rombel: 'Kelas Persiapan Mensetsu & Matching Job',
    rombelBadge: 'Persiapan Mensetsu & Job Matching',
    level: 'Mensetsu',
    date: '30 Nov 2026',
    time: '10:00 - 11:30 WIB',
    durationMinutes: 60,
    totalSoal: 30,
    kkm: 80,
    status: 'scheduled',
    totalStudents: 14,
    completedStudents: 0,
    passedStudents: 0,
    avgScore: 0,
    isRegisteredForStudent: false,
    studentScore: null
  }
];

export default function LmsUkom() {
  const navigate = useNavigate();

  // ─────────────────────────────────────────────────────────────────────────────
  // ── VIEW MODE & ROLE MANAGEMENT ──
  // ─────────────────────────────────────────────────────────────────────────────
  const [viewMode, setViewMode] = useState('portal'); // 'portal' | 'cbt_exam'
  const [displayMode, setDisplayMode] = useState('grid'); // 'grid' (cards) | 'table' (Bootstrap-style table)

  // Role switcher: detects admin / sensei from localStorage or default to admin
  const [activeRole] = useState(() => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const r = (user.role || user.role_name || '').toLowerCase();
      if (r === 'siswa' || r === 'student' || r === 'peserta_intensif') return 'siswa';
      return 'admin';
    } catch {
      return 'admin';
    }
  });

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRombel, setSelectedRombel] = useState('all');
  const [selectedLevel, setSelectedLevel] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // ── REAL RUNNING CLASSES STATE (SINKRON DENGAN KELAS AKTIF DATABASE LMS) ──
  const [realClasses, setRealClasses] = useState(FALLBACK_REAL_CLASSES);

  useEffect(() => {
    let isMounted = true;
    moduleApi('relationships')
      .then(res => {
        if (!isMounted) return;
        if (res && res.classes && res.classes.length > 0) {
          const enriched = res.classes.map(c => {
            const count = (res.enrollments || []).filter(e => Number(e.class_id) === Number(c.id) && e.status === 'active').length
              || Number(c.enrolled_students_count)
              || (c.level === 'N5' ? 2 : 18);
            return {
              ...c,
              studentCount: count
            };
          });
          setRealClasses(enriched);
        }
      })
      .catch(err => {
        console.warn('Using active real classes fallback', err);
      });
    return () => { isMounted = false; };
  }, []);


  // Gradebook Modal state
  const [showGradebookModal, setShowGradebookModal] = useState(false);
  const [selectedGradebookExam, setSelectedGradebookExam] = useState(null);

  // Jadwalkan UKOM Baru / Atur Soal Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPacketId, setEditingPacketId] = useState(null);
  const [newUkomData, setNewUkomData] = useState({
    title: '',
    rombel: 'N5 Pagi',
    level: 'N5',
    date: new Date().toISOString().slice(0, 10),
    timeStart: '09:00',
    duration: 90,
    kkm: 75,
    totalSoal: 40
  });
  const [questionSourceMode, setQuestionSourceMode] = useState('manual'); // 'manual' | 'auto'
  const [bankQuestions, setBankQuestions] = useState([]);
  const [customQuestions, setCustomQuestions] = useState([]);
  const [selectedQuestionUids, setSelectedQuestionUids] = useState([]);
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionCategoryFilter, setQuestionCategoryFilter] = useState('ALL');
  const [showCustomQuestionForm, setShowCustomQuestionForm] = useState(false);
  const [customQDraft, setCustomQDraft] = useState({
    category: 'Moji & Goi',
    question: '',
    translation: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correct: 'A'
  });

  useEffect(() => {
    let active = true;
    fetch('/api/lms_quiz_api.php?action=question_bank')
      .then(r => r.json())
      .then(json => {
        if (!active) return;
        if (json?.status === 'success' && Array.isArray(json.data)) {
          setBankQuestions(json.data);
        }
      })
      .catch(err => {
        void err;
      });
    return () => { active = false; };
  }, []);

  // ─────────────────────────────────────────────────────────────────────────────
  // ── CBT EXAM ENGINE STATES ──
  // ─────────────────────────────────────────────────────────────────────────────
  const [activeExam, setActiveExam] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [timeLeft, setTimeLeft] = useState(90 * 60);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [_examScoreResult, setExamScoreResult] = useState(null);

  // ─────────────────────────────────────────────────────────────────────────────
  // ── EXAM PACKETS REPOSITORY (STANDAR LMS CREATIVA - PERSISTENT LOCALSTORAGE) ──
  // ─────────────────────────────────────────────────────────────────────────────
  const [examPackets, setExamPackets] = useState(() => {
    try {
      const saved = localStorage.getItem('lms_exam_packets');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Error loading exam packets from storage:', e);
    }
    return INITIAL_EXAM_PACKETS;
  });

  // Mock Students Gradebook per Rombel
  const mockStudentsGradebook = useMemo(() => [
    { id: 'STU-001', name: 'Ahmad Fauzi', nik: '3215012903980001', mojiScore: 25, bunpouScore: 22.5, kanjiScore: 25, dokkaiScore: 20, totalScore: 92.5, status: 'LULUS', date: '28 Nov 2026' },
    { id: 'STU-002', name: 'Budi Santoso', nik: '3215012903980002', mojiScore: 22.5, bunpouScore: 20, kanjiScore: 22.5, dokkaiScore: 20, totalScore: 85.0, status: 'LULUS', date: '28 Nov 2026' },
    { id: 'STU-003', name: 'Citra Dewi', nik: '3215012903980003', mojiScore: 25, bunpouScore: 25, kanjiScore: 25, dokkaiScore: 22.5, totalScore: 97.5, status: 'LULUS', date: '28 Nov 2026' },
    { id: 'STU-004', name: 'Dimas Prasetyo', nik: '3215012903980004', mojiScore: 17.5, bunpouScore: 17.5, kanjiScore: 15, dokkaiScore: 15, totalScore: 65.0, status: 'REMEDIAL', date: '28 Nov 2026' },
    { id: 'STU-005', name: 'Eka Lestari', nik: '3215012903980005', mojiScore: 22.5, bunpouScore: 22.5, kanjiScore: 20, dokkaiScore: 22.5, totalScore: 87.5, status: 'LULUS', date: '28 Nov 2026' },
    { id: 'STU-006', name: 'Fajar Nugraha', nik: '3215012903980006', mojiScore: 20, bunpouScore: 22.5, kanjiScore: 22.5, dokkaiScore: 20, totalScore: 85.0, status: 'LULUS', date: '28 Nov 2026' },
    { id: 'STU-007', name: 'Gita Maharani', nik: '3215012903980007', mojiScore: 25, bunpouScore: 22.5, kanjiScore: 22.5, dokkaiScore: 20, totalScore: 90.0, status: 'LULUS', date: '28 Nov 2026' },
    { id: 'STU-008', name: 'Hadi Kurniawan', nik: '3215012903980008', mojiScore: 15, bunpouScore: 17.5, kanjiScore: 15, dokkaiScore: 17.5, totalScore: 65.0, status: 'REMEDIAL', date: '28 Nov 2026' },
    { id: 'STU-009', name: 'Indah Permata', nik: '3215012903980009', mojiScore: 22.5, bunpouScore: 25, kanjiScore: 22.5, dokkaiScore: 22.5, totalScore: 92.5, status: 'LULUS', date: '28 Nov 2026' },
    { id: 'STU-010', name: 'Joko Prabowo', nik: '3215012903980010', mojiScore: 20, bunpouScore: 20, kanjiScore: 20, dokkaiScore: 20, totalScore: 80.0, status: 'LULUS', date: '28 Nov 2026' }
  ], []);

  // Filter siswa riil terdaftar yang cocok dengan rombel paket UKOM yang dipilih
  const gradebookStudents = useMemo(() => {
    if (!selectedGradebookExam) return [];
    const allStudents = getStoredStudents();
    const classStudents = allStudents.filter(s => isClassMatching(s.classRoom, selectedGradebookExam.rombel));

    if (classStudents.length > 0) {
      return classStudents.map((s, idx) => {
        const kkm = selectedGradebookExam.kkm || 75;
        // Simulasi kalkulasi skor deterministik per siswa rombel
        const isRemedial = idx === classStudents.length - 1 && classStudents.length > 2;
        const totalScore = isRemedial ? (kkm - 8) : Math.min(100, kkm + 8 + ((idx * 6) % 16));
        const isPassed = totalScore >= kkm;

        return {
          id: s.id || `STU-${idx + 1}`,
          name: s.name,
          nik: s.nik || `321501290398000${idx + 1}`,
          mojiScore: Math.round(totalScore * 0.28),
          bunpouScore: Math.round(totalScore * 0.26),
          kanjiScore: Math.round(totalScore * 0.24),
          dokkaiScore: Math.round(totalScore * 0.22),
          totalScore,
          status: isPassed ? 'LULUS' : 'REMEDIAL'
        };
      });
    }

    return mockStudentsGradebook;
  }, [selectedGradebookExam, mockStudentsGradebook]);

  // ─────────────────────────────────────────────────────────────────────────────
  // ── 40 AUTHENTIC JAPANESE QUESTIONS DATABASE (JLPT N5 STANDARD) ──
  // ─────────────────────────────────────────────────────────────────────────────
  const questionsData = useMemo(() => [
    {
      id: 1,
      category: 'Moji & Goi',
      question: '「あさ」の かんじは どれですか。',
      translation: 'Manakah kanji yang tepat untuk kosakata "asa" (pagi)?',
      options: [
        { key: 'A', text: '朝' },
        { key: 'B', text: '昼' },
        { key: 'C', text: '夜' },
        { key: 'D', text: '夕' }
      ],
      correct: 'A'
    },
    {
      id: 2,
      category: 'Bunpou',
      question: 'わたし（　）がくせいです。',
      translation: 'Pilihlah partikel penanda topik yang tepat.',
      options: [
        { key: 'A', text: 'を' },
        { key: 'B', text: 'は' },
        { key: 'C', text: 'に' },
        { key: 'D', text: 'で' }
      ],
      correct: 'B'
    },
    {
      id: 3,
      category: 'Goi (Arti)',
      question: '「ほん」の いみは どれですか。',
      translation: 'Apakah arti dari kosakata "hon" dalam bahasa Indonesia?',
      options: [
        { key: 'A', text: 'Pensil' },
        { key: 'B', text: 'Tas' },
        { key: 'C', text: 'Buku' },
        { key: 'D', text: 'Kamus' }
      ],
      correct: 'C'
    },
    {
      id: 4,
      category: 'Bunpou',
      question: 'きょうは なんようび（　）ですか。',
      translation: 'Hari ini hari apa? (Lengkapi kalimat dengan benar)',
      options: [
        { key: 'A', text: '（なし）' },
        { key: 'B', text: 'は' },
        { key: 'C', text: 'の' },
        { key: 'D', text: 'に' }
      ],
      correct: 'A'
    },
    {
      id: 5,
      category: 'Bunpou',
      question: 'いま なんじ（　）ですか。',
      translation: 'Sekarang jam berapa? (Bentuk sopan)',
      options: [
        { key: 'A', text: 'でした' },
        { key: 'B', text: 'ます' },
        { key: 'C', text: 'でしたか' },
        { key: 'D', text: 'です' }
      ],
      correct: 'D'
    },
    {
      id: 6,
      category: 'Bunpou',
      question: 'ともだち（　）にほんへ いきます。',
      translation: 'Pergi ke Jepang bersama teman.',
      options: [
        { key: 'A', text: 'を' },
        { key: 'B', text: 'と' },
        { key: 'C', text: 'へ' },
        { key: 'D', text: 'から' }
      ],
      correct: 'B'
    },
    {
      id: 7,
      category: 'Goi',
      question: 'これは わたしの（　）です。',
      translation: 'Ini adalah payung milik saya.',
      options: [
        { key: 'A', text: 'みず' },
        { key: 'B', text: 'ごはん' },
        { key: 'C', text: 'かさ' },
        { key: 'D', text: 'そら' }
      ],
      correct: 'C'
    },
    {
      id: 8,
      category: 'Bunpou',
      question: 'せんせいは きょうしつ（　）います。',
      translation: 'Guru berada di dalam ruang kelas.',
      options: [
        { key: 'A', text: 'に' },
        { key: 'B', text: 'で' },
        { key: 'C', text: 'を' },
        { key: 'D', text: 'へ' }
      ],
      correct: 'A'
    },
    {
      id: 9,
      category: 'Bunpou',
      question: 'きのう テレビを（　）。',
      translation: 'Kemarin saya sudah menonton televisi.',
      options: [
        { key: 'A', text: 'みました' },
        { key: 'B', text: 'みます' },
        { key: 'C', text: 'みません' },
        { key: 'D', text: 'みませんでした' }
      ],
      correct: 'A'
    },
    {
      id: 10,
      category: 'Aisatsu',
      question: '「ありがとう」の へんじは どれですか。',
      translation: 'Respon sopan untuk ungkapan terima kasih "Arigatou".',
      options: [
        { key: 'A', text: 'おはようございます' },
        { key: 'B', text: 'どういたしまして' },
        { key: 'C', text: 'さようなら' },
        { key: 'D', text: 'いただきます' }
      ],
      correct: 'B'
    },
    {
      id: 11,
      category: 'Bunpou',
      question: 'あした とうきょう（　）いきます。',
      translation: 'Besok akan pergi ke Tokyo.',
      options: [
        { key: 'A', text: 'を' },
        { key: 'B', text: 'が' },
        { key: 'C', text: 'で' },
        { key: 'D', text: 'へ' }
      ],
      correct: 'D'
    },
    {
      id: 12,
      category: 'Keiyoushi',
      question: 'この りょうりは とても（　）です。',
      translation: 'Masakan ini sangat lezat/enak.',
      options: [
        { key: 'A', text: 'たかい' },
        { key: 'B', text: 'おもい' },
        { key: 'C', text: 'おいしい' },
        { key: 'D', text: 'あかい' }
      ],
      correct: 'C'
    },
    {
      id: 13,
      category: 'Goi (Gambar)',
      question: 'これは なんですか。',
      translation: 'Benda apakah ini sesuai gambar?',
      hasImage: true,
      image: examAppleImg,
      options: [
        { key: 'A', text: 'みかんです。' },
        { key: 'B', text: 'りんごです。' },
        { key: 'C', text: 'いちごです。' },
        { key: 'D', text: 'ぶどうです。' }
      ],
      correct: 'B'
    },
    {
      id: 14,
      category: 'Bunpou',
      question: 'えきまで バス（　）いきます。',
      translation: 'Pergi sampai stasiun naik bus.',
      options: [
        { key: 'A', text: 'で' },
        { key: 'B', text: 'に' },
        { key: 'C', text: 'を' },
        { key: 'D', text: 'と' }
      ],
      correct: 'A'
    },
    {
      id: 15,
      category: 'Kanji',
      question: '「みず」の かんじは どれですか。',
      translation: 'Manakah kanji yang berarti "mizu" (air)?',
      options: [
        { key: 'A', text: '木' },
        { key: 'B', text: '水' },
        { key: 'C', text: '火' },
        { key: 'D', text: '金' }
      ],
      correct: 'B'
    },
    {
      id: 16,
      category: 'Youbi',
      question: 'やすみは （　）ようびと にちようびです。',
      translation: 'Hari libur adalah hari Sabtu dan Minggu.',
      options: [
        { key: 'A', text: 'ど' },
        { key: 'B', text: 'げつ' },
        { key: 'C', text: 'か' },
        { key: 'D', text: 'すい' }
      ],
      correct: 'A'
    },
    {
      id: 17,
      category: 'Ichi',
      question: 'つくえの （　）に ほんが あります。',
      translation: 'Di atas meja terdapat buku.',
      options: [
        { key: 'A', text: 'した' },
        { key: 'B', text: 'うえ' },
        { key: 'C', text: 'なか' },
        { key: 'D', text: 'うしろ' }
      ],
      correct: 'B'
    },
    {
      id: 18,
      category: 'Doushi',
      question: 'パンを （　）ました。',
      translation: 'Saya telah makan roti.',
      options: [
        { key: 'A', text: 'たべ' },
        { key: 'B', text: 'のみ' },
        { key: 'C', text: 'かき' },
        { key: 'D', text: 'きき' }
      ],
      correct: 'A'
    },
    {
      id: 19,
      category: 'Gimonshi',
      question: 'にほんごの べんきょうは （　）ですか。',
      translation: 'Bagaimana pelajaran bahasa Jepang?',
      options: [
        { key: 'A', text: 'どう' },
        { key: 'B', text: 'だれ' },
        { key: 'C', text: 'どこ' },
        { key: 'D', text: 'いつ' }
      ],
      correct: 'A'
    },
    {
      id: 20,
      category: 'Doushi',
      question: 'コーヒーを （　）ます。',
      translation: 'Saya meminum kopi.',
      options: [
        { key: 'A', text: 'たべ' },
        { key: 'B', text: 'のみ' },
        { key: 'C', text: 'かい' },
        { key: 'D', text: 'み' }
      ],
      correct: 'B'
    },
    {
      id: 21,
      category: 'Kanji',
      question: '「やま」の かんじは どれですか。',
      translation: 'Manakah kanji untuk kosakata "yama" (gunung)?',
      options: [
        { key: 'A', text: '山' },
        { key: 'B', text: '川' },
        { key: 'C', text: '田' },
        { key: 'D', text: '木' }
      ],
      correct: 'A'
    },
    {
      id: 22,
      category: 'Bunpou',
      question: 'スーパー（　）りんごを かいました。',
      translation: 'Membeli apel di supermarket.',
      options: [
        { key: 'A', text: 'で' },
        { key: 'B', text: 'に' },
        { key: 'C', text: 'へ' },
        { key: 'D', text: 'と' }
      ],
      correct: 'A'
    },
    {
      id: 23,
      category: 'Gimonshi',
      question: 'あの ひとは （　）ですか。',
      translation: 'Siapakah orang itu?',
      options: [
        { key: 'A', text: 'だれ' },
        { key: 'B', text: 'なに' },
        { key: 'C', text: 'どこ' },
        { key: 'D', text: 'いくら' }
      ],
      correct: 'A'
    },
    {
      id: 24,
      category: 'Bunpou',
      question: 'へやの なかに だれ（　）いません。',
      translation: 'Di dalam ruangan tidak ada siapapun.',
      options: [
        { key: 'A', text: 'も' },
        { key: 'B', text: 'は' },
        { key: 'C', text: 'が' },
        { key: 'D', text: 'を' }
      ],
      correct: 'A'
    },
    {
      id: 25,
      category: 'Jikan',
      question: 'まいあさ しちじに （　）ます。',
      translation: 'Setiap pagi bangun pada jam 7.',
      options: [
        { key: 'A', text: 'おき' },
        { key: 'B', text: 'ね' },
        { key: 'C', text: 'たべ' },
        { key: 'D', text: 'いき' }
      ],
      correct: 'A'
    },
    {
      id: 26,
      category: 'Goi (Arti)',
      question: '「くるま」の いみは どれですか。',
      translation: 'Apakah arti dari kosakata "kuruma" dalam bahasa Indonesia?',
      options: [
        { key: 'A', text: 'Sepeda' },
        { key: 'B', text: 'Mobil' },
        { key: 'C', text: 'Kereta Api' },
        { key: 'D', text: 'Pesawat' }
      ],
      correct: 'B'
    },
    {
      id: 27,
      category: 'Jikan',
      question: 'ぎんこうは （　）じから ごじまでです。',
      translation: 'Bank buka dari jam 9 sampai jam 5.',
      options: [
        { key: 'A', text: 'く' },
        { key: 'B', text: 'しち' },
        { key: 'C', text: 'ご' },
        { key: 'D', text: 'じゅう' }
      ],
      correct: 'A'
    },
    {
      id: 28,
      category: 'Keiyoushi',
      question: 'きょうは てんきが （　）です。',
      translation: 'Hari ini cuacanya bagus/cerah.',
      options: [
        { key: 'A', text: 'いい' },
        { key: 'B', text: 'よく' },
        { key: 'C', text: 'よかった' },
        { key: 'D', text: 'よくない' }
      ],
      correct: 'A'
    },
    {
      id: 29,
      category: 'Josuushi',
      question: 'えんぴつが （　）あります。',
      translation: 'Ada 3 batang pensil.',
      options: [
        { key: 'A', text: 'さんぼん' },
        { key: 'B', text: 'さんまい' },
        { key: 'C', text: 'さんさつ' },
        { key: 'D', text: 'さんこ' }
      ],
      correct: 'A'
    },
    {
      id: 30,
      category: 'Kanji',
      question: '「かわ」の かんじは どれですか。',
      translation: 'Manakah kanji untuk kosakata "kawa" (sungai)?',
      options: [
        { key: 'A', text: '川' },
        { key: 'B', text: '山' },
        { key: 'C', text: '木' },
        { key: 'D', text: '月' }
      ],
      correct: 'A'
    },
    {
      id: 31,
      category: 'Kaiwa',
      question: '「おなまえは？」と きかれました。（　）と こたえます。',
      translation: 'Ditanya "Siapa nama Anda?", bagaimana menjawabnya?',
      options: [
        { key: 'A', text: 'たなかです。' },
        { key: 'B', text: 'はい、そうです。' },
        { key: 'C', text: 'いいえ、ちがいます。' },
        { key: 'D', text: 'わかりました。' }
      ],
      correct: 'A'
    },
    {
      id: 32,
      category: 'Basho',
      question: 'しょくどうで ひるごはんを （　）ました。',
      translation: 'Telah makan siang di kantin.',
      options: [
        { key: 'A', text: 'たべ' },
        { key: 'B', text: 'のみ' },
        { key: 'C', text: 'み' },
        { key: 'D', text: 'かい' }
      ],
      correct: 'A'
    },
    {
      id: 33,
      category: 'Nedan',
      question: 'すみません、この とけいは （　）ですか。',
      translation: 'Permisi, jam tangan ini harganya berapa?',
      options: [
        { key: 'A', text: 'いくら' },
        { key: 'B', text: 'だれ' },
        { key: 'C', text: 'どこ' },
        { key: 'D', text: 'なに' }
      ],
      correct: 'A'
    },
    {
      id: 34,
      category: 'Shigoto',
      question: 'こうじょうでは ヘルメットを （　）ます。',
      translation: 'Di pabrik, kita mengenakan/memakai helm.',
      options: [
        { key: 'A', text: 'かぶり' },
        { key: 'B', text: 'き' },
        { key: 'C', text: 'はき' },
        { key: 'D', text: 'かけ' }
      ],
      correct: 'A'
    },
    {
      id: 35,
      category: 'Bunpou',
      question: 'にちようびは どこ（　）いきませんでした。',
      translation: 'Hari Minggu kemarin tidak pergi ke mana pun.',
      options: [
        { key: 'A', text: 'へも' },
        { key: 'B', text: 'にも' },
        { key: 'C', text: 'でも' },
        { key: 'D', text: 'とも' }
      ],
      correct: 'A'
    },
    {
      id: 36,
      category: 'Keiyoushi Hitei',
      question: 'この へやは （　）ないです。',
      translation: 'Kamar ini tidak panas.',
      options: [
        { key: 'A', text: 'あつく' },
        { key: 'B', text: 'あつい' },
        { key: 'C', text: 'あつかった' },
        { key: 'D', text: 'あつくて' }
      ],
      correct: 'A'
    },
    {
      id: 37,
      category: 'Tegami',
      question: 'せんせいに てがみを （　）ました。',
      translation: 'Telah menulis surat kepada guru.',
      options: [
        { key: 'A', text: 'かき' },
        { key: 'B', text: 'きき' },
        { key: 'C', text: 'よみ' },
        { key: 'D', text: 'あい' }
      ],
      correct: 'A'
    },
    {
      id: 38,
      category: 'Shigoto',
      question: 'しごとは なんじ（　）おわりますか。',
      translation: 'Pekerjaan selesai pada jam berapa?',
      options: [
        { key: 'A', text: 'に' },
        { key: 'B', text: 'で' },
        { key: 'C', text: 'を' },
        { key: 'D', text: 'へ' }
      ],
      correct: 'A'
    },
    {
      id: 39,
      category: 'Aisatsu',
      question: '「どうぞ よろしく おねがいします」の あいさつは いつ しますか。',
      translation: 'Ungkapan salam "Douzo yoroshiku onegaishimasu" diucapkan kapan?',
      options: [
        { key: 'A', text: 'じこしょうかいの とき' },
        { key: 'B', text: 'ねる とき' },
        { key: 'C', text: 'ごはんを たべた とき' },
        { key: 'D', text: 'うちへ かえる とき' }
      ],
      correct: 'A'
    },
    {
      id: 40,
      category: 'Dokkai',
      question: '【どっかい】「わたしは まいあさ ろくじに おきます。あさごはんを たべてから、はちじに かいしゃへ いきます。」\nしつもん：わたしは なんじに かいしゃへ いきますか。',
      translation: 'Baca wacana singkat: Pada jam berapakah saya pergi ke kantor?',
      options: [
        { key: 'A', text: 'ろくじ' },
        { key: 'B', text: 'しちじ' },
        { key: 'C', text: 'はちじ' },
        { key: 'D', text: 'くじ' }
      ],
      correct: 'C'
    }
  ], []);

  // ─────────────────────────────────────────────────────────────────────────────
  // ── CBT CURRENT QUESTION COMPUTED ──
  // ─────────────────────────────────────────────────────────────────────────────
  const activeQuestionsList = useMemo(() => {
    if (activeExam?.questions && Array.isArray(activeExam.questions) && activeExam.questions.length > 0) {
      return activeExam.questions.map((q, idx) => ({
        id: idx + 1,
        category: q.category || 'Moji & Goi',
        question: q.question,
        translation: q.translation || '',
        options: q.options || [],
        correct: q.correct || q.correct_key || q.correctKey || 'A',
        explanation: q.explanation || ''
      }));
    }
    return questionsData;
  }, [activeExam, questionsData]);

  // Gabungan Bank Soal DB + Soal Custom + 40 Soal Standar UKOM untuk pemilih soal Admin
  const allQuestionPool = useMemo(() => {
    const normalizeOptions = (rawOpts) => {
      if (!Array.isArray(rawOpts)) return [];
      const keys = ['A', 'B', 'C', 'D'];
      return rawOpts.map((opt, idx) => {
        if (typeof opt === 'string') return { key: keys[idx] || String(idx + 1), text: opt };
        return { key: opt.key || keys[idx] || String(idx + 1), text: opt.text || opt.label || '' };
      });
    };

    const dbMapped = bankQuestions.map((q) => ({
      uid: `db-${q.id}`,
      category: q.category_label || q.category || 'Bank Soal',
      level: q.quiz_level || 'N5',
      question: q.question,
      translation: q.translation || '',
      options: normalizeOptions(q.options),
      correct: q.correct_key || q.correct || 'A',
      explanation: q.explanation || '',
      sourceLabel: q.material_title ? `Materi: ${q.material_title}` : 'Bank Soal DB'
    }));

    const stdMapped = questionsData.map((q) => ({
      uid: `std-${q.id}`,
      category: q.category || 'Standar N5',
      level: 'N5',
      question: q.question,
      translation: q.translation || '',
      options: normalizeOptions(q.options),
      correct: q.correct || 'A',
      explanation: q.explanation || '',
      sourceLabel: 'Standar UKOM N5'
    }));

    return [...customQuestions, ...dbMapped, ...stdMapped];
  }, [bankQuestions, customQuestions, questionsData]);

  const questionCategories = useMemo(() => {
    const set = new Set(allQuestionPool.map(q => q.category).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [allQuestionPool]);

  const filteredQuestionPool = useMemo(() => {
    const s = questionSearch.trim().toLowerCase();
    return allQuestionPool.filter((q) => {
      const matchCat = questionCategoryFilter === 'ALL' || q.category === questionCategoryFilter;
      const matchSearch = !s
        || q.question?.toLowerCase().includes(s)
        || q.translation?.toLowerCase().includes(s)
        || q.category?.toLowerCase().includes(s)
        || q.sourceLabel?.toLowerCase().includes(s);
      return matchCat && matchSearch;
    });
  }, [allQuestionPool, questionSearch, questionCategoryFilter]);

  const totalExamQuestions = activeQuestionsList.length;
  const currentQData = activeQuestionsList.find(q => q.id === currentQuestion) || activeQuestionsList[0] || questionsData[0];
  const answeredCount = Object.keys(answers).length;
  const progressPercent = totalExamQuestions > 0 ? Math.round((answeredCount / totalExamQuestions) * 100) : 0;

  const formatTimer = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // ── FILTERED EXAM PACKETS ──
  // ─────────────────────────────────────────────────────────────────────────────
  const filteredPackets = useMemo(() => {
    return examPackets.filter(pkt => {
      const matchSearch = pkt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkt.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkt.rombel.toLowerCase().includes(searchQuery.toLowerCase());
      const matchRombel = selectedRombel === 'all' || pkt.rombel.toLowerCase().includes(selectedRombel.toLowerCase());
      const matchLevel = selectedLevel === 'all' || pkt.level === selectedLevel;
      const matchStatus = selectedStatus === 'all' || pkt.status === selectedStatus;
      return matchSearch && matchRombel && matchLevel && matchStatus;
    });
  }, [examPackets, searchQuery, selectedRombel, selectedLevel, selectedStatus]);

  // ─────────────────────────────────────────────────────────────────────────────
  // ── STATS KPI ──
  // ─────────────────────────────────────────────────────────────────────────────
  const statsKPI = useMemo(() => {
    const total = examPackets.length;
    const active = examPackets.filter(p => p.status === 'active').length;
    const scheduled = examPackets.filter(p => p.status === 'scheduled').length;
    const completed = examPackets.filter(p => p.status === 'completed').length;
    const totalStudents = examPackets.reduce((acc, curr) => acc + curr.totalStudents, 0);
    const totalPassed = examPackets.reduce((acc, curr) => acc + curr.passedStudents, 0);
    const totalFinished = examPackets.reduce((acc, curr) => acc + curr.completedStudents, 0);
    const passRate = totalFinished > 0 ? Math.round((totalPassed / totalFinished) * 100) : 88;

    return {
      total,
      active,
      scheduled,
      completed,
      totalStudents,
      passRate
    };
  }, [examPackets]);

  // ─────────────────────────────────────────────────────────────────────────────
  // ── CBT ACTIONS ──
  // ─────────────────────────────────────────────────────────────────────────────
  const handleStartExam = (pkt) => {
    setActiveExam(pkt);
    setCurrentQuestion(1);
    setAnswers({});
    setFlagged({});
    setTimeLeft(pkt.durationMinutes * 60);
    setExamSubmitted(false);
    setExamScoreResult(null);
    setViewMode('cbt_exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAnswer = (optionKey) => {
    setAnswers(prev => ({
      ...prev,
      [currentQuestion]: optionKey
    }));
  };

  const handleToggleFlag = () => {
    setFlagged(prev => ({
      ...prev,
      [currentQuestion]: !prev[currentQuestion]
    }));
  };

  const handleClearAnswer = () => {
    setAnswers(prev => {
      const copy = { ...prev };
      delete copy[currentQuestion];
      return copy;
    });
  };

  const calculateAndFinishExam = () => {
    let score = 0;
    const ptsPerQuestion = 100 / (totalExamQuestions || 40);
    activeQuestionsList.forEach((q, idx) => {
      const qNum = idx + 1;
      const userAns = answers[qNum] || answers[q.id];
      const correctAns = q.correct || q.correct_key || q.correctKey;
      if (userAns === correctAns) score += ptsPerQuestion;
    });
    const finalScore = Math.min(100, Math.round(score));
    const isPassed = finalScore >= (activeExam?.kkm || 75);

    setExamSubmitted(true);
    setExamScoreResult({
      score: finalScore,
      isPassed,
      kkm: activeExam?.kkm || 75,
      answeredCount: Object.keys(answers).length,
      totalSoal: totalExamQuestions
    });

    Swal.fire({
      title: isPassed ? '🎉 Selamat, Anda LULUS!' : '⚠️ Hasil Ujian: Perlu Remedial',
      html: `
        <div class="text-center py-2">
          <div class="text-6xl font-black ${isPassed ? 'text-emerald-600' : 'text-rose-600'} my-3 font-mono">
            ${finalScore}
          </div>
          <p class="text-xs uppercase font-extrabold tracking-widest text-slate-400">STANDAR KKM: ${activeExam?.kkm || 75}</p>
          <p class="text-sm font-bold text-slate-700 mt-2">${activeExam?.title || 'Uji Kompetensi'}</p>
          <div class="mt-4 p-3.5 rounded-2xl text-xs ${isPassed ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}">
            ${isPassed
          ? 'Selamat! Skor Anda telah memenuhi kriteria kelulusan resmi LMS Creativa Bridging International.'
          : 'Skor belum memenuhi standar kelulusan KKM. Silakan hubungi Sensei pembimbing untuk jadwal remedial.'}
          </div>
        </div>
      `,
      icon: isPassed ? 'success' : 'warning',
      confirmButtonText: 'Kembali ke Portal UKOM',
      confirmButtonColor: '#2563eb',
      customClass: { popup: 'rounded-3xl' }
    }).then(() => {
      setViewMode('portal');
    });
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // ── CBT TIMER COUNTDOWN EFFECT ──
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (viewMode !== 'cbt_exam' || examSubmitted) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [viewMode, examSubmitted]);

  useEffect(() => {
    if (viewMode === 'cbt_exam' && !examSubmitted && timeLeft === 0) {
      Swal.fire({
        title: '⏰ Waktu Ujian Telah Habis!',
        text: 'Sistem otomatis mengumpulkan lembar jawaban Anda.',
        icon: 'info',
        confirmButtonText: 'Lihat Hasil Nilai',
        confirmButtonColor: '#2563eb',
        customClass: { popup: 'rounded-3xl' }
      }).then(() => {
        calculateAndFinishExam();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, examSubmitted, timeLeft]);

  const handleConfirmSubmit = () => {
    const answeredCount = Object.keys(answers).length;
    const unAnsweredCount = totalExamQuestions - answeredCount;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;

    Swal.fire({
      title: 'Kumpulkan Ujian Sekarang?',
      html: `
        <div class="text-left text-sm space-y-2 mt-2">
          <p class="text-slate-600">Pastikan seluruh butir soal telah diperiksa sebelum lembar jawaban dikunci:</p>
          <div class="p-3.5 bg-slate-50 rounded-2xl space-y-2 text-xs border border-slate-200">
            <div class="flex justify-between text-slate-700"><span>Total Butir Soal:</span> <b>${totalExamQuestions} Soal</b></div>
            <div class="flex justify-between text-emerald-600"><span>Sudah Dijawab:</span> <b>${answeredCount} Soal</b></div>
            <div class="flex justify-between text-amber-600"><span>Ditandai Ragu-ragu:</span> <b>${flaggedCount} Soal</b></div>
            <div class="flex justify-between text-rose-600"><span>Belum Dijawab:</span> <b>${unAnsweredCount} Soal</b></div>
          </div>
        </div>
      `,
      icon: unAnsweredCount > 0 ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, Kumpulkan Sekarang',
      cancelButtonText: 'Periksa Kembali',
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#94a3b8',
      customClass: { popup: 'rounded-3xl' }
    }).then((res) => {
      if (res.isConfirmed) {
        calculateAndFinishExam();
      }
    });
  };

  const handleBackToPortalConfirm = () => {
    Swal.fire({
      title: 'Keluar dari Sesi Ujian?',
      text: 'Jawaban yang sudah Anda pilih akan tetap tersimpan di sesi lokal ini.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, Kembali ke Portal',
      cancelButtonText: 'Lanjutkan Ujian',
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#94a3b8',
      customClass: { popup: 'rounded-3xl' }
    }).then((res) => {
      if (res.isConfirmed) {
        setViewMode('portal');
      }
    });
  };

  const handleOpenGradebook = (pkt) => {
    setSelectedGradebookExam(pkt);
    setShowGradebookModal(true);
  };

  const handleOpenCreateModal = () => {
    const firstClass = realClasses[0] || { name: 'N5 Pagi', level: 'N5' };
    setEditingPacketId(null);
    setNewUkomData({
      title: '',
      rombel: firstClass.name || 'N5 Pagi',
      level: firstClass.level || 'N5',
      date: new Date().toISOString().slice(0, 10),
      timeStart: '09:00',
      duration: 90,
      kkm: 75,
      totalSoal: 40
    });
    setQuestionSourceMode('manual');
    setSelectedQuestionUids(allQuestionPool.slice(0, 10).map(q => q.uid));
    setQuestionSearch('');
    setQuestionCategoryFilter('ALL');
    setShowCustomQuestionForm(false);
    setShowCreateModal(true);
  };

  const handleOpenEditQuestionsModal = (pkt) => {
    setEditingPacketId(pkt.id);
    const parsedTime = String(pkt.time || '09:00').match(/\d{2}:\d{2}/)?.[0] || '09:00';
    const isIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(String(pkt.date || ''));
    setNewUkomData({
      title: pkt.title || '',
      rombel: pkt.rombel || 'N5 Pagi',
      level: pkt.level || 'N5',
      date: isIsoDate ? pkt.date : new Date().toISOString().slice(0, 10),
      timeStart: parsedTime,
      duration: Number(pkt.durationMinutes) || 90,
      kkm: Number(pkt.kkm) || 75,
      totalSoal: Number(pkt.totalSoal) || (Array.isArray(pkt.questions) ? pkt.questions.length : 40)
    });

    if (Array.isArray(pkt.questions) && pkt.questions.length > 0) {
      const matchedUids = [];
      const extraCustom = [];
      pkt.questions.forEach((pq, idx) => {
        const found = allQuestionPool.find(poolQ => poolQ.question === pq.question);
        if (found) {
          matchedUids.push(found.uid);
        } else {
          const uid = `pkt-${pkt.id}-${idx}`;
          extraCustom.push({
            uid,
            category: pq.category || 'Standar UKOM',
            level: pkt.level || 'N5',
            question: pq.question,
            translation: pq.translation || '',
            options: Array.isArray(pq.options) ? pq.options : [],
            correct: pq.correct || pq.correct_key || 'A',
            explanation: pq.explanation || '',
            sourceLabel: 'Soal Paket Ini'
          });
          matchedUids.push(uid);
        }
      });
      if (extraCustom.length > 0) {
        setCustomQuestions(prev => {
          const existingUids = new Set(prev.map(x => x.uid));
          return [...extraCustom.filter(x => !existingUids.has(x.uid)), ...prev];
        });
      }
      setQuestionSourceMode('manual');
      setSelectedQuestionUids(matchedUids);
    } else {
      const limit = Number(pkt.totalSoal) || 40;
      setQuestionSourceMode('manual');
      setSelectedQuestionUids(allQuestionPool.slice(0, limit).map(q => q.uid));
    }

    setQuestionSearch('');
    setQuestionCategoryFilter('ALL');
    setShowCustomQuestionForm(false);
    setShowCreateModal(true);
  };

  const handleToggleQuestionUid = (uid) => {
    setSelectedQuestionUids(prev => (
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    ));
  };

  const handleAddCustomQuestion = () => {
    if (!customQDraft.question.trim() || !customQDraft.optA.trim() || !customQDraft.optB.trim()) {
      Swal.fire('Soal Belum Lengkap', 'Isi minimal pertanyaan serta pilihan jawaban A dan B.', 'warning');
      return;
    }
    const uid = `custom-${Date.now()}`;
    const newQ = {
      uid,
      category: customQDraft.category || 'Moji & Goi',
      level: newUkomData.level || 'N5',
      question: customQDraft.question.trim(),
      translation: customQDraft.translation.trim(),
      options: [
        { key: 'A', text: customQDraft.optA.trim() },
        { key: 'B', text: customQDraft.optB.trim() },
        ...(customQDraft.optC.trim() ? [{ key: 'C', text: customQDraft.optC.trim() }] : []),
        ...(customQDraft.optD.trim() ? [{ key: 'D', text: customQDraft.optD.trim() }] : [])
      ],
      correct: customQDraft.correct || 'A',
      explanation: '',
      sourceLabel: 'Custom Admin'
    };
    setCustomQuestions(prev => [newQ, ...prev]);
    setSelectedQuestionUids(prev => [uid, ...prev]);
    setQuestionSourceMode('manual');
    setCustomQDraft({
      category: customQDraft.category,
      question: '',
      translation: '',
      optA: '',
      optB: '',
      optC: '',
      optD: '',
      correct: 'A'
    });
    setShowCustomQuestionForm(false);
  };

  const handleCreateUkomSubmit = (e) => {
    e.preventDefault();
    if (!newUkomData.title.trim()) {
      Swal.fire('Form Belum Lengkap', 'Silakan masukkan judul ujian kompetensi.', 'warning');
      return;
    }

    let chosenQuestions = [];
    if (questionSourceMode === 'manual') {
      const uidSet = new Set(selectedQuestionUids);
      chosenQuestions = allQuestionPool.filter(q => uidSet.has(q.uid));
      if (chosenQuestions.length === 0) {
        Swal.fire('Belum Ada Soal Dipilih', 'Pilih minimal 1 butir soal dari Bank Soal atau buat soal custom, atau pindah ke mode Paket Otomatis.', 'warning');
        return;
      }
    } else {
      const targetCount = Math.max(1, Number(newUkomData.totalSoal) || 40);
      chosenQuestions = allQuestionPool.slice(0, targetCount);
    }

    const formattedExamQuestions = chosenQuestions.map((q, idx) => ({
      id: idx + 1,
      category: q.category || 'Moji & Goi',
      question: q.question,
      translation: q.translation || '',
      options: q.options || [],
      correct: q.correct || 'A',
      explanation: q.explanation || ''
    }));

    const matchedClass = realClasses.find(c => c.name === newUkomData.rombel);
    const storedMatchCount = getStoredStudents().filter(s => isClassMatching(s.classRoom, newUkomData.rombel)).length;
    const realTotalStudents = storedMatchCount || matchedClass?.studentCount || matchedClass?.enrolled_students_count || 0;

    if (editingPacketId) {
      setExamPackets(prev => {
        const updated = prev.map(p => (p.id === editingPacketId ? {
          ...p,
          title: newUkomData.title,
          rombel: newUkomData.rombel,
          rombelBadge: newUkomData.rombel,
          level: newUkomData.level,
          date: newUkomData.date,
          time: `${newUkomData.timeStart} WIB`,
          durationMinutes: Number(newUkomData.duration) || 90,
          totalSoal: formattedExamQuestions.length,
          kkm: Number(newUkomData.kkm) || 75,
          totalStudents: realTotalStudents || p.totalStudents,
          questions: formattedExamQuestions
        } : p));
        try {
          localStorage.setItem('lms_exam_packets', JSON.stringify(updated));
        } catch (err) {
          console.error('Error saving packet to storage:', err);
        }
        return updated;
      });
      setShowCreateModal(false);
      setEditingPacketId(null);
      Swal.fire({
        title: 'Paket & Soal UKOM Diperbarui!',
        text: `${formattedExamQuestions.length} butir soal terpilih telah disimpan ke paket "${newUkomData.title}".`,
        icon: 'success',
        confirmButtonColor: '#2563eb',
        customClass: { popup: 'rounded-3xl' }
      });
      return;
    }

    const newPkt = {
      id: 'UKOM-' + Date.now().toString().slice(-4),
      title: newUkomData.title,
      description: `Paket Uji Kompetensi untuk rombel ${newUkomData.rombel} (Level ${newUkomData.level}) dengan ${formattedExamQuestions.length} butir soal terpilih.`,
      rombel: newUkomData.rombel,
      rombelBadge: newUkomData.rombel,
      level: newUkomData.level,
      date: newUkomData.date,
      time: `${newUkomData.timeStart} WIB`,
      durationMinutes: Number(newUkomData.duration) || 90,
      totalSoal: formattedExamQuestions.length,
      kkm: Number(newUkomData.kkm) || 75,
      status: 'scheduled',
      totalStudents: realTotalStudents,
      completedStudents: 0,
      passedStudents: 0,
      avgScore: 0,
      isRegisteredForStudent: true,
      studentScore: null,
      questions: formattedExamQuestions
    };

    setExamPackets(prev => {
      const updated = [newPkt, ...prev];
      try {
        localStorage.setItem('lms_exam_packets', JSON.stringify(updated));
      } catch (err) {
        console.error('Error saving packet to storage:', err);
      }
      return updated;
    });
    setShowCreateModal(false);

    Swal.fire({
      title: 'Jadwal & Soal UKOM Diterbitkan!',
      text: `Paket "${newPkt.title}" dengan ${formattedExamQuestions.length} butir soal telah tersinkronisasi ke rombel ${newPkt.rombel}.`,
      icon: 'success',
      confirmButtonColor: '#2563eb',
      customClass: { popup: 'rounded-3xl' }
    });
  };

  // ── HAPUS PAKET UKOM DENGAN SWEETALERT2 KONFIRMASI ──
  const handleDeletePacket = (pkt) => {
    Swal.fire({
      title: 'Hapus Paket UKOM?',
      html: `Apakah Anda yakin ingin menghapus paket ujian:<br/><b class="text-rose-600 font-bold">${pkt.title}</b>?<br/><span class="text-xs text-slate-500 mt-2 block">Tindakan ini permanen. Seluruh jadwal dan rekap nilai rombel <b>${pkt.rombel}</b> pada paket ini akan dihapus.</span>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Ya, Hapus Paket',
      cancelButtonText: 'Batal',
      customClass: { popup: 'rounded-3xl' }
    }).then((result) => {
      if (result.isConfirmed) {
        setExamPackets(prev => {
          const updated = prev.filter(p => p.id !== pkt.id);
          try {
            localStorage.setItem('lms_exam_packets', JSON.stringify(updated));
          } catch (err) {
            console.error('Error updating storage:', err);
          }
          return updated;
        });

        Swal.fire({
          title: 'Berhasil Dihapus!',
          text: `Paket UKOM "${pkt.title}" berhasil dihapus.`,
          icon: 'success',
          timer: 1600,
          showConfirmButton: false,
          customClass: { popup: 'rounded-3xl' }
        });
      }
    });
  };

  // ── RESET/KEMBALIKAN DATA CONTOH PAKET UKOM ──
  const handleResetExamPackets = () => {
    Swal.fire({
      title: 'Muat Ulang Paket Contoh?',
      text: '4 paket Uji Kompetensi standar akan dipulihkan kembali ke sistem.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Ya, Muat Ulang',
      cancelButtonText: 'Batal',
      customClass: { popup: 'rounded-3xl' }
    }).then((res) => {
      if (res.isConfirmed) {
        setExamPackets(INITIAL_EXAM_PACKETS);
        try {
          localStorage.setItem('lms_exam_packets', JSON.stringify(INITIAL_EXAM_PACKETS));
        } catch (err) {
          console.error(err);
        }
        Swal.fire({
          title: 'Data Berhasil Dimuat Ulang!',
          icon: 'success',
          timer: 1500,
          showConfirmButton: false,
          customClass: { popup: 'rounded-3xl' }
        });
      }
    });
  };



  // ─────────────────────────────────────────────────────────────────────────────
  // ── RENDER COMPONENT ──
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="min-h-screen bg-[#f8fafc] pb-20 font-sans">

        {/* ========================================================================= */}
        {/* VIEW 1: PORTAL UJI KOMPETENSI (MODE SENSEI & MODE SISWA)                 */}
        {/* ========================================================================= */}
        {viewMode === 'portal' && (
          <div className="space-y-6">

            {/* ── TOP HERO BANNER (SLIM COMPACT, 3D GRADUATION & CBT EXAM THEME) ── */}
            <div className="relative overflow-hidden bg-gradient-to-r from-slate-950 via-[#0a1428] to-[#0f1f42] text-white shadow-sm border-b border-blue-900/40">
              {/* 3D Japanese CBT & Graduation Exam Background */}
              <div
                className="absolute right-0 top-0 w-full sm:w-[540px] md:w-[680px] lg:w-[840px] xl:w-[960px] h-full pointer-events-none opacity-85 md:opacity-95"
                style={{
                  backgroundImage: `url(${ukomHeroBannerImg})`,
                  backgroundPosition: 'right center',
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: 'cover',
                  maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 60%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 60%, transparent 100%)'
                }}
              />

              {/* Smooth text contrast gradient overlay on the left */}
              <div className="absolute inset-y-0 left-0 w-full sm:w-[65%] lg:w-[50%] bg-gradient-to-r from-slate-950 via-slate-950/95 to-transparent z-[1] pointer-events-none" />

              <div className="relative z-10 max-w-[1550px] mx-auto px-4 md:px-8 py-6 md:py-7 min-h-[185px] md:min-h-[200px] flex flex-col justify-between">

                {/* Top Row: Breadcrumb & Role Switcher Pill */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 text-xs text-blue-200/80 font-medium">
                    <span className="text-slate-400">LMS Creativa</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-slate-400">Evaluasi & Kelulusan</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-blue-300 font-semibold">Ujian Kompetensi (UKOM)</span>
                  </div>
                </div>

                {/* Banner Content & Actions */}
                <div className="max-w-xl lg:max-w-2xl mt-1">
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
                    Portal Uji Kompetensi (UKOM)
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300/90 mt-2 leading-relaxed font-normal">
                    {activeRole === 'siswa'
                      ? 'Akses resmi ruang ujian CBT, kartu verifikasi peserta, dan riwayat nilai kelulusan kompetensi bahasa Jepang Anda.'
                      : 'Kelola jadwal ujian CBT, validasi standar kelulusan KKM, generate butir soal otomatis dari materi kelas, dan evaluasi hasil kompetensi bahasa Jepang siswa per rombel kelas.'}
                  </p>

                  {/* Quick Actions (Admin LMS / Penguji) */}
                  {activeRole !== 'siswa' && (
                    <div className="flex flex-wrap items-center gap-2.5 mt-4">
                      <button
                        onClick={handleOpenCreateModal}
                        className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 transition-all flex items-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Jadwalkan UKOM Baru</span>
                      </button>
                      <button
                        onClick={() => navigate('/lms/quiz/generate?target=ukom')}
                        className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600/60 hover:bg-indigo-600 text-white border border-indigo-400/30 backdrop-blur-sm transition-all flex items-center gap-2 cursor-pointer shadow-sm"
                        title="Generate Paket UKOM dari Materi"
                      >
                        <Layers className="w-4 h-4 text-cyan-300" />
                        <span>Generate dari Materi</span>
                      </button>
                      <button
                        onClick={() => {
                          Swal.fire({
                            title: 'Export Rekap Nilai UKOM',
                            text: 'Format laporan nilai lengkap (.xlsx / PDF) sedang disiapkan...',
                            icon: 'info',
                            timer: 1800,
                            showConfirmButton: false,
                            customClass: { popup: 'rounded-3xl' }
                          });
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm transition-all flex items-center gap-2 cursor-pointer shadow-sm"
                        title="Export Rekap Nilai"
                      >
                        <Download className="w-4 h-4 text-emerald-300" />
                        <span>Export Rekap Nilai</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── MAIN CONTENT CONTAINER ── */}
            <div className="max-w-[1550px] mx-auto px-4 md:px-8 space-y-6">

              {/* ─────────────────────────────────────────────────────────── */}
              {/* ADMIN LMS VIEW: 5 KPI CARDS & MANAGEMENT COCKPIT           */}
              {/* ─────────────────────────────────────────────────────────── */}
              {activeRole !== 'siswa' ? (
                <>
                  {/* 5 KPI Stats Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">

                    {/* Card 1: Total Paket */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Paket UKOM</div>
                        <div className="text-2xl font-black text-slate-800 mt-1">{statsKPI.total}</div>
                        <div className="text-[10px] text-blue-600 font-semibold mt-0.5">Semua Rombel</div>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                        <Award className="w-5 h-5" />
                      </div>
                    </div>

                    {/* Card 2: Ujian Aktif Hari Ini */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Sesi Berlangsung</div>
                        <div className="text-2xl font-black text-emerald-600 mt-1">{statsKPI.active}</div>
                        <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">Ruang Ujian Buka</div>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                        <Play className="w-5 h-5 fill-current" />
                      </div>
                    </div>

                    {/* Card 3: Terjadwal Mendatang */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Terjadwal</div>
                        <div className="text-2xl font-black text-amber-600 mt-1">{statsKPI.scheduled}</div>
                        <div className="text-[10px] text-amber-600 font-semibold mt-0.5">Sesi Mendatang</div>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                        <CalendarIcon className="w-5 h-5" />
                      </div>
                    </div>

                    {/* Card 4: Total Peserta */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Peserta</div>
                        <div className="text-2xl font-black text-indigo-600 mt-1">{statsKPI.totalStudents}</div>
                        <div className="text-[10px] text-indigo-600 font-semibold mt-0.5">Siswa Terdaftar</div>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                        <Users className="w-5 h-5" />
                      </div>
                    </div>

                    {/* Card 5: Tingkat Kelulusan */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between col-span-2 md:col-span-1">
                      <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Kelulusan KKM</div>
                        <div className="text-2xl font-black text-emerald-600 mt-1">{statsKPI.passRate}%</div>
                        <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">Skor &ge; 75 Standar</div>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>

                  </div>

                  {/* Filter & Search Bar */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">

                    {/* Search Input */}
                    <div className="relative w-full md:w-80">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari ujian, rombel, materi..."
                        className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                    </div>

                    {/* Dropdown Filters */}
                    <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">

                      {/* Filter Rombel */}
                      <select
                        value={selectedRombel}
                        onChange={(e) => setSelectedRombel(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                      >
                        <option value="all">Semua Rombel Kelas Sedang Berjalan ({realClasses.length})</option>
                        {realClasses.map((cls) => (
                          <option key={cls.id} value={cls.name}>
                            {cls.name} ({cls.batch ? `${cls.batch} • ` : ''}{cls.studentCount || cls.enrolled_students_count || 0} Siswa)
                          </option>
                        ))}
                      </select>

                      {/* Filter Level */}
                      <select
                        value={selectedLevel}
                        onChange={(e) => setSelectedLevel(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                      >
                        <option value="all">Semua Level</option>
                        <option value="N5">Level JLPT N5</option>
                        <option value="N4">Level JLPT N4</option>
                        <option value="N3">Level JLPT N3</option>
                        <option value="Mensetsu">Level Mensetsu</option>
                      </select>

                      {/* Filter Status */}
                      <select
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                      >
                        <option value="all">Semua Status</option>
                        <option value="active">Sedang Berlangsung</option>
                        <option value="scheduled">Terjadwal</option>
                        <option value="completed">Selesai</option>
                      </select>

                      {/* Reset filter */}
                      {(selectedRombel !== 'all' || selectedLevel !== 'all' || selectedStatus !== 'all' || searchQuery) && (
                        <button
                          onClick={() => {
                            setSelectedRombel('all');
                            setSelectedLevel('all');
                            setSelectedStatus('all');
                            setSearchQuery('');
                          }}
                          className="px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                        >
                          Reset
                        </button>
                      )}

                    </div>

                  </div>

                  {/* ── KATALOG PAKET UKOM: VIEW SWITCHER (CARD & BOOTSTRAP-STYLE TABLE) ── */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                      <div>
                        <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                          <span>Daftar Paket Uji Kompetensi ({filteredPackets.length})</span>
                        </h2>
                        <span className="text-xs text-slate-400 font-medium">
                          Standar KKM 75/100 • Evaluasi Berkelanjutan Per Rombel Kelas
                        </span>
                      </div>

                      {/* View Switcher: Card View (Grid) vs Bootstrap-Style Table View */}
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setDisplayMode('grid')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${displayMode === 'grid'
                              ? 'bg-white text-blue-600 shadow-xs'
                              : 'text-slate-500 hover:text-slate-800'
                              }`}
                            title="Tampilan Grid Card"
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span>Card View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDisplayMode('table')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${displayMode === 'table'
                              ? 'bg-white text-blue-600 shadow-xs'
                              : 'text-slate-500 hover:text-slate-800'
                              }`}
                            title="Tampilan Bootstrap Table"
                          >
                            <List className="w-3.5 h-3.5" />
                            <span>Table View (Bootstrap)</span>
                          </button>
                        </div>

                        {examPackets.length === 0 && (
                          <button
                            type="button"
                            onClick={handleResetExamPackets}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 transition-all flex items-center gap-1 cursor-pointer"
                            title="Kembalikan 4 paket UKOM contoh"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Reset Contoh</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* ── MODE 1: BOOTSTRAP-STYLE RESPONSIVE DATA TABLE ── */}
                    {displayMode === 'table' ? (
                      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50/90 border-b border-slate-200/90 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                                <th className="py-3.5 px-4">Paket Ujian & Deskripsi</th>
                                <th className="py-3.5 px-3">Rombel & Level</th>
                                <th className="py-3.5 px-3">Jadwal & Durasi</th>
                                <th className="py-3.5 px-3 text-center">KKM</th>
                                <th className="py-3.5 px-3">Status</th>
                                <th className="py-3.5 px-3">Kelulusan Siswa</th>
                                <th className="py-3.5 px-4 text-center">Aksi (Kelola / Hapus)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                              {filteredPackets.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="py-12 text-center text-slate-400">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                      <AlertCircle className="w-8 h-8 text-slate-300" />
                                      <span className="font-semibold text-slate-600">Tidak ada paket UKOM yang ditemukan</span>
                                      <span className="text-xs text-slate-400">Data ujian telah dihapus atau tidak cocok dengan filter pencarian.</span>
                                      <button
                                        onClick={handleResetExamPackets}
                                        className="mt-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition cursor-pointer"
                                      >
                                        Muat Ulang Paket Contoh
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ) : (
                                filteredPackets.map((pkt) => {
                                  const statusColors = {
                                    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                                    ongoing: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                                    scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
                                    completed: 'bg-slate-100 text-slate-700 border-slate-200'
                                  };
                                  const statusLabels = {
                                    active: 'Sedang Berlangsung',
                                    ongoing: 'Sedang Berlangsung',
                                    scheduled: 'Terjadwal',
                                    completed: 'Selesai / Evaluasi'
                                  };

                                  return (
                                    <tr key={pkt.id} className="hover:bg-blue-50/40 transition-colors">
                                      <td className="py-3.5 px-4 max-w-[280px]">
                                        <div className="font-extrabold text-slate-900 leading-snug">
                                          {pkt.title}
                                        </div>
                                        <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                                          {pkt.description}
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-3 whitespace-nowrap">
                                        <div className="flex items-center gap-1.5">
                                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-blue-600 text-white shadow-2xs">
                                            {pkt.level}
                                          </span>
                                          <span className="font-semibold text-slate-800 text-xs">
                                            {pkt.rombel}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-3 whitespace-nowrap text-[11px]">
                                        <div className="font-semibold text-slate-700 flex items-center gap-1">
                                          <CalendarIcon className="w-3 h-3 text-slate-400" />
                                          <span>{pkt.date}</span>
                                        </div>
                                        <div className="text-slate-400 mt-0.5 flex items-center gap-1">
                                          <Clock className="w-3 h-3 text-slate-400" />
                                          <span>{pkt.durationMinutes} Menit ({pkt.totalSoal} Soal)</span>
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                        <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold border border-blue-200/60 text-xs">
                                          {pkt.kkm}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-3 whitespace-nowrap">
                                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${statusColors[pkt.status] || statusColors.scheduled}`}>
                                          {statusLabels[pkt.status] || 'Terjadwal'}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-3 whitespace-nowrap">
                                        <div className="font-bold text-emerald-600 text-xs">
                                          {pkt.completedStudents > 0
                                            ? `${pkt.passedStudents}/${pkt.completedStudents} Lulus (${Math.round((pkt.passedStudents / pkt.completedStudents) * 100)}%)`
                                            : <span className="text-slate-400 font-normal">Belum Selesai ({pkt.totalStudents} Terdaftar)</span>}
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1.5">
                                          <button
                                            onClick={() => handleOpenGradebook(pkt)}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition flex items-center gap-1 cursor-pointer"
                                            title="Lihat Nilai Siswa"
                                          >
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>Nilai</span>
                                          </button>
                                          <button
                                            onClick={() => handleOpenEditQuestionsModal(pkt)}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 transition flex items-center gap-1 cursor-pointer"
                                            title="Pilih & Atur Soal UKOM"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                            <span>Soal</span>
                                          </button>
                                          <button
                                            onClick={() => handleStartExam(pkt)}
                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition flex items-center gap-1 cursor-pointer shadow-2xs"
                                            title="Simulasi CBT"
                                          >
                                            <Play className="w-3.5 h-3.5 fill-current" />
                                            <span>CBT</span>
                                          </button>
                                          <button
                                            onClick={() => handleDeletePacket(pkt)}
                                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200/60 transition cursor-pointer"
                                            title="Hapus Paket UKOM Ini"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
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
                      </div>
                    ) : (
                      /* ── MODE 2: INTERACTIVE GRID CARDS (DILENGKAPI TOMBOL HAPUS) ── */
                      filteredPackets.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500">
                          <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                          <h3 className="text-base font-bold text-slate-700">Tidak ada paket UKOM</h3>
                          <p className="text-xs text-slate-400 mt-1">Paket ujian telah dihapus atau tidak ada data yang cocok dengan filter.</p>
                          <button
                            onClick={handleResetExamPackets}
                            className="mt-3 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition cursor-pointer"
                          >
                            Muat Ulang Paket Contoh
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                          {filteredPackets.map((pkt) => {
                            const statusColors = {
                              active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                              ongoing: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                              scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
                              completed: 'bg-slate-100 text-slate-700 border-slate-200'
                            };
                            const statusLabels = {
                              active: 'Sedang Berlangsung',
                              ongoing: 'Sedang Berlangsung',
                              scheduled: 'Terjadwal',
                              completed: 'Selesai / Evaluasi'
                            };

                            return (
                              <div
                                key={pkt.id}
                                className="bg-white rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between"
                              >
                                <div>
                                  {/* Card Header Badges */}
                                  <div className="flex items-center justify-between gap-2 mb-3">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-blue-600 text-white shadow-xs shrink-0">
                                        {pkt.level}
                                      </span>
                                      <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 truncate">
                                        {pkt.rombel}
                                      </span>
                                    </div>
                                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 ${statusColors[pkt.status] || statusColors.scheduled}`}>
                                      {statusLabels[pkt.status] || 'Terjadwal'}
                                    </span>
                                  </div>

                                  {/* Title & Description */}
                                  <h3 className="text-base font-extrabold text-slate-900 leading-snug hover:text-blue-600 transition-colors">
                                    {pkt.title}
                                  </h3>
                                  <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                                    {pkt.description}
                                  </p>

                                  {/* Info Matrix */}
                                  <div className="mt-4 p-3 bg-slate-50/80 rounded-2xl border border-slate-100 space-y-1.5 text-xs text-slate-600">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5 text-slate-500 shrink-0">
                                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400" /> Waktu:
                                      </span>
                                      <span className="font-semibold text-slate-700 text-right">{pkt.date}, {pkt.time}</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5 text-slate-500 shrink-0">
                                        <Clock className="w-3.5 h-3.5 text-slate-400" /> Durasi:
                                      </span>
                                      <span className="font-semibold text-slate-700 text-right">{pkt.durationMinutes} Menit ({pkt.totalSoal} Soal)</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5 text-slate-500 shrink-0">
                                        <ShieldCheck className="w-3.5 h-3.5 text-slate-400" /> Passing Grade:
                                      </span>
                                      <span className="font-bold text-blue-600 text-right">KKM {pkt.kkm}</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5 text-slate-500 shrink-0">
                                        <Users className="w-3.5 h-3.5 text-slate-400" /> Kelulusan:
                                      </span>
                                      <span className="font-bold text-emerald-600 text-right">
                                        {pkt.completedStudents > 0
                                          ? `${pkt.passedStudents}/${pkt.completedStudents} Lulus (${Math.round((pkt.passedStudents / pkt.completedStudents) * 100)}%)`
                                          : `Belum Selesai (${pkt.totalStudents} Terdaftar)`}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* Card Footer Actions (Rapih 2 Baris: Nilai & Atur Soal + Simulasi CBT & Hapus) */}
                                <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenGradebook(pkt)}
                                      className="h-9 px-3 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                                      title="Lihat Nilai Siswa"
                                    >
                                      <Eye className="w-3.5 h-3.5 shrink-0" />
                                      <span>Nilai Siswa</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditQuestionsModal(pkt)}
                                      className="h-9 px-3 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                                      title="Pilih & Atur Soal UKOM"
                                    >
                                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                                      <span>Atur Soal</span>
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleStartExam(pkt)}
                                      className="flex-1 h-9 px-3.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                                    >
                                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                                      <span>Simulasi CBT</span>
                                    </button>

                                    {/* Tombol Hapus Paket UKOM */}
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePacket(pkt)}
                                      className="h-9 w-9 shrink-0 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition-all flex items-center justify-center cursor-pointer"
                                      title="Hapus Paket UKOM Ini"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>

                              </div>
                            );
                          })}
                        </div>
                      )
                    )}
                  </div>
                </>
              ) : (
                /* ─────────────────────────────────────────────────────────── */
                /* SISWA MODE VIEW: KARTU PESERTA & UJIAN TERDAFTAR           */
                /* ─────────────────────────────────────────────────────────── */
                <div className="space-y-6">

                  {/* Digital Exam Identity Card */}
                  <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-700 rounded-3xl p-6 md:p-8 text-white shadow-md relative overflow-hidden">
                    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="space-y-2">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold backdrop-blur-sm">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Status: Peserta Terverifikasi Mengikuti Ujian</span>
                        </div>
                        <h2 className="text-2xl md:text-3xl font-black tracking-tight">
                          Kartu Peserta Ujian Kompetensi Digital
                        </h2>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 text-xs text-blue-100">
                          <div>
                            <span className="block text-[10px] text-blue-200 uppercase font-bold">Nama Lengkap</span>
                            <span className="font-extrabold text-white text-sm">Ahmad Fauzi</span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-blue-200 uppercase font-bold">ID Siswa (NIK)</span>
                            <span className="font-mono font-bold text-white text-sm">STU-2026-N5-042</span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-blue-200 uppercase font-bold">Rombel Kelas</span>
                            <span className="font-extrabold text-white text-sm">N5 Pagi (Angkatan 24)</span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-blue-200 uppercase font-bold">Passing Grade KKM</span>
                            <span className="font-black text-amber-300 text-sm">75 / 100</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20 text-center flex flex-col items-center justify-center min-w-[180px]">
                        <Award className="w-10 h-10 text-amber-300 mb-1" />
                        <span className="text-xs font-extrabold text-white">Standar Ujian Resmi</span>
                        <span className="text-[10px] text-blue-100">LPK Creativa Bridging</span>
                      </div>
                    </div>
                  </div>

                  {/* Active Exam Section for Student */}
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-800 mb-3 flex items-center gap-2">
                      <Play className="w-4 h-4 text-emerald-600 fill-current" />
                      <span>Ujian Kompetensi yang Sedang Dibuka</span>
                    </h3>

                    <div className="bg-white rounded-3xl border-2 border-emerald-500/30 shadow-md p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                      <div className="space-y-3 max-w-2xl">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-xl text-xs font-black bg-blue-600 text-white">JLPT N5</span>
                          <span className="px-3 py-1 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800 animate-pulse">Sesi Sedang Dibuka</span>
                        </div>
                        <h4 className="text-xl md:text-2xl font-black text-slate-900">
                          Ujian Kompetensi N5 Tahap 1 – Moji, Goi & Bunpou Dasar
                        </h4>
                        <p className="text-xs md:text-sm text-slate-600 leading-relaxed">
                          Ujian terdiri dari 40 butir soal pilihan ganda bahasa Jepang otentik (Moji, Goi, Bunpou, Kanji, dan Dokkai). Waktu pengerjaan 90 menit. Jawaban tersimpan otomatis.
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-500 pt-1">
                          <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-slate-400" /> 90 Menit</span>
                          <span className="flex items-center gap-1.5"><FileText className="w-4 h-4 text-slate-400" /> 40 Butir Soal</span>
                          <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-slate-400" /> KKM 75</span>
                        </div>
                      </div>

                      <div className="flex-shrink-0">
                        <button
                          onClick={() => handleStartExam(examPackets[0])}
                          className="w-full sm:w-auto px-8 py-4 rounded-2xl text-sm md:text-base font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-3 transform hover:-translate-y-0.5"
                        >
                          <Play className="w-5 h-5 fill-current" />
                          <span>Mulai Kerjakan Ujian Sekarang</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Previous Results & Certificates */}
                  <div>
                    <h3 className="text-base font-extrabold text-slate-800 mb-3">
                      Riwayat Kelulusan & Nilai UKOM Sebelumnya
                    </h3>
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                      <table className="w-full text-left text-xs text-slate-600">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                          <tr>
                            <th className="p-3.5">Nama Ujian</th>
                            <th className="p-3.5">Level</th>
                            <th className="p-3.5">Tanggal</th>
                            <th className="p-3.5">Skor Akhir</th>
                            <th className="p-3.5">Status KKM</th>
                            <th className="p-3.5 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          <tr className="hover:bg-slate-50/50">
                            <td className="p-3.5 font-bold text-slate-800">Evaluasi Kosakata & Tata Bahasa Bab 1-5</td>
                            <td className="p-3.5"><span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-bold">N5</span></td>
                            <td className="p-3.5">15 Nov 2026</td>
                            <td className="p-3.5 font-black text-emerald-600 text-sm">92.5</td>
                            <td className="p-3.5"><span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">LULUS</span></td>
                            <td className="p-3.5 text-right">
                              <button
                                onClick={() => Swal.fire('E-Sertifikat', 'Mengunduh sertifikat bukti kelulusan nilai 92.5...', 'info')}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 border border-blue-200 transition-all inline-flex items-center gap-1.5"
                              >
                                <Download className="w-3.5 h-3.5" /> Sertifikat
                              </button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                </div>
              )}

            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: CBT EXAM SIMULATOR / RUANG UJIAN KOMPETENSI                      */}
        {/* ========================================================================= */}
        {
          viewMode === 'cbt_exam' && (
            <div className="space-y-6">

              {/* ── CBT EXAM HEADER BANNER ── */}
              <div className="relative bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white border-b border-blue-800/50 px-4 md:px-8 py-4 shadow-sm">
                <div className="max-w-[1550px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">

                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-blue-200/80 mb-1">
                      <button
                        onClick={handleBackToPortalConfirm}
                        className="hover:text-white transition-colors flex items-center gap-1 font-semibold"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Kembali ke Portal
                      </button>
                      <span>/</span>
                      <span>Ruang Ujian CBT</span>
                      <span>/</span>
                      <span className="text-white font-bold">{activeExam?.rombel || 'N5 Pagi'}</span>
                    </div>

                    <h1 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
                      <span>{activeExam?.title || 'Ujian Kompetensi N5 – Bab 2'}</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-500/30 border border-blue-400/40 text-blue-200">
                        KKM {activeExam?.kkm || 75}
                      </span>
                    </h1>
                  </div>

                  {/* Sisa Waktu Countdown Timer Pill */}
                  <div className="flex items-center gap-3">
                    <div className={`rounded-2xl px-5 py-2.5 flex items-center gap-3 shadow-md border backdrop-blur-md ${timeLeft <= 300
                      ? 'bg-rose-950/80 border-rose-500/60 text-rose-300 animate-pulse'
                      : 'bg-slate-900/80 border-blue-400/30 text-white'
                      }`}>
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${timeLeft <= 300 ? 'bg-rose-800/80 text-rose-200' : 'bg-blue-600/60 text-blue-200'
                        }`}>
                        <Clock className="w-5 h-5 animate-spin-slow" />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold tracking-wider uppercase text-slate-300">
                          Sisa Waktu
                        </div>
                        <div className="text-xl font-black tracking-wider font-mono text-white">
                          {formatTimer(timeLeft)}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handleConfirmSubmit}
                      className="px-5 py-3 rounded-2xl text-xs md:text-sm font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 transition-all"
                    >
                      Selesaikan Ujian
                    </button>
                  </div>

                </div>
              </div>

              {/* ── CBT BODY CONTAINER ── */}
              <div className="max-w-[1550px] mx-auto px-4 md:px-8 space-y-6">

                {/* Progress Pengerjaan Bar */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
                    <span className="flex items-center gap-2">
                      <span>Progress Lembar Jawaban:</span>
                      <span className="text-blue-600 font-black">{answeredCount} dari {totalExamQuestions} Soal Terjawab</span>
                    </span>
                    <span className="text-emerald-600 font-mono font-black">{progressPercent}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* 2-Column CBT Exam Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                  {/* ── LEFT COLUMN: DAFTAR NOMOR SOAL (4 COLS) ── */}
                  <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-sm font-extrabold text-slate-800">
                        Navigasi Soal ({totalExamQuestions})
                      </h2>
                      <span className="text-[11px] font-semibold text-slate-400">
                        Standar JLPT
                      </span>
                    </div>

                    {/* Legend Warna */}
                    <div className="space-y-1.5 mb-5 pb-4 border-b border-slate-100 text-xs text-slate-600">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                        <span>Sudah Dijawab ({answeredCount})</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full bg-blue-600"></span>
                        <span>Sedang Aktif (#{currentQuestion})</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full bg-amber-500"></span>
                        <span>Ditandai Ragu-ragu ({Object.values(flagged).filter(Boolean).length})</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full border-2 border-slate-300 bg-white"></span>
                        <span>Belum Dijawab ({totalExamQuestions - answeredCount})</span>
                      </div>
                    </div>

                    {/* Numbers Grid (5 cols) */}
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: totalExamQuestions }, (_, idx) => {
                        const num = idx + 1;
                        const isCurrent = currentQuestion === num;
                        const isAnswered = !!answers[num];
                        const isFlagged = !!flagged[num];

                        let btnStyle = 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50';
                        if (isCurrent) {
                          btnStyle = 'bg-blue-600 text-white shadow-md shadow-blue-500/30 ring-2 ring-blue-300 font-black';
                        } else if (isFlagged) {
                          btnStyle = 'bg-amber-500 text-white font-bold';
                        } else if (isAnswered) {
                          btnStyle = 'bg-emerald-500 text-white hover:bg-emerald-600 font-bold';
                        }

                        return (
                          <button
                            key={num}
                            onClick={() => setCurrentQuestion(num)}
                            className={`relative h-10 rounded-xl text-xs font-bold flex items-center justify-center transition-all ${btnStyle}`}
                          >
                            <span>{num}</span>
                            {/* Flag pin indicator */}
                            {isFlagged && (
                              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full ring-2 ring-white"></span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Actions below number grid */}
                    <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                      <button
                        onClick={handleToggleFlag}
                        className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${flagged[currentQuestion]
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-amber-50/70 text-amber-700 border border-amber-200 hover:bg-amber-100'
                          }`}
                      >
                        <Flag className="w-3.5 h-3.5 fill-current" />
                        <span>{flagged[currentQuestion] ? 'Batalkan Ragu-ragu' : 'Tandai Ragu-ragu'}</span>
                      </button>

                      <button
                        onClick={handleClearAnswer}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold bg-rose-50/70 text-rose-600 border border-rose-200 hover:bg-rose-100 transition-all"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Hapus Pilihan Jawaban</span>
                      </button>
                    </div>

                  </div>

                  {/* ── RIGHT COLUMN: ACTIVE QUESTION CARD (8 COLS) ── */}
                  <div className="lg:col-span-8 xl:col-span-9 space-y-6">

                    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 md:p-8">

                      {/* Question Header Bar */}
                      <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-extrabold text-slate-800">
                            Soal Nomor {currentQuestion} dari {totalExamQuestions}
                          </span>
                          <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {currentQData.category}
                          </span>
                        </div>

                        <button
                          onClick={handleToggleFlag}
                          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${flagged[currentQuestion]
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                            }`}
                        >
                          <Flag className="w-3.5 h-3.5 fill-current" />
                          <span>Ragu-ragu</span>
                        </button>
                      </div>

                      {/* Question Text */}
                      <div className="mb-6">
                        <h3 className="text-xl md:text-2xl font-bold text-slate-900 leading-relaxed font-sans whitespace-pre-line">
                          {currentQData.question}
                        </h3>
                        {currentQData.translation && (
                          <p className="text-xs md:text-sm text-slate-400 mt-2 italic font-normal">
                            {currentQData.translation}
                          </p>
                        )}
                      </div>

                      {/* Optional Image */}
                      {currentQData.hasImage && (
                        <div className="mb-8 flex justify-center">
                          <div className="bg-slate-50/80 p-4 rounded-3xl border border-slate-200/80 max-w-sm w-full flex items-center justify-center shadow-xs">
                            <img
                              src={currentQData.image}
                              alt="Question illustration"
                              className="max-h-52 w-auto object-contain rounded-2xl drop-shadow-sm transition-transform hover:scale-105 duration-300"
                            />
                          </div>
                        </div>
                      )}

                      {/* Options (A, B, C, D) - Pure Japanese without Translation */}
                      <div className="space-y-3">
                        {currentQData.options.map((option) => {
                          const isSelected = answers[currentQuestion] === option.key;

                          return (
                            <div
                              key={option.key}
                              onClick={() => handleSelectAnswer(option.key)}
                              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-center gap-4 ${isSelected
                                ? 'bg-blue-50/70 border-blue-600 shadow-sm'
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                                }`}
                            >
                              <div className={`w-8 h-8 rounded-xl font-bold text-sm flex items-center justify-center transition-colors ${isSelected
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                                }`}>
                                {option.key}
                              </div>

                              <div className="flex-1">
                                <span className="text-base font-semibold text-slate-800">
                                  {option.text}
                                </span>
                              </div>

                              {isSelected && (
                                <CheckCircle className="w-5 h-5 text-blue-600" />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Navigation Buttons */}
                      <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between gap-4">
                        <button
                          onClick={() => setCurrentQuestion(prev => Math.max(1, prev - 1))}
                          disabled={currentQuestion === 1}
                          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold border border-slate-300 transition-all ${currentQuestion === 1
                            ? 'opacity-40 cursor-not-allowed bg-slate-50 text-slate-400'
                            : 'bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Sebelumnya</span>
                        </button>

                        <div className="flex items-center gap-3">
                          <button
                            onClick={handleConfirmSubmit}
                            className="px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
                          >
                            Kumpulkan Ujian
                          </button>

                          <button
                            onClick={() => setCurrentQuestion(prev => Math.min(totalExamQuestions, prev + 1))}
                            disabled={currentQuestion === totalExamQuestions}
                            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all ${currentQuestion === totalExamQuestions
                              ? 'opacity-40 cursor-not-allowed bg-slate-200 text-slate-400'
                              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20'
                              }`}
                          >
                            <span>Selanjutnya</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                    </div>

                    {/* Instruksi & Autosave Card */}
                    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex flex-col sm:flex-row items-center gap-6">
                      <div className="w-36 h-36 sm:w-40 sm:h-40 flex-shrink-0 rounded-2xl overflow-hidden border border-slate-100 shadow-inner bg-amber-50/30">
                        <img
                          src={examStudentStudyImg}
                          alt="Exam Guidelines"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-base font-extrabold text-slate-800 mb-2 flex items-center gap-2">
                          <BookOpen className="w-5 h-5 text-blue-600" />
                          <span>Tata Tertib Ujian Kompetensi</span>
                        </h4>
                        <ol className="space-y-1 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
                          <li>Pilihlah satu jawaban yang paling tepat dari pilihan A, B, C, atau D.</li>
                          <li>Gunakan fitur <b>Ragu-ragu</b> jika masih belum yakin dengan jawaban yang dipilih.</li>
                          <li>Pastikan seluruh 40 butir soal telah dijawab sebelum waktu hitung mundur berakhir.</li>
                          <li>Skor kelulusan resmi minimal (KKM) adalah 75/100.</li>
                        </ol>
                        <div className="mt-3 flex items-center gap-2 text-[11px] text-emerald-600 font-semibold bg-emerald-50 px-2.5 py-1 rounded-lg w-fit">
                          <Check className="w-3.5 h-3.5" /> Autosave Aktif: Jawaban tersimpan otomatis secara real-time.
                        </div>
                      </div>
                    </div>

                  </div>

                </div>

              </div>

            </div>
          )
        }

        {/* ========================================================================= */}
        {/* MODAL 1: REKAP HASIL NILAI SISWA (GRADEBOOK MODAL)                       */}
        {/* ========================================================================= */}
        {
          showGradebookModal && selectedGradebookExam && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

                {/* Modal Header */}
                <div className="p-5 md:p-6 bg-slate-900 text-white flex items-center justify-between">
                  <div>
                    <div className="text-xs text-blue-300 font-semibold flex items-center gap-1.5">
                      <span>Gradebook & Rekap Kelulusan</span>
                      <span>•</span>
                      <span>Rombel {selectedGradebookExam.rombel}</span>
                    </div>
                    <h3 className="text-lg md:text-xl font-black mt-1 text-white">
                      {selectedGradebookExam.title}
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowGradebookModal(false)}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Summary KPI */}
                <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 block font-semibold">Total Peserta:</span>
                    <span className="text-sm font-extrabold text-slate-800">{gradebookStudents.length} Siswa</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">Lulus KKM (&ge;{selectedGradebookExam?.kkm || 75}):</span>
                    <span className="text-sm font-extrabold text-emerald-600">
                      {gradebookStudents.filter(s => s.status === 'LULUS').length} Siswa ({gradebookStudents.length > 0 ? Math.round((gradebookStudents.filter(s => s.status === 'LULUS').length / gradebookStudents.length) * 100) : 0}%)
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">Perlu Remedial:</span>
                    <span className="text-sm font-extrabold text-rose-600">
                      {gradebookStudents.filter(s => s.status === 'REMEDIAL').length} Siswa
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">Rata-rata Skor:</span>
                    <span className="text-sm font-extrabold text-blue-600">
                      {gradebookStudents.length > 0
                        ? (gradebookStudents.reduce((acc, curr) => acc + curr.totalScore, 0) / gradebookStudents.length).toFixed(1)
                        : '0.0'} / 100
                    </span>
                  </div>
                </div>

                {/* Modal Table Content */}
                <div className="p-4 md:p-6 overflow-y-auto flex-1">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-3">No</th>
                        <th className="p-3">Nama Siswa</th>
                        <th className="p-3">Moji (/25)</th>
                        <th className="p-3">Bunpou (/25)</th>
                        <th className="p-3">Kanji (/25)</th>
                        <th className="p-3">Dokkai (/25)</th>
                        <th className="p-3">Total Skor</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {gradebookStudents.map((st, i) => (
                        <tr key={st.id} className="hover:bg-slate-50/70">
                          <td className="p-3 font-semibold text-slate-400">{i + 1}</td>
                          <td className="p-3 font-extrabold text-slate-800">
                            {st.name}
                            <span className="block text-[10px] text-slate-400 font-normal">{st.nik}</span>
                          </td>
                          <td className="p-3 font-medium text-slate-700">{st.mojiScore}</td>
                          <td className="p-3 font-medium text-slate-700">{st.bunpouScore}</td>
                          <td className="p-3 font-medium text-slate-700">{st.kanjiScore}</td>
                          <td className="p-3 font-medium text-slate-700">{st.dokkaiScore}</td>
                          <td className="p-3 font-black text-sm text-slate-900">{st.totalScore}</td>
                          <td className="p-3">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${st.status === 'LULUS'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-100 text-rose-800 border border-rose-200'
                              }`}>
                              {st.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Modal Footer */}
                <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                  <button
                    onClick={() => {
                      Swal.fire('Cetak Berita Acara', 'Mencetak dokumen berita acara resmi kelulusan...', 'info');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition-all flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4 text-slate-500" />
                    <span>Cetak Berita Acara</span>
                  </button>

                  <button
                    onClick={() => setShowGradebookModal(false)}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all"
                  >
                    Tutup Rekap
                  </button>
                </div>

              </div>
            </div>
          )
        }

        {/* ========================================================================= */}
        {/* MODAL 2: JADWALKAN / ATUR SOAL PAKET UKOM                                */}
        {/* ========================================================================= */}
        {
          showCreateModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-3xl max-w-3xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">

                <div className="p-5 bg-slate-900 text-white flex items-center justify-between shrink-0">
                  <div>
                    <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                      {editingPacketId ? <Edit3 className="w-4 h-4 text-blue-400" /> : <Plus className="w-4 h-4 text-blue-400" />}
                      <span>{editingPacketId ? 'Edit Jadwal & Pilih Soal UKOM' : 'Jadwalkan Paket UKOM Baru'}</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Atur rombel, jadwal CBT, KKM, serta pilih langsung butir soal yang akan diujikan ke siswa.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setShowCreateModal(false); setEditingPacketId(null); }}
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleCreateUkomSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Judul Ujian Kompetensi
                    </label>
                    <input
                      type="text"
                      required
                      value={newUkomData.title}
                      onChange={(e) => setNewUkomData({ ...newUkomData, title: e.target.value })}
                      placeholder="Contoh: Ujian Kompetensi N5 Tahap 2 – Bab 13 s/d 25"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-slate-700">
                          Target Rombel Kelas Berjalan
                        </label>
                        <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">
                          Data Real Terkoneksi
                        </span>
                      </div>
                      <select
                        value={newUkomData.rombel}
                        onChange={(e) => {
                          const selectedName = e.target.value;
                          const matchedClass = realClasses.find(c => c.name === selectedName);
                          const autoLevel = matchedClass?.level || (selectedName.includes('N5') ? 'N5' : selectedName.includes('N4') ? 'N4' : selectedName.includes('N3') ? 'N3' : 'Mensetsu');
                          setNewUkomData(prev => ({
                            ...prev,
                            rombel: selectedName,
                            level: autoLevel,
                            title: prev.title ? prev.title : `Ujian Kompetensi ${autoLevel} – ${selectedName}`
                          }));
                        }}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        {realClasses.map((cls) => (
                          <option key={cls.id} value={cls.name}>
                            {cls.name} ({cls.batch ? `${cls.batch} • ` : ''}{cls.studentCount || cls.enrolled_students_count || 0} Siswa Aktif)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Tingkat Level (Otomatis Sesuai Rombel)
                      </label>
                      <select
                        value={newUkomData.level}
                        onChange={(e) => setNewUkomData({ ...newUkomData, level: e.target.value })}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="N5">JLPT N5 (Dasar 1)</option>
                        <option value="N4">JLPT N4 (Dasar 2 / Kerja)</option>
                        <option value="N3">JLPT N3 (Menengah / Kaigo)</option>
                        <option value="Mensetsu">Persiapan Wawancara / Mensetsu</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Ujian</label>
                      <input
                        type="date"
                        value={newUkomData.date}
                        onChange={(e) => setNewUkomData({ ...newUkomData, date: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Jam Mulai</label>
                      <input
                        type="time"
                        value={newUkomData.timeStart}
                        onChange={(e) => setNewUkomData({ ...newUkomData, timeStart: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Durasi (Menit)</label>
                      <input
                        type="number"
                        min={5}
                        value={newUkomData.duration}
                        onChange={(e) => setNewUkomData({ ...newUkomData, duration: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Passing Grade KKM</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={newUkomData.kkm}
                        onChange={(e) => setNewUkomData({ ...newUkomData, kkm: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {questionSourceMode === 'manual' ? 'Soal Terpilih' : 'Jml Butir Soal'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        disabled={questionSourceMode === 'manual'}
                        value={questionSourceMode === 'manual' ? selectedQuestionUids.length : newUkomData.totalSoal}
                        onChange={(e) => setNewUkomData({ ...newUkomData, totalSoal: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-blue-700 focus:outline-none disabled:bg-blue-50/70"
                      />
                    </div>
                  </div>

                  {/* ── SECTION PEMILIH SOAL ADMIN ── */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-extrabold text-slate-900">
                          Pengaturan & Pemilihan Butir Soal UKOM
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Pilih soal langsung dari Bank Soal / Standar UKOM, tambah soal custom, atau pakai mode otomatis.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setQuestionSourceMode('manual')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${questionSourceMode === 'manual'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                          Pilih Soal Manual ({selectedQuestionUids.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuestionSourceMode('auto')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${questionSourceMode === 'auto'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                          Ambil Otomatis ({newUkomData.totalSoal})
                        </button>
                      </div>
                    </div>

                    {questionSourceMode === 'manual' ? (
                      <>
                        {/* Search, Filter & Quick Pick Controls */}
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative flex-1 min-w-[180px]">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={questionSearch}
                              onChange={(e) => setQuestionSearch(e.target.value)}
                              placeholder="Cari kata kunci soal atau arti..."
                              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:border-blue-400"
                            />
                          </div>
                          <select
                            value={questionCategoryFilter}
                            onChange={(e) => setQuestionCategoryFilter(e.target.value)}
                            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
                          >
                            {questionCategories.map(cat => (
                              <option key={cat} value={cat}>
                                {cat === 'ALL' ? 'Semua Kategori' : cat}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setSelectedQuestionUids(filteredQuestionPool.map(q => q.uid))}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 cursor-pointer"
                          >
                            Pilih Semua ({filteredQuestionPool.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedQuestionUids(allQuestionPool.slice(0, 20).map(q => q.uid))}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 cursor-pointer"
                          >
                            Ambil 20
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedQuestionUids([])}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 cursor-pointer"
                          >
                            Kosongkan
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowCustomQuestionForm(v => !v)}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" /> Buat Soal Custom
                          </button>
                        </div>

                        {/* Inline Form Buat Soal Custom */}
                        {showCustomQuestionForm && (
                          <div className="p-3.5 bg-white rounded-2xl border border-indigo-200 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-extrabold text-indigo-800">Tambah Soal Baru ke Paket UKOM Ini</span>
                              <button
                                type="button"
                                onClick={() => setShowCustomQuestionForm(false)}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={customQDraft.category}
                                onChange={(e) => setCustomQDraft({ ...customQDraft, category: e.target.value })}
                                placeholder="Kategori (mis. Bunpou / Kanji)"
                                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                              />
                              <input
                                type="text"
                                value={customQDraft.translation}
                                onChange={(e) => setCustomQDraft({ ...customQDraft, translation: e.target.value })}
                                placeholder="Terjemahan / Petunjuk (opsional)"
                                className="sm:col-span-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={customQDraft.question}
                              onChange={(e) => setCustomQDraft({ ...customQDraft, question: e.target.value })}
                              placeholder="Tulis pertanyaan soal ujian di sini..."
                              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                            />
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              <input
                                type="text"
                                value={customQDraft.optA}
                                onChange={(e) => setCustomQDraft({ ...customQDraft, optA: e.target.value })}
                                placeholder="Opsi A (wajib)"
                                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                              />
                              <input
                                type="text"
                                value={customQDraft.optB}
                                onChange={(e) => setCustomQDraft({ ...customQDraft, optB: e.target.value })}
                                placeholder="Opsi B (wajib)"
                                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                              />
                              <input
                                type="text"
                                value={customQDraft.optC}
                                onChange={(e) => setCustomQDraft({ ...customQDraft, optC: e.target.value })}
                                placeholder="Opsi C"
                                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                              />
                              <input
                                type="text"
                                value={customQDraft.optD}
                                onChange={(e) => setCustomQDraft({ ...customQDraft, optD: e.target.value })}
                                placeholder="Opsi D"
                                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                              />
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-bold text-slate-600">Kunci Jawaban:</span>
                                {['A', 'B', 'C', 'D'].map(k => (
                                  <button
                                    key={k}
                                    type="button"
                                    onClick={() => setCustomQDraft({ ...customQDraft, correct: k })}
                                    className={`w-7 h-7 rounded-lg font-bold cursor-pointer ${customQDraft.correct === k
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                      }`}
                                  >
                                    {k}
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={handleAddCustomQuestion}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                              >
                                + Masukkan ke Daftar Soal
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Daftar Checkbox Butir Soal */}
                        <div className="max-h-60 overflow-y-auto bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                          {filteredQuestionPool.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-400">
                              Tidak ada soal yang cocok dengan pencarian Anda.
                            </div>
                          ) : (
                            filteredQuestionPool.map((q, idx) => {
                              const isChecked = selectedQuestionUids.includes(q.uid);
                              return (
                                <label
                                  key={q.uid}
                                  className={`flex items-start gap-3 p-3 cursor-pointer transition-colors ${isChecked ? 'bg-blue-50/60 hover:bg-blue-50' : 'hover:bg-slate-50'
                                    }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handleToggleQuestionUid(q.uid)}
                                    className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                      <span className="text-[10px] font-black text-slate-400">#{idx + 1}</span>
                                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                        {q.category}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                                        {q.sourceLabel}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                        Kunci: {q.correct}
                                      </span>
                                    </div>
                                    <p className="text-xs font-bold text-slate-800 leading-snug">{q.question}</p>
                                    {q.translation && (
                                      <p className="text-[11px] text-slate-500 mt-0.5">{q.translation}</p>
                                    )}
                                  </div>
                                </label>
                              );
                            })
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="p-4 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-slate-600">
                          <span className="font-bold text-slate-800 block">Mode Otomatis Aktif</span>
                          Sistem akan mengambil <span className="font-bold text-blue-600">{Math.min(Number(newUkomData.totalSoal) || 40, allQuestionPool.length)} butir soal</span> teratas dari pool Bank Soal &amp; Standar UKOM ({allQuestionPool.length} soal tersedia).
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCreateModal(false);
                            navigate('/lms/quiz/generate?target=ukom');
                          }}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 cursor-pointer"
                        >
                          Generate dari Materi &rarr;
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => { setShowCreateModal(false); setEditingPacketId(null); }}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all cursor-pointer"
                    >
                      {editingPacketId ? 'Simpan Perubahan Soal & Jadwal' : 'Simpan & Terbitkan Jadwal'}
                    </button>
                  </div>

                </form>

              </div>
            </div>
          )
        }

      </div >
    </Layout >
  );
}
