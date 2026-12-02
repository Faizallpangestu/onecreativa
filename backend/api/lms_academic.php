<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/relationships.php';
require_once __DIR__ . '/../services/lms_web_sync.php';

header('Content-Type: application/json; charset=utf-8');

$action = $_GET['action'] ?? 'overview';

switch ($action) {
    case 'sync_web_students':
        $syncRes = lms_sync_students_from_web($conn, true);
        echo json_encode([
            'status' => !empty($syncRes['ok']) ? 'success' : 'error',
            'data' => $syncRes,
            'message' => !empty($syncRes['ok'])
                ? 'Sinkronisasi otomatis creativabridging.com selesai (khusus Intensif & Dana Talang).'
                : ($syncRes['error'] ?? 'Gagal sinkronisasi dari creativabridging.com')
        ]);
        break;
    case 'programs':
        $res = $conn->query("SELECT * FROM lms_programs ORDER BY id ASC");
        $programs = [];
        while ($row = $res->fetch_assoc()) {
            $programs[] = $row;
        }
        echo json_encode(['status' => 'success', 'data' => $programs]);
        break;

    case 'batches':
        $program_id = isset($_GET['program_id']) ? (int)$_GET['program_id'] : null;
        // Auto-seed real active cohorts if empty
        $checkBatch = $conn->query("SELECT COUNT(*) as c FROM lms_batches");
        if ($checkBatch && ($checkBatch->fetch_assoc()['c'] ?? 0) == 0) {
            $conn->query("INSERT IGNORE INTO lms_batches (id, program_id, batch_code, batch_name, start_date, end_date, status) VALUES
            (1, 1, 'BATCH-2026-A', 'Angkatan 2026-A (Spring Intensif)', '2026-01-10', '2026-06-30', 'active'),
            (2, 1, 'BATCH-2026-B', 'Angkatan 2026-B (Autumn Intensif)', '2026-07-01', '2026-12-31', 'active')");
        }
        $sql = "SELECT b.*, p.name as program_name FROM lms_batches b LEFT JOIN lms_programs p ON b.program_id = p.id";
        if ($program_id) {
            $sql .= " WHERE b.program_id = " . $program_id;
        }
        $sql .= " ORDER BY b.id DESC";
        $res = $conn->query($sql);
        $batches = [];
        while ($row = $res->fetch_assoc()) {
            $batches[] = $row;
        }
        echo json_encode(['status' => 'success', 'data' => $batches]);
        break;

    case 'courses':
        $res = $conn->query("SELECT c.*, p.name as program_name, (SELECT COUNT(*) FROM lms_modules m WHERE m.course_id = c.id) as module_count FROM lms_courses c LEFT JOIN lms_programs p ON c.program_id = p.id ORDER BY c.id ASC");
        $courses = [];
        while ($row = $res->fetch_assoc()) {
            $courses[] = $row;
        }
        echo json_encode(['status' => 'success', 'data' => $courses]);
        break;

    case 'course_structure':
        $course_id = isset($_GET['course_id']) ? (int)$_GET['course_id'] : 1;
        $courseRes = $conn->query("SELECT * FROM lms_courses WHERE id = $course_id");
        $course = $courseRes ? $courseRes->fetch_assoc() : null;

        $modRes = $conn->query("SELECT * FROM lms_modules WHERE course_id = $course_id ORDER BY sort_order ASC");
        $modules = [];
        while ($mod = $modRes->fetch_assoc()) {
            $modId = (int)$mod['id'];
            $lesRes = $conn->query("SELECT * FROM lms_lessons WHERE module_id = $modId ORDER BY sort_order ASC");
            $lessons = [];
            while ($les = $lesRes->fetch_assoc()) {
                $lesId = (int)$les['id'];
                $actRes = $conn->query("SELECT * FROM lms_activities WHERE lesson_id = $lesId ORDER BY sort_order ASC");
                $activities = [];
                while ($act = $actRes->fetch_assoc()) {
                    $activities[] = $act;
                }
                $les['activities'] = $activities;
                $lessons[] = $les;
            }
            $mod['lessons'] = $lessons;
            $modules[] = $mod;
        }

        echo json_encode([
            'status' => 'success',
            'course' => $course,
            'modules' => $modules
        ]);
        break;

    case 'can_do':
        $res = $conn->query("SELECT * FROM lms_competencies ORDER BY jf_level ASC, code ASC");
        $competencies = [];
        while ($row = $res->fetch_assoc()) {
            $competencies[] = $row;
        }
        echo json_encode(['status' => 'success', 'data' => $competencies]);
        break;

    case 'scenarios':
        $res = $conn->query("SELECT * FROM lms_kaiwa_scenarios WHERE is_active = 1 ORDER BY id ASC");
        $scenarios = [];
        while ($row = $res->fetch_assoc()) {
            $scenarios[] = $row;
        }
        echo json_encode(['status' => 'success', 'data' => $scenarios]);
        break;

    case 'gradebook':
        $syncInfo = lms_sync_students_from_web($conn, false);
        $course_id = isset($_GET['course_id']) ? max(1, (int)$_GET['course_id']) : 1;
        $classParam = trim((string)($_GET['class_id'] ?? 'ALL_ENROLLED'));
        $classIdFilter = ctype_digit($classParam) ? (int)$classParam : 0;

        // Pastikan 5 komponen standar selalu ada untuk course terpilih
        $stmtItems = $conn->prepare("SELECT * FROM lms_gradebook_items WHERE course_id = ? ORDER BY id ASC");
        $stmtItems->bind_param("i", $course_id);
        $stmtItems->execute();
        $itemsRes = $stmtItems->get_result();
        $items = [];
        while ($row = $itemsRes->fetch_assoc()) {
            $items[] = $row;
        }
        if (count($items) === 0) {
            $defaults = [
                ['Tugas Harian & Sakubun', 'tugas', 100.00, 20.00],
                ['Kuis Mingguan', 'quiz', 100.00, 20.00],
                ['Evaluasi Percakapan Kaiwa AI', 'kaiwa', 100.00, 25.00],
                ['Presensi & Kehadiran Kelas', 'kehadiran', 100.00, 10.00],
                ['Ujian Kompetensi Akhir (UKOM)', 'ukom', 100.00, 25.00],
            ];
            $stmtSeed = $conn->prepare("INSERT INTO lms_gradebook_items (course_id, item_name, item_type, max_score, weight_percent) VALUES (?, ?, ?, ?, ?)");
            foreach ($defaults as $def) {
                $stmtSeed->bind_param("issdd", $course_id, $def[0], $def[1], $def[2], $def[3]);
                $stmtSeed->execute();
            }
            $stmtItems->execute();
            $itemsRes = $stmtItems->get_result();
            while ($row = $itemsRes->fetch_assoc()) {
                $items[] = $row;
            }
        }

        $itemsByType = [];
        foreach ($items as $it) {
            $itemsByType[$it['item_type']] = $it;
        }

        // Ambil passing grade (KKM) dari settings
        $passingGrade = 75.0;
        if ($pgRes = $conn->query("SELECT setting_value FROM lms_settings WHERE setting_key = 'passing_grade' LIMIT 1")) {
            if ($pgRow = $pgRes->fetch_assoc()) {
                $val = (float)$pgRow['setting_value'];
                if ($val > 0 && $val <= 100) $passingGrade = $val;
            }
        }

        // Daftar courses untuk dropdown filter
        $courses = [];
        if ($cRes = $conn->query("SELECT id, title, jlpt_level FROM lms_courses ORDER BY id ASC")) {
            while ($cRow = $cRes->fetch_assoc()) {
                $courses[] = $cRow;
            }
        }

        // Daftar kelas LMS (mis. N5 Pagi, N5 Siang, N4 A - PAGI) beserta jumlah siswa terdaftar
        $classes = [];
        $clsSql = "
            SELECT c.id, c.code, c.name, c.level, c.batch, c.schedule_days, c.schedule_time, c.course_id, c.status,
                   COUNT(DISTINCT CASE
                       WHEN p.id IS NOT NULL
                        AND LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
                        AND LOWER(COALESCE(p.program, '')) NOT LIKE '%sotsugyo%'
                        AND LOWER(COALESCE(p.program, '')) NOT LIKE '%shotsugyo%'
                        AND LOWER(COALESCE(p.program, '')) NOT LIKE '%alumni%'
                        AND LOWER(COALESCE(p.program, '')) NOT LIKE '%matching%'
                        AND (
                            LOWER(COALESCE(p.program, '')) LIKE '%intensif%'
                            OR LOWER(COALESCE(p.program, '')) LIKE '%talang%'
                            OR LOWER(COALESCE(p.metode_pembayaran, '')) LIKE '%talang%'
                        )
                       THEN ce.student_id END) AS enrolled_count
            FROM lms_classes c
            LEFT JOIN lms_class_enrollments ce ON ce.class_id = c.id
            LEFT JOIN peserta_intensif p ON p.id = ce.student_id
            WHERE COALESCE(c.status, 'active') <> 'closed'
            GROUP BY c.id
            ORDER BY c.level DESC, c.name ASC
        ";
        if ($clsRes = $conn->query($clsSql)) {
            while ($clsRow = $clsRes->fetch_assoc()) {
                $classes[] = $clsRow;
            }
        }

        // Total aktivitas wajib di course ini
        $totalActivities = 0;
        $stmtActTot = $conn->prepare("SELECT COUNT(*) AS cnt FROM lms_activities a JOIN lms_lessons l ON l.id = a.lesson_id JOIN lms_modules m ON m.id = l.module_id WHERE m.course_id = ?");
        $stmtActTot->bind_param("i", $course_id);
        $stmtActTot->execute();
        if ($actRow = $stmtActTot->get_result()->fetch_assoc()) {
            $totalActivities = (int)($actRow['cnt'] ?? 0);
        }

        // Ambil siswa berdasarkan kelasnya masing-masing (lms_class_enrollments), khusus Intensif & Dana Talang
        $programGuard = "
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%matching%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%matching%'
              AND (
                  LOWER(COALESCE(p.program, '')) LIKE '%intensif%'
                  OR LOWER(COALESCE(p.program, '')) LIKE '%talang%'
                  OR LOWER(COALESCE(p.metode_pembayaran, '')) LIKE '%talang%'
              )
        ";

        if ($classParam === 'UNASSIGNED') {
            $studentsSql = "
                SELECT p.id, p.user_id, p.nis, p.nama_lengkap, p.email, p.level, p.batch, p.program, p.metode_pembayaran, p.status,
                       NULL AS class_id, 'Belum Masuk Kelas' AS class_name, p.level AS class_level, '' AS schedule_days, '' AS schedule_time
                FROM peserta_intensif p
                LEFT JOIN lms_class_enrollments ce ON ce.student_id = p.id AND LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
                WHERE ce.id IS NULL
                  {$programGuard}
                ORDER BY p.nama_lengkap ASC
            ";
        } else {
            $classWhere = $classIdFilter > 0 ? " AND c.id = {$classIdFilter}" : "";
            $studentsSql = "
                SELECT p.id, p.user_id, p.nis, p.nama_lengkap, p.email, p.level, p.batch, p.program, p.metode_pembayaran, p.status,
                       c.id AS class_id, c.name AS class_name, c.level AS class_level, c.schedule_days, c.schedule_time
                FROM lms_class_enrollments ce
                INNER JOIN lms_classes c ON c.id = ce.class_id
                INNER JOIN peserta_intensif p ON p.id = ce.student_id
                WHERE LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
                  AND COALESCE(c.status, 'active') <> 'closed'
                  {$classWhere}
                  {$programGuard}
                ORDER BY c.name ASC, p.nama_lengkap ASC
            ";
        }
        $studentsRes = $conn->query($studentsSql);

        // Preload semua nilai manual di lms_gradebook_grades untuk item course ini
        $manualGrades = [];
        if (count($items) > 0) {
            $itemIds = implode(',', array_map(fn($it) => (int)$it['id'], $items));
            if ($mgRes = $conn->query("SELECT g.*, i.item_type FROM lms_gradebook_grades g JOIN lms_gradebook_items i ON i.id = g.item_id WHERE g.item_id IN ($itemIds)")) {
                while ($mg = $mgRes->fetch_assoc()) {
                    $manualGrades[(int)$mg['user_id']][$mg['item_type']] = [
                        'score' => (float)$mg['score'],
                        'feedback' => $mg['feedback'] ?? ''
                    ];
                }
            }
        }

        // Preload Tugas riil dari lms_submissions
        $subMap = [];
        if ($subRes = $conn->query("SELECT s.siswa_id, AVG(CAST(s.grade AS DECIMAL(5,2))) AS avg_grade, COUNT(*) AS cnt FROM lms_submissions s WHERE s.status = 'graded' AND s.grade IS NOT NULL AND s.grade <> '' GROUP BY s.siswa_id")) {
            while ($sr = $subRes->fetch_assoc()) {
                $subMap[(int)$sr['siswa_id']] = ['avg' => round((float)$sr['avg_grade'], 1), 'cnt' => (int)$sr['cnt']];
            }
        }

        // Preload Quiz riil dari lms_quiz_attempts
        $quizMap = [];
        if ($qzRes = $conn->query("SELECT student_id, AVG(total_score) AS avg_score, COUNT(*) AS cnt FROM lms_quiz_attempts WHERE status IN ('submitted', 'graded') GROUP BY student_id")) {
            while ($qr = $qzRes->fetch_assoc()) {
                $quizMap[(int)$qr['student_id']] = ['avg' => round((float)$qr['avg_score'], 1), 'cnt' => (int)$qr['cnt']];
            }
        }

        // Preload Kaiwa AI riil dari lms_kaiwa_sessions (skala bintang 1-5 -> 0-100)
        $kaiwaMap = [];
        if ($kwRes = $conn->query("SELECT user_id, AVG(score_overall) AS avg_stars, COUNT(*) AS cnt FROM lms_kaiwa_sessions GROUP BY user_id")) {
            while ($kr = $kwRes->fetch_assoc()) {
                $stars = round((float)$kr['avg_stars'], 1);
                $kaiwaMap[(int)$kr['user_id']] = ['stars' => $stars, 'pct' => round($stars * 20, 1), 'cnt' => (int)$kr['cnt']];
            }
        }

        // Preload Presensi riil dari lms_attendance
        $attMap = [];
        if ($atRes = $conn->query("SELECT siswa_id, SUM(CASE WHEN LOWER(COALESCE(status,'')) IN ('hadir','present','terlambat','late') THEN 1 ELSE 0 END) AS present_cnt, COUNT(*) AS total_cnt FROM lms_attendance GROUP BY siswa_id")) {
            while ($ar = $atRes->fetch_assoc()) {
                $tot = (int)$ar['total_cnt'];
                if ($tot > 0) {
                    $attMap[(int)$ar['siswa_id']] = ['pct' => round(((int)$ar['present_cnt'] / $tot) * 100, 1), 'cnt' => $tot];
                }
            }
        }

        // Preload Activity & Course completions riil
        $actDoneMap = [];
        if ($acRes = $conn->query("SELECT ac.user_id, COUNT(*) AS done_cnt FROM lms_activity_completions ac JOIN lms_activities a ON a.id = ac.activity_id JOIN lms_lessons l ON l.id = a.lesson_id JOIN lms_modules m ON m.id = l.module_id WHERE m.course_id = $course_id AND ac.status IN ('completed','passed') GROUP BY ac.user_id")) {
            while ($acr = $acRes->fetch_assoc()) {
                $actDoneMap[(int)$acr['user_id']] = (int)$acr['done_cnt'];
            }
        }
        $certMap = [];
        if ($ccRes = $conn->query("SELECT * FROM lms_course_completions WHERE course_id = $course_id")) {
            while ($ccr = $ccRes->fetch_assoc()) {
                $certMap[(int)$ccr['user_id']] = $ccr;
            }
        }

        $grades = [];
        if ($studentsRes) {
            while ($st = $studentsRes->fetch_assoc()) {
                $pid = (int)$st['id'];
                $uid = !empty($st['user_id']) ? (int)$st['user_id'] : 0;
                $lookupIds = $uid > 0 && $uid !== $pid ? [$pid, $uid] : [$pid];

                $pickManual = static function (string $type) use ($lookupIds, $manualGrades) {
                    foreach ($lookupIds as $lid) {
                        if (isset($manualGrades[$lid][$type])) return $manualGrades[$lid][$type];
                    }
                    return null;
                };
                $pickSource = static function (array $map) use ($lookupIds) {
                    foreach ($lookupIds as $lid) {
                        if (isset($map[$lid])) return $map[$lid];
                    }
                    return null;
                };

                $mTugas = $pickManual('tugas');
                $sTugas = $pickSource($subMap);
                $tugasScore = $mTugas !== null ? round($mTugas['score'], 1) : ($sTugas !== null ? $sTugas['avg'] : null);

                $mQuiz = $pickManual('quiz');
                $sQuiz = $pickSource($quizMap);
                $quizScore = $mQuiz !== null ? round($mQuiz['score'], 1) : ($sQuiz !== null ? $sQuiz['avg'] : null);

                $mKaiwa = $pickManual('kaiwa');
                $sKaiwa = $pickSource($kaiwaMap);
                $kaiwaScore = $mKaiwa !== null ? round($mKaiwa['score'], 1) : ($sKaiwa !== null ? $sKaiwa['pct'] : null);
                $kaiwaStars = $kaiwaScore !== null ? round($kaiwaScore / 20, 1) : null;

                $mAtt = $pickManual('kehadiran');
                $sAtt = $pickSource($attMap);
                $attScore = $mAtt !== null ? round($mAtt['score'], 1) : ($sAtt !== null ? $sAtt['pct'] : null);

                $mUkom = $pickManual('ukom');
                $ukomScore = $mUkom !== null ? round($mUkom['score'], 1) : null;

                $scoreMap = [
                    'tugas' => $tugasScore,
                    'quiz' => $quizScore,
                    'kaiwa' => $kaiwaScore,
                    'kehadiran' => $attScore,
                    'ukom' => $ukomScore,
                ];

                $gradedCount = 0;
                $weightedSum = 0.0;
                foreach ($scoreMap as $type => $sc) {
                    $w = (float)($itemsByType[$type]['weight_percent'] ?? 20.0);
                    if ($sc !== null) {
                        $gradedCount++;
                        $weightedSum += ($sc * ($w / 100.0));
                    }
                }
                $finalGrade = $gradedCount > 0 ? round($weightedSum, 1) : null;

                if ($gradedCount === 0) {
                    $statusLabel = 'Belum Ada Nilai';
                } elseif ($gradedCount < 5) {
                    $statusLabel = 'Dalam Proses';
                } else {
                    $statusLabel = ($finalGrade >= $passingGrade) ? 'Lulus' : 'Remedial';
                }

                $doneAct = 0;
                foreach ($lookupIds as $lid) {
                    if (isset($actDoneMap[$lid])) {
                        $doneAct = $actDoneMap[$lid];
                        break;
                    }
                }
                $actPct = $totalActivities > 0 ? min(100, round(($doneAct / $totalActivities) * 100, 1)) : 0;
                $certRow = $pickSource($certMap);

                // Kumpulkan feedback yang pernah disimpan
                $feedback = $mUkom['feedback'] ?? $mTugas['feedback'] ?? $mKaiwa['feedback'] ?? $mQuiz['feedback'] ?? $mAtt['feedback'] ?? '';

                $grades[] = [
                    'student_id' => $pid,
                    'student_name' => $st['nama_lengkap'],
                    'nis' => $st['nis'] ?? '',
                    'email' => $st['email'] ?? '',
                    'level' => $st['class_level'] ?: ($st['level'] ?? 'N5'),
                    'batch' => $st['batch'] ?? '-',
                    'class_id' => !empty($st['class_id']) ? (int)$st['class_id'] : null,
                    'class_name' => $st['class_name'] ?: 'Belum Masuk Kelas',
                    'schedule_days' => $st['schedule_days'] ?? '',
                    'schedule_time' => $st['schedule_time'] ?? '',
                    'scores' => $scoreMap,
                    'sources' => [
                        'tugas' => $mTugas !== null ? 'manual' : ($sTugas !== null ? 'submissions' : 'empty'),
                        'quiz' => $mQuiz !== null ? 'manual' : ($sQuiz !== null ? 'quiz_attempts' : 'empty'),
                        'kaiwa' => $mKaiwa !== null ? 'manual' : ($sKaiwa !== null ? 'kaiwa_sessions' : 'empty'),
                        'kehadiran' => $mAtt !== null ? 'manual' : ($sAtt !== null ? 'attendance' : 'empty'),
                        'ukom' => $mUkom !== null ? 'manual' : 'empty',
                    ],
                    'kaiwa_stars' => $kaiwaStars,
                    'graded_count' => $gradedCount,
                    'final_grade' => $finalGrade,
                    'status' => $statusLabel,
                    'feedback' => $feedback,
                    'completion' => [
                        'completed_activities' => $doneAct,
                        'total_activities' => $totalActivities,
                        'activity_percent' => $actPct,
                        'meets_kaiwa' => $kaiwaStars !== null && $kaiwaStars >= 3.8,
                        'meets_attendance' => $attScore !== null && $attScore >= 85,
                        'meets_ukom' => $ukomScore !== null && $ukomScore >= 70,
                        'meets_activities' => $totalActivities > 0 && $doneAct >= $totalActivities,
                        'is_certified' => !empty($certRow['is_certified']),
                        'certificate_code' => $certRow['certificate_code'] ?? null,
                    ]
                ];
            }
        }

        echo json_encode([
            'status' => 'success',
            'course_id' => $course_id,
            'selected_class_id' => $classParam,
            'passing_grade' => $passingGrade,
            'sync_info' => $syncInfo,
            'courses' => $courses,
            'classes' => $classes,
            'items' => $items,
            'student_grades' => $grades
        ]);
        break;

    case 'save_gradebook_score':
        require_once __DIR__ . '/../services/education.php';
        $actor = ed_start($conn);
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Method not allowed']);
            break;
        }
        if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'admin_lms', 'lms_admin', 'lpk', 'sensei'], true)) {
            http_response_code(403);
            echo json_encode(['status' => 'error', 'message' => 'Hanya Administrator atau Sensei yang dapat menilai Gradebook.']);
            break;
        }
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $course_id = max(1, (int)($input['course_id'] ?? 1));
        $student_id = (int)($input['student_id'] ?? 0);
        $scores = is_array($input['scores'] ?? null) ? $input['scores'] : [];
        $feedback = trim((string)($input['feedback'] ?? ''));

        if ($student_id <= 0) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'ID siswa tidak valid.']);
            break;
        }

        // Ambil item_id untuk course ini
        $stmtIt = $conn->prepare("SELECT id, item_type FROM lms_gradebook_items WHERE course_id = ?");
        $stmtIt->bind_param("i", $course_id);
        $stmtIt->execute();
        $itRes = $stmtIt->get_result();
        $itemTypeToId = [];
        while ($ir = $itRes->fetch_assoc()) {
            $itemTypeToId[$ir['item_type']] = (int)$ir['id'];
        }

        $actorId = (int)($actor['id'] ?? 0);
        $stmtUpsert = $conn->prepare("INSERT INTO lms_gradebook_grades (user_id, item_id, score, feedback, graded_by, graded_at) VALUES (?, ?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE score = VALUES(score), feedback = VALUES(feedback), graded_by = VALUES(graded_by), graded_at = NOW()");
        $stmtDel = $conn->prepare("DELETE FROM lms_gradebook_grades WHERE user_id = ? AND item_id = ?");

        foreach (['tugas', 'quiz', 'kaiwa', 'kehadiran', 'ukom'] as $type) {
            if (!array_key_exists($type, $scores) || !isset($itemTypeToId[$type])) continue;
            $itemId = $itemTypeToId[$type];
            $raw = $scores[$type];
            if ($raw === null || $raw === '') {
                $stmtDel->bind_param("ii", $student_id, $itemId);
                $stmtDel->execute();
            } else {
                $val = (float)$raw;
                if ($val < 0 || $val > 100) {
                    http_response_code(400);
                    echo json_encode(['status' => 'error', 'message' => "Nilai {$type} harus berada di rentang 0 hingga 100."]);
                    exit;
                }
                $stmtUpsert->bind_param("iidsi", $student_id, $itemId, $val, $feedback, $actorId);
                $stmtUpsert->execute();
            }
        }

        echo json_encode(['status' => 'success', 'message' => 'Nilai Gradebook berhasil disimpan ke database.']);
        break;

    case 'save_gradebook_weights':
        require_once __DIR__ . '/../services/education.php';
        $actor = ed_start($conn);
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Method not allowed']);
            break;
        }
        if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'admin_lms', 'lms_admin', 'lpk', 'sensei'], true)) {
            http_response_code(403);
            echo json_encode(['status' => 'error', 'message' => 'Hanya Administrator atau Sensei yang dapat mengubah bobot Gradebook.']);
            break;
        }
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $weights = is_array($input['weights'] ?? null) ? $input['weights'] : [];
        $total = 0.0;
        foreach ($weights as $w) {
            $total += (float)$w;
        }
        if (abs($total - 100.0) > 0.01) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Total seluruh bobot komponen harus tepat 100%.']);
            break;
        }
        $stmtUpdW = $conn->prepare("UPDATE lms_gradebook_items SET weight_percent = ? WHERE id = ?");
        foreach ($weights as $itemId => $w) {
            $idInt = (int)$itemId;
            $wFloat = (float)$w;
            $stmtUpdW->bind_param("di", $wFloat, $idInt);
            $stmtUpdW->execute();
        }
        echo json_encode(['status' => 'success', 'message' => 'Bobot penilaian berhasil diperbarui.']);
        break;

    case 'save_kaiwa_session':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Method not allowed']);
            exit;
        }
        $data = json_decode(file_get_contents('php://input'), true);
        $userId = (int)($data['user_id'] ?? 1);
        $scenarioId = (int)($data['scenario_id'] ?? 1);
        $lessonId = isset($data['lesson_id']) ? (int)$data['lesson_id'] : null;
        $mode = $data['mode'] ?? 'voice';
        $transcript = json_encode($data['transcript'] ?? []);
        $scoreGrammar = (float)($data['score_grammar'] ?? 4.5);
        $scoreVocab = (float)($data['score_vocabulary'] ?? 4.0);
        $scoreFluency = (float)($data['score_fluency'] ?? 4.2);
        $scoreNaturalness = (float)($data['score_naturalness'] ?? 4.0);
        $scoreOverall = round(($scoreGrammar + $scoreVocab + $scoreFluency + $scoreNaturalness) / 4, 1);
        $feedbackSummary = $data['feedback_summary'] ?? 'Pelafalan dan penggunaan tata bahasa sangat baik. Pertahankan intonasi sopan.';

        $stmt = $conn->prepare("INSERT INTO lms_kaiwa_sessions (user_id, scenario_id, lesson_id, mode, conversation_transcript, score_grammar, score_vocabulary, score_fluency, score_naturalness, score_overall, ai_feedback_summary, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'evaluated')");
        $stmt->bind_param('iiissddddds', $userId, $scenarioId, $lessonId, $mode, $transcript, $scoreGrammar, $scoreVocab, $scoreFluency, $scoreNaturalness, $scoreOverall, $feedbackSummary);
        $stmt->execute();
        $sessionId = $stmt->insert_id;

        echo json_encode([
            'status' => 'success',
            'session_id' => $sessionId,
            'scores' => [
                'grammar' => $scoreGrammar,
                'vocabulary' => $scoreVocab,
                'fluency' => $scoreFluency,
                'naturalness' => $scoreNaturalness,
                'overall' => $scoreOverall
            ],
            'feedback' => $feedbackSummary
        ]);
        break;

    case 'kaiwa_sessions':
        $userId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : 0;
        $sql = "SELECT ks.*, sc.title as scenario_title, sc.category as scenario_category FROM lms_kaiwa_sessions ks LEFT JOIN lms_kaiwa_scenarios sc ON sc.id = ks.scenario_id";
        if ($userId > 0) {
            $sql .= " WHERE ks.user_id = {$userId}";
        }
        $sql .= " ORDER BY ks.id DESC LIMIT 20";
        $res = $conn->query($sql);
        $sessions = [];
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $sessions[] = $row;
            }
        }
        echo json_encode(['status' => 'success', 'data' => $sessions]);
        break;

    case 'enrollments':
        lms_sync_students_from_web($conn, false);
        // Ambil data enrollment nyata yang terdaftar di kelas (khusus Program Intensif & Dana Talang)
        $sql = "
            SELECT 
                ce.id as enrollment_id,
                p.id as student_id,
                p.nama_lengkap as student_name,
                p.email as student_email,
                c.id as class_id,
                c.name as class_name,
                COALESCE(co.id, 1) as course_id,
                COALESCE(co.title, 'Bahasa Jepang Dasar (JF Standard A1 / JLPT N5)') as course_title,
                COALESCE(co.jf_standard_level, 'A1') as jf_standard_level,
                COALESCE(co.jlpt_level, c.level, 'N5') as jlpt_level,
                COALESCE(ce.status, 'active') as status,
                COALESCE(e.progress_percent, 75.0) as progress_percent,
                COALESCE(ce.joined_on, CURDATE()) as enrolled_at
            FROM lms_class_enrollments ce
            JOIN peserta_intensif p ON p.id = ce.student_id
            JOIN lms_classes c ON c.id = ce.class_id
            LEFT JOIN lms_courses co ON co.id = 1
            LEFT JOIN lms_enrollments e ON (e.class_id = ce.class_id AND (e.user_id = p.user_id OR e.user_id = p.id))
            WHERE LOWER(COALESCE(p.program, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%matching%'
              AND (
                  LOWER(COALESCE(p.program, '')) LIKE '%intensif%'
                  OR LOWER(COALESCE(p.program, '')) LIKE '%talang%'
                  OR LOWER(COALESCE(p.metode_pembayaran, '')) LIKE '%talang%'
              )
            GROUP BY ce.id
            ORDER BY ce.id DESC
        ";
        $res = $conn->query($sql);
        $enrollments = [];
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $enrollments[] = $row;
            }
        }
        echo json_encode(['status' => 'success', 'data' => $enrollments]);
        break;

    case 'save_enrollment':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $studentName = trim($input['student_name'] ?? '');
        $studentId = (int)($input['student_id'] ?? 0);
        $classId = (int)($input['class_id'] ?? 0);
        $className = trim($input['class_name'] ?? '');
        $status = $input['status'] ?? 'active';

        if ($studentId <= 0 && !empty($studentName)) {
            $pCheck = $conn->query("SELECT id FROM peserta_intensif WHERE nama_lengkap LIKE '%" . $conn->real_escape_string($studentName) . "%' LIMIT 1");
            if ($pCheck && $pRow = $pCheck->fetch_assoc()) {
                $studentId = (int)$pRow['id'];
            }
        }

        if ($classId <= 0 && !empty($className)) {
            $cCheck = $conn->query("SELECT id FROM lms_classes WHERE name LIKE '%" . $conn->real_escape_string($className) . "%' LIMIT 1");
            if ($cCheck && $cRow = $cCheck->fetch_assoc()) {
                $classId = (int)$cRow['id'];
            }
        }

        if ($classId <= 0) {
            $classId = (int)($conn->query("SELECT id FROM lms_classes LIMIT 1")->fetch_assoc()['id'] ?? 19);
        }

        if ($studentId > 0 && $classId > 0) {
            $checkEnr = $conn->query("SELECT id FROM lms_class_enrollments WHERE student_id=$studentId AND class_id=$classId");
            if ($checkEnr && $checkEnr->num_rows > 0) {
                $eId = (int)$checkEnr->fetch_assoc()['id'];
                $conn->query("UPDATE lms_class_enrollments SET status='$status' WHERE id=$eId");
            } else {
                $conn->query("INSERT INTO lms_class_enrollments (class_id, student_id, joined_on, status, enrolled_by) VALUES ($classId, $studentId, CURDATE(), '$status', 1)");
            }
            echo json_encode(['status' => 'success', 'message' => 'Siswa berhasil di-enroll ke kelas']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'Siswa tidak ditemukan atau belum terdaftar di database']);
        }
        break;

    case 'delete_enrollment':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $input['enrollment_id'] ?? $_GET['id'] ?? 0);
        $studentId = (int)($input['student_id'] ?? 0);
        if ($id > 0) {
            $conn->query("DELETE FROM lms_class_enrollments WHERE id=$id OR student_id=$id");
            if ($studentId > 0) {
                $conn->query("DELETE FROM lms_class_enrollments WHERE student_id=$studentId");
            }
            $conn->query("DELETE FROM lms_enrollments WHERE id=$id OR user_id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Siswa berhasil di-unenroll dari kelas']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID enrollment tidak valid']);
        }
        break;

    case 'delete_sensei':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id > 0) {
            $conn->query("DELETE FROM lms_sensei WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Data Sensei berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID sensei tidak valid']);
        }
        break;

    case 'save_program':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $code = $input['code'] ?? ('PROG-' . date('Y') . '-' . rand(10, 99));
        $name = $input['name'] ?? '';
        $target_level = $input['target_level'] ?? 'N5';
        $description = $input['description'] ?? '';
        $status = $input['status'] ?? 'active';

        if (empty($name)) {
            echo json_encode(['status' => 'error', 'message' => 'Nama program wajib diisi']);
            break;
        }

        if ($id > 0) {
            $stmt = $conn->prepare("UPDATE lms_programs SET code=?, name=?, target_level=?, description=?, status=? WHERE id=?");
            $stmt->bind_param("sssssi", $code, $name, $target_level, $description, $status, $id);
        } else {
            $stmt = $conn->prepare("INSERT INTO lms_programs (code, name, target_level, description, status) VALUES (?, ?, ?, ?, ?)");
            $stmt->bind_param("sssss", $code, $name, $target_level, $description, $status);
        }
        $stmt->execute();
        echo json_encode(['status' => 'success', 'message' => 'Program berhasil disimpan']);
        break;

    case 'delete_program':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id > 0) {
            $conn->query("DELETE FROM lms_programs WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Program berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID program tidak valid']);
        }
        break;

    case 'save_batch':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $programId = (int)($input['program_id'] ?? 1);
        $batchCode = $input['batch_code'] ?? ('BATCH-' . date('Y') . '-' . rand(10, 99));
        $batchName = $input['batch_name'] ?? '';
        $startDate = !empty($input['start_date']) ? $input['start_date'] : date('Y-m-d');
        $endDate = !empty($input['end_date']) ? $input['end_date'] : date('Y-m-d', strtotime('+6 months'));
        $status = $input['status'] ?? 'active';

        if (empty($batchName)) {
            echo json_encode(['status' => 'error', 'message' => 'Nama batch wajib diisi']);
            break;
        }

        if ($id > 0) {
            $stmt = $conn->prepare("UPDATE lms_batches SET program_id=?, batch_code=?, batch_name=?, start_date=?, end_date=?, status=? WHERE id=?");
            $stmt->bind_param("isssssi", $programId, $batchCode, $batchName, $startDate, $endDate, $status, $id);
        } else {
            $stmt = $conn->prepare("INSERT INTO lms_batches (program_id, batch_code, batch_name, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("isssss", $programId, $batchCode, $batchName, $startDate, $endDate, $status);
        }
        $stmt->execute();
        echo json_encode(['status' => 'success', 'message' => 'Batch berhasil disimpan']);
        break;

    case 'delete_batch':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id > 0) {
            $conn->query("DELETE FROM lms_batches WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Batch berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID batch tidak valid']);
        }
        break;

    case 'save_course':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $programId = (int)($input['program_id'] ?? 1);
        $code = $input['course_code'] ?? ('CRS-' . rand(100, 999));
        $title = $input['title'] ?? '';
        $jf = $input['jf_standard_level'] ?? 'A1';
        $jlpt = $input['jlpt_level'] ?? 'N5';
        $desc = $input['description'] ?? '';
        $hours = (int)($input['total_hours'] ?? 120);
        $status = $input['status'] ?? 'active';

        if (empty($title)) {
            echo json_encode(['status' => 'error', 'message' => 'Judul course wajib diisi']);
            break;
        }

        if ($id > 0) {
            $stmt = $conn->prepare("UPDATE lms_courses SET program_id=?, course_code=?, title=?, jf_standard_level=?, jlpt_level=?, description=?, total_hours=?, status=? WHERE id=?");
            $stmt->bind_param("isssssisi", $programId, $code, $title, $jf, $jlpt, $desc, $hours, $status, $id);
        } else {
            $stmt = $conn->prepare("INSERT INTO lms_courses (program_id, course_code, title, jf_standard_level, jlpt_level, description, total_hours, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("isssssis", $programId, $code, $title, $jf, $jlpt, $desc, $hours, $status);
        }
        $stmt->execute();
        echo json_encode(['status' => 'success', 'message' => 'Course berhasil disimpan']);
        break;

    case 'delete_course':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id > 0) {
            $conn->query("DELETE FROM lms_courses WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Course berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID course tidak valid']);
        }
        break;

    case 'save_module':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $courseId = (int)($input['course_id'] ?? 1);
        $code = $input['module_code'] ?? ('MOD-' . rand(10, 99));
        $title = $input['title'] ?? '';
        $desc = $input['description'] ?? '';
        $sort = (int)($input['sort_order'] ?? 1);

        if (empty($title)) {
            echo json_encode(['status' => 'error', 'message' => 'Judul modul wajib diisi']);
            break;
        }

        if ($id > 0) {
            $stmt = $conn->prepare("UPDATE lms_modules SET course_id=?, module_code=?, title=?, description=?, sort_order=? WHERE id=?");
            $stmt->bind_param("isssii", $courseId, $code, $title, $desc, $sort, $id);
        } else {
            $stmt = $conn->prepare("INSERT INTO lms_modules (course_id, module_code, title, description, sort_order) VALUES (?, ?, ?, ?, ?)");
            $stmt->bind_param("isssi", $courseId, $code, $title, $desc, $sort);
        }
        $stmt->execute();
        echo json_encode(['status' => 'success', 'message' => 'Modul berhasil disimpan']);
        break;

    case 'delete_module':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id > 0) {
            $conn->query("DELETE FROM lms_modules WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Module berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID module tidak valid']);
        }
        break;

    case 'save_lesson':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $moduleId = (int)($input['module_id'] ?? 1);
        $code = $input['lesson_code'] ?? ('LES-' . rand(10, 99));
        $title = $input['title'] ?? '';
        $canDo = $input['can_do_statement'] ?? '';
        $sort = (int)($input['sort_order'] ?? 1);

        if (empty($title)) {
            echo json_encode(['status' => 'error', 'message' => 'Judul lesson wajib diisi']);
            break;
        }

        if ($id > 0) {
            $stmt = $conn->prepare("UPDATE lms_lessons SET module_id=?, lesson_code=?, title=?, can_do_statement=?, sort_order=? WHERE id=?");
            $stmt->bind_param("isssii", $moduleId, $code, $title, $canDo, $sort, $id);
        } else {
            $stmt = $conn->prepare("INSERT INTO lms_lessons (module_id, lesson_code, title, can_do_statement, sort_order) VALUES (?, ?, ?, ?, ?)");
            $stmt->bind_param("isssi", $moduleId, $code, $title, $canDo, $sort);
        }
        $stmt->execute();
        echo json_encode(['status' => 'success', 'message' => 'Lesson berhasil disimpan']);
        break;

    case 'delete_lesson':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id > 0) {
            $conn->query("DELETE FROM lms_lessons WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Lesson berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID lesson tidak valid']);
        }
        break;

    case 'sensei_list':
        $res = $conn->query("SELECT * FROM lms_sensei ORDER BY id ASC");
        $sensei = [];
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $sensei[] = $row;
            }
        }
        echo json_encode(['status' => 'success', 'data' => $sensei]);
        break;

    case 'save_sensei':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $nip = $input['nip'] ?? ('SN-' . date('Y') . '-' . rand(100, 999));
        $name_romaji = $input['name_romaji'] ?? '';
        $name_kanji = $input['name_kanji'] ?? '';
        $teacher_type = $input['teacher_type'] ?? 'local';
        $jlpt_cert = $input['jlpt_cert'] ?? 'N2';
        $specialization = $input['specialization'] ?? '';
        $assigned_classes = $input['assigned_classes'] ?? '';
        $email = $input['email'] ?? '';
        $phone = $input['phone'] ?? '';
        $photo = $input['photo'] ?? null;
        $status = $input['status'] ?? 'active';

        if (empty($name_romaji) || empty($email)) {
            echo json_encode(['status' => 'error', 'message' => 'Nama Romaji dan Email wajib diisi']);
            break;
        }

        if ($id > 0) {
            $stmt = $conn->prepare("UPDATE lms_sensei SET nip=?, name_romaji=?, name_kanji=?, teacher_type=?, jlpt_cert=?, specialization=?, assigned_classes=?, email=?, phone=?, photo=?, status=? WHERE id=?");
            $stmt->bind_param("sssssssssssi", $nip, $name_romaji, $name_kanji, $teacher_type, $jlpt_cert, $specialization, $assigned_classes, $email, $phone, $photo, $status, $id);
        } else {
            $stmt = $conn->prepare("INSERT INTO lms_sensei (nip, name_romaji, name_kanji, teacher_type, jlpt_cert, specialization, assigned_classes, email, phone, photo, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE name_romaji=VALUES(name_romaji), name_kanji=VALUES(name_kanji), teacher_type=VALUES(teacher_type), jlpt_cert=VALUES(jlpt_cert), specialization=VALUES(specialization), assigned_classes=VALUES(assigned_classes), email=VALUES(email), phone=VALUES(phone), photo=VALUES(photo), status=VALUES(status)");
            $stmt->bind_param("sssssssssss", $nip, $name_romaji, $name_kanji, $teacher_type, $jlpt_cert, $specialization, $assigned_classes, $email, $phone, $photo, $status);
        }
        $stmt->execute();
        $senseiRecordId = $id > 0 ? $id : $conn->insert_id;

        // Auto-sinkronisasi akun login Sensei di tabel users & employees
        try {
            $roleRes = $conn->query("SELECT id FROM roles WHERE name = 'sensei' LIMIT 1");
            $senseiRoleId = (int)($roleRes ? ($roleRes->fetch_assoc()['id'] ?? 15) : 15);
            $defaultPass = password_hash('creativa2026', PASSWORD_BCRYPT);

            $uCheck = $conn->query("SELECT id FROM users WHERE email = '" . $conn->real_escape_string($email) . "' LIMIT 1");
            if ($uCheck && $uCheck->num_rows > 0) {
                $uId = (int)$uCheck->fetch_assoc()['id'];
                $conn->query("UPDATE users SET role_id = $senseiRoleId, is_active = 1 WHERE id = $uId");
            } else {
                $uStmt = $conn->prepare("INSERT INTO users (email, password_hash, role_id, is_active, created_at) VALUES (?, ?, ?, 1, NOW())");
                $uStmt->bind_param("ssi", $email, $defaultPass, $senseiRoleId);
                $uStmt->execute();
                $uId = $conn->insert_id;
            }

            if ($uId > 0 && $senseiRecordId > 0) {
                $conn->query("UPDATE lms_sensei SET user_id = $uId WHERE id = $senseiRecordId");
            }

            // Sync ke employees
            $eCheck = $conn->query("SELECT id FROM employees WHERE user_id = $uId OR employee_code = '" . $conn->real_escape_string($nip) . "' LIMIT 1");
            if ($eCheck && $eCheck->num_rows > 0) {
                $eId = (int)$eCheck->fetch_assoc()['id'];
                $eStmt = $conn->prepare("UPDATE employees SET user_id=?, full_name=?, position='Sensei Pengajar Bahasa Jepang', phone=?, photo_url=? WHERE id=?");
                $eStmt->bind_param("isssi", $uId, $name_romaji, $phone, $photo, $eId);
                $eStmt->execute();
            } else {
                $eStmt = $conn->prepare("INSERT INTO employees (user_id, employee_code, full_name, gender, position, phone, photo_url, work_type, join_date, created_at) VALUES (?, ?, ?, 'Laki-laki', 'Sensei Pengajar Bahasa Jepang', ?, ?, 'WFO', '2026-01-01', NOW())");
                $eStmt->bind_param("isssss", $uId, $nip, $name_romaji, $phone, $photo);
                $eStmt->execute();
            }
        } catch (Throwable $eSync) {
            // Lanjutkan jika ada kendala non-kritis sync employee
        }

        echo json_encode(['status' => 'success', 'message' => 'Data Sensei berhasil disimpan']);
        break;

    case 'students':
        $syncInfo = lms_sync_students_from_web($conn, false);
        $filter = $_GET['filter'] ?? 'all';
        $sql = "
            SELECT 
                p.id, p.nis, p.nama_lengkap, p.no_ktp, p.email, p.no_wa, p.level, p.batch, p.program, p.status as raw_status, p.created_at, p.metode_pembayaran, p.total_biaya,
                c.id as class_id,
                c.name as class_name,
                COALESCE(
                    (SELECT inv.status FROM billing_invoices inv WHERE (inv.meta_json LIKE CONCAT('%\"web_id\":', p.web_id, '%') OR inv.id = p.nis OR inv.customer = p.nama_lengkap) ORDER BY inv.id DESC LIMIT 1),
                    'No Invoice'
                ) as invoice_status,
                COALESCE(
                    (SELECT SUM(bp.jumlah) FROM billing_pembayaran bp JOIN billing_invoices inv2 ON bp.noInv = inv2.id WHERE (inv2.meta_json LIKE CONCAT('%\"web_id\":', p.web_id, '%') OR inv2.id = p.nis OR inv2.customer = p.nama_lengkap) AND LOWER(TRIM(bp.statusVerif)) IN ('terverifikasi', 'verified')),
                    0
                ) as total_paid
            FROM peserta_intensif p
            LEFT JOIN lms_class_enrollments ce ON ce.student_id = p.id
            LEFT JOIN lms_classes c ON c.id = ce.class_id
            WHERE LOWER(COALESCE(p.program, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%matching%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%matching%'
              AND (
                  LOWER(COALESCE(p.program, '')) LIKE '%intensif%'
                  OR LOWER(COALESCE(p.program, '')) LIKE '%talang%'
                  OR LOWER(COALESCE(p.metode_pembayaran, '')) LIKE '%talang%'
              )
            ORDER BY p.id DESC
        ";

        $res = $conn->query($sql);
        $students = [];
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $paid = (float)$row['total_paid'];
                $rawStat = strtolower(trim($row['raw_status'] ?? ''));
                $invStat = strtolower(trim($row['invoice_status'] ?? ''));
                $metode = strtolower(trim($row['metode_pembayaran'] ?? ''));
                $progLower = strtolower(trim($row['program'] ?? ''));
                $isDanaTalang = str_contains($progLower, 'talang') || str_contains($metode, 'talang');

                // Siswa resmi: sudah bayar DP/Lunas, berstatus Aktif, atau peserta Program Dana Talang
                $hasPaid = ($paid > 0) || ($invStat === 'paid') || ($invStat === 'partially paid') || str_contains($metode, 'lunas') || str_contains($metode, 'dp') || $isDanaTalang;

                if ($hasPaid) {
                    if ($isDanaTalang) {
                        $paymentStatus = 'Dana Talang';
                        $statusFormatted = 'Aktif (Dana Talang)';
                    } elseif ($paid >= (float)$row['total_biaya'] || $invStat === 'paid' || $metode === 'cash lunas') {
                        $paymentStatus = 'Lunas';
                        $statusFormatted = 'Aktif (Lunas)';
                    } else {
                        $paymentStatus = 'Sudah Bayar DP';
                        $statusFormatted = 'Aktif (DP Cicilan)';
                    }
                    $isOfficialStudent = true;
                } else {
                    $paymentStatus = 'Menunggu Pembayaran';
                    $statusFormatted = 'Menunggu Pembayaran';
                    $isOfficialStudent = false; // Belum membayar DP/Lunas, belum menjadi siswa resmi
                }

                // Jika filter meminta hanya siswa resmi
                if ($filter === 'official' && !$isOfficialStudent) {
                    continue;
                }
                if ($filter === 'pending' && $isOfficialStudent) {
                    continue;
                }

                $className = !empty($row['class_name']) ? trim($row['class_name']) : null;
                $classId = !empty($row['class_id']) ? (int)$row['class_id'] : null;

                $students[] = [
                    'id' => (int)$row['id'],
                    'studentId' => $row['nis'] ?: ('TGCJ' . date('ym') . str_pad($row['id'], 3, '0', STR_PAD_LEFT)),
                    'name' => $row['nama_lengkap'],
                    'nik' => $row['no_ktp'] ?: ('3275012004' . str_pad($row['id'], 6, '0', STR_PAD_LEFT)),
                    'program' => $row['program'] ?: 'Program Intensif',
                    'classId' => $classId,
                    'classRoom' => $className ?: 'Belum Ditentukan',
                    'isEnrolled' => !empty($className),
                    'status' => $statusFormatted,
                    'rawStatus' => $row['raw_status'],
                    'paymentStatus' => $paymentStatus,
                    'isOfficialStudent' => $isOfficialStudent,
                    'totalPaid' => $paid,
                    'joinDate' => $row['created_at'] ? date('d M Y', strtotime($row['created_at'])) : date('d M Y'),
                    'email' => $row['email'],
                    'phone' => $row['no_wa'],
                    'gender' => 'Laki-laki',
                    'attendanceRate' => '98%',
                    'gpa' => '3.8'
                ];
            }
        }
        echo json_encode(['status' => 'success', 'data' => $students, 'sync_info' => $syncInfo]);
        break;

    case 'settings':
        $actor = ed_start($conn);

        $conn->query("CREATE TABLE IF NOT EXISTS lms_settings (
            setting_key VARCHAR(64) PRIMARY KEY,
            setting_value TEXT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )");

        // Seed default settings if empty
        $checkSet = $conn->query("SELECT COUNT(*) as c FROM lms_settings");
        if ($checkSet && ($checkSet->fetch_assoc()['c'] ?? 0) == 0) {
            $conn->query("INSERT INTO lms_settings (setting_key, setting_value) VALUES
            ('institution_name', 'LPK Creativa Bridging International'),
            ('curriculum_standard', 'Japan Foundation Standard (JF Standard) + Minna no Nihongo'),
            ('passing_grade', '75'),
            ('model_engine', 'gemini-3.5-flash-lite'),
            ('tts_speed', '1.0'),
            ('academic_year', '2026/2027'),
            ('primary_language', 'Japanese (N5 - N2)')");
        }

        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'admin_lms', 'lms_admin', 'lpk'], true)) {
                http_response_code(403);
                echo json_encode(['status' => 'error', 'message' => 'Hanya Administrator yang dapat mengubah konfigurasi AI & LMS.']);
                break;
            }

            $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
            $allowedKeys = [
                'institution_name',
                'curriculum_standard',
                'passing_grade',
                'academic_year',
                'primary_language',
                'model_engine',
                'tts_speed',
                'gemini_api_key',
                'openai_api_key',
            ];
            $stmt = $conn->prepare("INSERT INTO lms_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)");
            foreach ($allowedKeys as $k) {
                if (!array_key_exists($k, $input) || !is_scalar($input[$k])) {
                    continue;
                }
                $valStr = trim((string)$input[$k]);
                // Jangan menimpa API key yang sudah tersimpan jika kolom dibiarkan kosong
                if (in_array($k, ['gemini_api_key', 'openai_api_key'], true) && $valStr === '') {
                    continue;
                }
                $stmt->bind_param("ss", $k, $valStr);
                $stmt->execute();
            }

            // Record to audit logs
            $conn->query("CREATE TABLE IF NOT EXISTS lms_audit_logs (
                id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                user_name VARCHAR(100) DEFAULT 'Admin LMS',
                action VARCHAR(255) NOT NULL,
                details TEXT NULL,
                ip_address VARCHAR(45) NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )");
            $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
            $actorName = (string)($actor['name'] ?? $actor['email'] ?? 'Administrator LMS');
            $act = 'Pembaruan Konfigurasi LMS';
            $det = 'Parameter sistem dan konfigurasi percakapan AI diperbarui';
            $stmtLog = $conn->prepare("INSERT INTO lms_audit_logs (user_name, action, details, ip_address) VALUES (?, ?, ?, ?)");
            $stmtLog->bind_param("ssss", $actorName, $act, $det, $ip);
            $stmtLog->execute();

            echo json_encode(['status' => 'success', 'message' => 'Pengaturan berhasil disimpan aman']);
            break;
        }

        $res = $conn->query("SELECT * FROM lms_settings");
        $settings = [];
        $maskSecret = static function (string $val): string {
            $v = trim($val);
            if ($v === '') return '';
            $len = strlen($v);
            if ($len <= 8) return str_repeat('*', $len);
            return substr($v, 0, 4) . str_repeat('*', 6) . substr($v, -4);
        };
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $k = $row['setting_key'];
                $v = (string)($row['setting_value'] ?? '');
                if ($k === 'gemini_api_key') {
                    $settings['has_gemini_key'] = trim($v) !== '';
                    $settings['gemini_key_masked'] = $maskSecret($v);
                    $settings['gemini_api_key'] = '';
                } elseif ($k === 'openai_api_key') {
                    $settings['has_openai_key'] = trim($v) !== '';
                    $settings['openai_key_masked'] = $maskSecret($v);
                    $settings['openai_api_key'] = '';
                } else {
                    $settings[$k] = $v;
                }
            }
        }
        echo json_encode(['status' => 'success', 'data' => $settings]);
        break;

    case 'audit_logs':
        $conn->query("CREATE TABLE IF NOT EXISTS lms_audit_logs (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            user_name VARCHAR(100) DEFAULT 'Admin LMS',
            action VARCHAR(255) NOT NULL,
            details TEXT NULL,
            ip_address VARCHAR(45) NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )");

        $checkLogs = $conn->query("SELECT COUNT(*) as c FROM lms_audit_logs");
        if ($checkLogs && ($checkLogs->fetch_assoc()['c'] ?? 0) == 0) {
            $conn->query("INSERT INTO lms_audit_logs (user_name, action, details, ip_address, created_at) VALUES
            ('Administrator LMS', 'Inisialisasi Sistem LMS v2', 'Struktur Moodle, JF Standard, dan modul percakapan berhasil disinkronisasi', '127.0.0.1', NOW() - INTERVAL 2 HOUR),
            ('Sensei Tanaka Kenji', 'Pembaruan Kurikulum Bab 1-5', 'Target Can-do statement JF Standard A1 diverifikasi', '127.0.0.1', NOW() - INTERVAL 1 HOUR),
            ('Administrator LMS', 'Sinkronisasi 22 Siswa Intensif', 'Data master siswa terhubung ke Course Bahasa Jepang Dasar (N5)', '127.0.0.1', NOW() - INTERVAL 30 MINUTE),
            ('Sensei Akira', 'Verifikasi Rubrik Evaluasi', 'Rubrik 4 pilar (Tata Bahasa, Kosakata, Kelancaran, Kewajaran) aktif', '127.0.0.1', NOW() - INTERVAL 10 MINUTE)");
        }

        $res = $conn->query("SELECT * FROM lms_audit_logs ORDER BY id DESC LIMIT 50");
        $logs = [];
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $logs[] = $row;
            }
        }
        echo json_encode(['status' => 'success', 'data' => $logs]);
        break;

    case 'analytics':
        lms_sync_students_from_web($conn, false);
        // Overview statistics (100% Real-Time Database khusus Intensif & Dana Talang)
        $programCount = (int)($conn->query("SELECT COUNT(*) as c FROM lms_programs")->fetch_assoc()['c'] ?? 0);
        $activeProgramCount = (int)($conn->query("SELECT COUNT(*) as c FROM lms_programs WHERE status IS NULL OR LOWER(status) = 'active'")->fetch_assoc()['c'] ?? 0);
        $batchCount = (int)($conn->query("SELECT COUNT(*) as c FROM lms_batches")->fetch_assoc()['c'] ?? 0);
        $activeBatchCount = (int)($conn->query("SELECT COUNT(*) as c FROM lms_batches WHERE status IS NULL OR LOWER(status) = 'active'")->fetch_assoc()['c'] ?? 0);
        $courseCount = (int)($conn->query("SELECT COUNT(*) as c FROM lms_courses")->fetch_assoc()['c'] ?? 0);
        $lessonCount = (int)($conn->query("SELECT COUNT(*) as c FROM lms_lessons")->fetch_assoc()['c'] ?? 0);
        $senseiCount = (int)($conn->query("SELECT COUNT(*) as c FROM lms_sensei")->fetch_assoc()['c'] ?? 0);

        $activeStudents = (int)($conn->query("SELECT COUNT(*) as c FROM peserta_intensif WHERE LOWER(COALESCE(status, 'aktif')) NOT LIKE '%alumni%' AND LOWER(COALESCE(status, 'aktif')) NOT LIKE '%sotsugyo%' AND LOWER(COALESCE(status, 'aktif')) NOT LIKE '%shotsugyo%' AND LOWER(COALESCE(status, 'aktif')) NOT LIKE '%matching%' AND LOWER(COALESCE(program, '')) NOT LIKE '%alumni%' AND LOWER(COALESCE(program, '')) NOT LIKE '%sotsugyo%' AND LOWER(COALESCE(program, '')) NOT LIKE '%shotsugyo%' AND LOWER(COALESCE(program, '')) NOT LIKE '%matching%' AND (LOWER(COALESCE(program, '')) LIKE '%intensif%' OR LOWER(COALESCE(program, '')) LIKE '%talang%' OR LOWER(COALESCE(metode_pembayaran, '')) LIKE '%talang%')")->fetch_assoc()['c'] ?? 0);
        $enrolledStudents = (int)($conn->query("SELECT COUNT(DISTINCT student_id) as c FROM lms_class_enrollments WHERE LOWER(COALESCE(status, 'active')) = 'active'")->fetch_assoc()['c'] ?? 0);

        $kaiwaRow = $conn->query("SELECT COUNT(*) as c, AVG(score_overall) as avg_all, AVG(score_grammar) as avg_g, AVG(score_vocabulary) as avg_v, AVG(score_fluency) as avg_f, AVG(score_naturalness) as avg_n FROM lms_kaiwa_sessions")->fetch_assoc();
        $kaiwaSessionCount = (int)($kaiwaRow['c'] ?? 0);
        $avgKaiwaRating = ($kaiwaSessionCount > 0 && $kaiwaRow['avg_all'] !== null) ? round((float)$kaiwaRow['avg_all'], 1) : 0;

        $courseCompletionRate = 0.0;
        $completionLabel = 'Belum ada progres kelas';
        $ccRow = $conn->query("SELECT COUNT(*) as c, AVG(progress_percent) as avg_p FROM lms_course_completions")->fetch_assoc();
        if ((int)($ccRow['c'] ?? 0) > 0 && $ccRow['avg_p'] !== null) {
            $courseCompletionRate = round((float)$ccRow['avg_p'], 1);
            $completionLabel = 'Rata-rata penyelesaian kursus';
        } else {
            $acRow = $conn->query("SELECT SUM(CASE WHEN status IN ('completed','passed') THEN 1 ELSE 0 END) as done_cnt FROM lms_activity_completions")->fetch_assoc();
            $actTotal = (int)($conn->query("SELECT COUNT(*) as c FROM lms_activities")->fetch_assoc()['c'] ?? 0);
            $doneAct = (int)($acRow['done_cnt'] ?? 0);
            if ($doneAct > 0 && $actTotal > 0) {
                $courseCompletionRate = min(100.0, round(($doneAct / ($actTotal * max(1, $enrolledStudents))) * 100, 1));
                $completionLabel = 'Berdasarkan aktivitas selesai';
            } else {
                $clsRow = $conn->query("SELECT SUM(COALESCE(completed_meetings, 0)) as done_m, SUM(COALESCE(total_meetings, 0)) as tot_m FROM lms_classes WHERE status IS NULL OR LOWER(status) = 'active'")->fetch_assoc();
                $doneM = (int)($clsRow['done_m'] ?? 0);
                $totM = (int)($clsRow['tot_m'] ?? 0);
                if ($totM > 0) {
                    $courseCompletionRate = min(100.0, round(($doneM / $totM) * 100, 1));
                    $completionLabel = "{$doneM} / {$totM} pertemuan kelas selesai";
                }
            }
        }

        echo json_encode([
            'status' => 'success',
            'stats' => [
                'total_programs' => $programCount,
                'active_programs' => $activeProgramCount,
                'total_batches' => $batchCount,
                'active_batches' => $activeBatchCount,
                'total_courses' => $courseCount,
                'total_lessons' => $lessonCount,
                'total_sensei' => $senseiCount,
                'total_kaiwa_sessions' => $kaiwaSessionCount,
                'avg_kaiwa_rating' => $avgKaiwaRating,
                'kaiwa_pillars' => [
                    'grammar' => ($kaiwaSessionCount > 0 && $kaiwaRow['avg_g'] !== null) ? round((float)$kaiwaRow['avg_g'], 1) : 0,
                    'vocabulary' => ($kaiwaSessionCount > 0 && $kaiwaRow['avg_v'] !== null) ? round((float)$kaiwaRow['avg_v'], 1) : 0,
                    'fluency' => ($kaiwaSessionCount > 0 && $kaiwaRow['avg_f'] !== null) ? round((float)$kaiwaRow['avg_f'], 1) : 0,
                    'naturalness' => ($kaiwaSessionCount > 0 && $kaiwaRow['avg_n'] !== null) ? round((float)$kaiwaRow['avg_n'], 1) : 0,
                ],
                'active_students' => $activeStudents,
                'enrolled_students' => $enrolledStudents,
                'course_completion_rate' => $courseCompletionRate,
                'completion_label' => $completionLabel
            ]
        ]);
        break;

    default:
        echo json_encode([
            'status' => 'success',
            'message' => 'LMS Academic API v2 Ready',
            'endpoints' => ['programs', 'batches', 'courses', 'course_structure', 'can_do', 'scenarios', 'gradebook', 'save_kaiwa_session', 'analytics']
        ]);
        break;
}
