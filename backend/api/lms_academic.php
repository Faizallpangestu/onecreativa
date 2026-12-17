<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/relationships.php';
require_once __DIR__ . '/../services/learning.php';
require_once __DIR__ . '/../services/lms_classroom.php';
require_once __DIR__ . '/../services/lms_student_accounts.php';
require_once __DIR__ . '/../services/lms_web_sync.php';

header('Content-Type: application/json; charset=utf-8');

function lms_ensure_task_columns(mysqli $conn): void {
    $cols = [];
    if ($r = @mysqli_query($conn, "SHOW COLUMNS FROM lms_tasks")) {
        while ($c = mysqli_fetch_assoc($r)) {
            $cols[strtolower($c['Field'])] = true;
        }
    }
    $needed = [
        'class_id' => 'INT UNSIGNED DEFAULT NULL',
        'subtitle' => 'VARCHAR(255) DEFAULT NULL',
        'task_type' => "VARCHAR(60) DEFAULT 'Tugas Individu'",
        'total_points' => 'INT DEFAULT 100',
        'criteria_json' => 'TEXT DEFAULT NULL',
        'status' => "VARCHAR(40) DEFAULT 'Aktif'",
    ];
    foreach ($needed as $col => $def) {
        if (!isset($cols[$col])) {
            @mysqli_query($conn, "ALTER TABLE `lms_tasks` ADD COLUMN `$col` $def");
        }
    }
}

function lms_ensure_gradebook_items(mysqli $conn, int $course_id): array {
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
    return $items;
}

$action = $_GET['action'] ?? 'overview';
$adminActions = [
    'sync_web_students','students','enrollments','batches','sensei_list','save_sensei','set_sensei_password','set_sensei_access','set_student_password','delete_sensei',
    'save_program','delete_program','save_batch','delete_batch','save_course','delete_course',
    'save_module','delete_module','save_lesson','delete_lesson','tugas_list','save_task','delete_task',
    'save_task_grade','save_gradebook_score','save_gradebook_weights',
];
if (in_array($action,$adminActions,true)) {
    $readOnly = in_array($action,['students','enrollments','batches','sensei_list','tugas_list'],true);
    if ($_SERVER['REQUEST_METHOD'] !== ($readOnly ? 'GET' : 'POST')) {
        header('Allow: ' . ($readOnly ? 'GET' : 'POST'));
        http_response_code(405);
        echo json_encode(['status'=>'error','message'=>'Metode tidak diizinkan.']);
        exit;
    }
    $adminActor = ed_start($conn);
    if (!rs_admin($adminActor)) ac_fail('Menu ini dikelola oleh Admin LMS.',403);
    lms_student_accounts_ensure_schema($conn);
}

switch ($action) {
    case 'dashboard_summary':
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
            header('Allow: GET');
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Metode tidak diizinkan.']);
            break;
        }

        require_once __DIR__ . '/../services/api_session_guard.php';
        api_session_guard($conn, null);

        $stats = ac_one($conn, <<<'SQL'
            SELECT
                (SELECT COUNT(DISTINCT ce.student_id)
                 FROM lms_class_enrollments ce
                 JOIN lms_classes c ON c.id = ce.class_id
                 WHERE ce.status = 'active' AND c.status = 'active'
                   AND ce.joined_on <= CURDATE()
                   AND (ce.left_on IS NULL OR ce.left_on >= CURDATE())) AS learning_students,
                (SELECT COUNT(*) FROM lms_sensei) AS total_sensei,
                (SELECT COUNT(*) FROM lms_programs) AS total_programs,
                (SELECT COUNT(*) FROM lms_batches) AS total_batches,
                (SELECT COUNT(*) FROM lms_classes) AS total_classes,
                (SELECT COUNT(*) FROM peserta_intensif p
                 WHERE LOWER(TRIM(p.status)) IN ('aktif', 'active')
                   AND LOWER(COALESCE(p.program, '')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching'
                   AND (LOWER(COALESCE(p.program, '')) REGEXP 'intensif|talang'
                        OR LOWER(COALESCE(p.metode_pembayaran, '')) LIKE '%talang%')) AS active_students
            SQL);

        echo json_encode(['status' => 'success', 'stats' => array_map('intval', $stats)]);
        break;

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
        rs_sync_completed_batches($conn);
        $program_id = isset($_GET['program_id']) ? (int)$_GET['program_id'] : null;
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
        $actor = ed_start($conn);
        if (!rs_admin($actor)) ac_fail('Gradebook dikelola Admin LMS.',403);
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
                        AND LOWER(COALESCE(p.status, '')) NOT LIKE '%alumni%'
                        AND LOWER(COALESCE(p.status, '')) NOT LIKE '%sotsugyo%'
                        AND LOWER(COALESCE(p.status, '')) NOT LIKE '%shotsugyo%'
                        AND LOWER(COALESCE(p.status, '')) NOT LIKE '%matching%'
                       THEN ce.student_id END) AS enrolled_count
            FROM lms_classes c
            LEFT JOIN lms_class_enrollments ce ON ce.class_id = c.id
            LEFT JOIN peserta_intensif p ON p.id = ce.student_id
            WHERE COALESCE(c.status, 'active') <> 'closed'
              AND (c.course_id = {$course_id} OR c.course_id IS NULL)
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

        // Keep class enrollments authoritative; exclude only completed-out cohorts.
        $programGuard = "
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%matching%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.status, '')) NOT LIKE '%matching%'
        ";
        $unassignedProgramGuard = $programGuard . "
              AND (
                  LOWER(COALESCE(p.program, '')) LIKE '%intensif%'
                  OR LOWER(COALESCE(p.program, '')) LIKE '%talang%'
                  OR LOWER(COALESCE(p.metode_pembayaran, '')) LIKE '%talang%'
              )
        ";

        if ($classParam === 'UNASSIGNED') {
            $studentsSql = "
                SELECT p.id, p.user_id, p.nis, p.nama_lengkap, p.email, p.level, p.batch, p.program, p.metode_pembayaran, p.status,
                       NULL AS class_id, NULL AS course_id, 'Belum Masuk Kelas' AS class_name, p.level AS class_level, '' AS schedule_days, '' AS schedule_time
                FROM peserta_intensif p
                LEFT JOIN lms_class_enrollments ce ON ce.student_id = p.id AND LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
                WHERE ce.id IS NULL
              {$unassignedProgramGuard}
                ORDER BY p.nama_lengkap ASC
            ";
        } else {
            $classWhere = $classIdFilter > 0 ? " AND c.id = {$classIdFilter}" : "";
            $studentsSql = "
                SELECT p.id, p.user_id, p.nis, p.nama_lengkap, p.email, p.level, p.batch, p.program, p.metode_pembayaran, p.status,
                       c.id AS class_id, c.name AS class_name, c.level AS class_level, c.course_id, c.schedule_days, c.schedule_time
                FROM lms_class_enrollments ce
                INNER JOIN lms_classes c ON c.id = ce.class_id
                INNER JOIN peserta_intensif p ON p.id = ce.student_id
                WHERE LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
                  AND COALESCE(c.status, 'active') <> 'closed'
                  AND (c.course_id = {$course_id} OR c.course_id IS NULL)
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
        if ($subRes = $conn->query("SELECT s.siswa_id,gp.class_id,AVG(CAST(s.grade AS DECIMAL(5,2))) AS avg_grade,COUNT(*) AS cnt FROM lms_submissions s JOIN lms_grade_publications gp ON gp.submission_id=s.id AND gp.published_at IS NOT NULL JOIN lms_classes c ON c.id=gp.class_id WHERE c.course_id={$course_id} AND s.status='graded' AND s.grade IS NOT NULL AND s.grade<>'' GROUP BY s.siswa_id,gp.class_id")) {
            while ($sr = $subRes->fetch_assoc()) {
                $subMap[(int)$sr['class_id']][(int)$sr['siswa_id']] = ['avg' => round((float)$sr['avg_grade'], 1), 'cnt' => (int)$sr['cnt']];
            }
        }

        // Preload Quiz riil dari lms_quiz_attempts
        $quizMap = [];
        if ($qzRes = $conn->query("SELECT a.student_id,q.class_id,q.assessment_kind,AVG(a.total_score) AS avg_score,COUNT(*) AS cnt FROM lms_quiz_attempts a JOIN lms_quizzes q ON q.id=a.quiz_id JOIN lms_classes c ON c.id=q.class_id WHERE c.course_id={$course_id} AND a.status IN ('submitted','graded') GROUP BY a.student_id,q.class_id,q.assessment_kind")) {
            while ($qr = $qzRes->fetch_assoc()) {
                $quizMap[(int)$qr['class_id']][(int)$qr['student_id']][$qr['assessment_kind']] = ['avg' => round((float)$qr['avg_score'], 1), 'cnt' => (int)$qr['cnt']];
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
                $scoreClassId = (int)($st['class_id'] ?? 0);
                $sTugas = $subMap[$scoreClassId][$uid] ?? null;
                $tugasScore = $mTugas !== null ? round($mTugas['score'], 1) : ($sTugas !== null ? $sTugas['avg'] : null);

                $mQuiz = $pickManual('quiz');
                $sQuiz = $quizMap[$scoreClassId][$uid]['quiz'] ?? null;
                $quizScore = $mQuiz !== null ? round($mQuiz['score'], 1) : ($sQuiz !== null ? $sQuiz['avg'] : null);

                $mKaiwa = $pickManual('kaiwa');
                $sKaiwa = $pickSource($kaiwaMap);
                $kaiwaScore = $mKaiwa !== null ? round($mKaiwa['score'], 1) : ($sKaiwa !== null ? $sKaiwa['pct'] : null);
                $kaiwaStars = $kaiwaScore !== null ? round($kaiwaScore / 20, 1) : null;

                $mAtt = $pickManual('kehadiran');
                $sAtt = $pickSource($attMap);
                $attScore = $mAtt !== null ? round($mAtt['score'], 1) : ($sAtt !== null ? $sAtt['pct'] : null);

                $mUkom = $pickManual('ukom');
                $sUkom = $quizMap[$scoreClassId][$uid]['ukom'] ?? null;
                $ukomScore = $mUkom !== null ? round($mUkom['score'], 1) : ($sUkom['avg'] ?? null);

                $scoreMap = [
                    'tugas' => $tugasScore,
                    'quiz' => $quizScore,
                    'kaiwa' => $kaiwaScore,
                    'kehadiran' => $attScore,
                    'ukom' => $ukomScore,
                ];

                $hasClass = !empty($st['class_id']);
                $courseLinked = $hasClass && !empty($st['course_id']);
                if (!$courseLinked) {
                    $scoreMap = array_fill_keys(['tugas', 'quiz', 'kaiwa', 'kehadiran', 'ukom'], null);
                }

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

                if (!$hasClass) {
                    $statusLabel = 'Belum Masuk Kelas';
                } elseif (!$courseLinked) {
                    $statusLabel = 'Kurikulum Belum Terhubung';
                } elseif ($gradedCount === 0) {
                    $statusLabel = 'Belum Ada Nilai';
                } elseif ($gradedCount < 5) {
                    $statusLabel = 'Dalam Proses';
                } else {
                    $statusLabel = ($finalGrade >= $passingGrade) ? 'Lulus' : 'Remedial';
                }

                $doneAct = 0;
                if ($courseLinked) {
                    foreach ($lookupIds as $lid) {
                        if (isset($actDoneMap[$lid])) {
                            $doneAct = $actDoneMap[$lid];
                            break;
                        }
                    }
                }
                $studentTotalActivities = $courseLinked ? $totalActivities : 0;
                $actPct = $studentTotalActivities > 0 ? min(100, round(($doneAct / $studentTotalActivities) * 100, 1)) : 0;
                $certRow = $courseLinked ? $pickSource($certMap) : null;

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
                    'course_id' => $courseLinked ? (int)$st['course_id'] : null,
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
                        'total_activities' => $studentTotalActivities,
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
            'sync_info' => null,
            'courses' => $courses,
            'classes' => $classes,
            'items' => $items,
            'student_grades' => $grades
        ]);
        break;

    case 'save_gradebook_score':
        $actor = ed_start($conn);
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Method not allowed']);
            break;
        }
        if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'owner', 'director', 'direktur', 'admin_lms', 'lms_admin', 'lpk', 'sensei'], true)) {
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

        $stmtEnrollment = $conn->prepare("
            SELECT 1
            FROM lms_class_enrollments ce
            JOIN lms_classes c ON c.id = ce.class_id
            WHERE ce.student_id = ?
              AND LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
              AND COALESCE(c.status, 'active') <> 'closed'
              AND c.course_id = ?
            LIMIT 1
        ");
        $stmtEnrollment->bind_param("ii", $student_id, $course_id);
        $stmtEnrollment->execute();
        $isEnrolledInCourse = (bool)$stmtEnrollment->get_result()->fetch_row();
        $stmtEnrollment->close();
        if (!$isEnrolledInCourse) {
            $stmtUnlinked = $conn->prepare("
                SELECT 1
                FROM lms_class_enrollments ce
                JOIN lms_classes c ON c.id = ce.class_id
                WHERE ce.student_id = ?
                  AND LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
                  AND COALESCE(c.status, 'active') <> 'closed'
                  AND c.course_id IS NULL
                LIMIT 1
            ");
            $stmtUnlinked->bind_param("i", $student_id);
            $stmtUnlinked->execute();
            $hasUnlinkedClass = (bool)$stmtUnlinked->get_result()->fetch_row();
            $stmtUnlinked->close();
            http_response_code(409);
            echo json_encode([
                'status' => 'error',
                'message' => $hasUnlinkedClass
                    ? 'Kurikulum kelas belum terhubung. Hubungkan kurikulum kelas sebelum menginput nilai.'
                    : 'Siswa belum terdaftar pada kelas dengan kurikulum yang dipilih.'
            ]);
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

        $student = ac_one($conn,'SELECT user_id,nama_lengkap FROM peserta_intensif WHERE id=?',[$student_id]);
        $updatedComponents = array_values(array_filter(array_keys($scores), static fn($type) => isset($itemTypeToId[$type]) && $scores[$type] !== null && $scores[$type] !== ''));
        if (!empty($student['user_id']) && $updatedComponents) {
            $componentLabels = ['tugas'=>'Tugas','quiz'=>'Kuis','kaiwa'=>'Kaiwa','kehadiran'=>'Kehadiran','ukom'=>'UKOM'];
            $labels = array_map(static fn($type) => $componentLabels[$type] ?? $type, $updatedComponents);
            ln_notify_user($conn,(int)$student['user_id'],'gradebook:'.$course_id.':'.$student_id.':'.date('YmdHis'),'Nilai Akademik','Nilai akademik diperbarui','Nilai '.implode(', ',$labels).' telah diperbarui untuk '.$student['nama_lengkap'],'/lms/nilai-siswa','gradebook',$student_id);
        }

        echo json_encode(['status' => 'success', 'message' => 'Nilai Gradebook berhasil disimpan ke database.']);
        break;

    case 'save_gradebook_weights':
        $actor = ed_start($conn);
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Method not allowed']);
            break;
        }
        if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'owner', 'director', 'direktur', 'admin_lms', 'lms_admin', 'lpk', 'sensei'], true)) {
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

    case 'tugas_list':

        lms_ensure_task_columns($conn);

        $classParam = trim((string)($_GET['class_id'] ?? 'ALL'));
        $classIdFilter = ctype_digit($classParam) ? (int)$classParam : 0;

        // Daftar kelas beserta jumlah siswa yang terdaftar.
        $classes = [];
        $clsSql = "
            SELECT c.id, c.code, c.name, c.level, c.batch,
                   COUNT(DISTINCT CASE WHEN LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed') THEN ce.student_id END) AS enrolled_count
            FROM lms_classes c
            LEFT JOIN lms_class_enrollments ce ON ce.class_id = c.id
            GROUP BY c.id
            ORDER BY c.level DESC, c.name ASC
        ";
        if ($clsRes = $conn->query($clsSql)) {
            while ($cRow = $clsRes->fetch_assoc()) {
                $classes[] = $cRow;
            }
        }

        // Daftar tugas di MySQL
        $whereTask = $classIdFilter > 0 ? "WHERE c.id = {$classIdFilter}" : "";
        $tasks = [];
        $tSql = "
            SELECT t.*, c.id AS class_id, c.name AS class_name, c.level AS class_level, m.title AS meeting_title
            FROM lms_tasks t
            LEFT JOIN lms_meetings m ON m.id = t.meeting_id
            LEFT JOIN lms_meeting_assignments ma ON ma.meeting_id=m.id
            LEFT JOIN lms_teaching_assignments ta ON ta.id=ma.assignment_id
            LEFT JOIN lms_classes c ON c.id=ta.class_id
            {$whereTask}
            ORDER BY t.id DESC
        ";
        if ($tRes = $conn->query($tSql)) {
            while ($tRow = $tRes->fetch_assoc()) {
                $taskId = (int)$tRow['id'];
                $taskClassId = (int)($tRow['class_id'] ?? 0);

                // Siswa terdaftar kelas tersebut + status/nilai di lms_submissions
                $subRows = [];
                if ($taskClassId > 0) {
                    $subSql = "
                        SELECT p.id AS student_id, p.nis, p.nama_lengkap, p.email, p.level, p.batch,
                               c.id AS class_id, c.name AS class_name,
                               s.id AS submission_id, s.submission_text, s.submission_file,
                               s.grade, s.feedback, s.submitted_at, gp.published_at
                        FROM lms_class_enrollments ce
                        INNER JOIN lms_classes c ON c.id = ce.class_id
                        INNER JOIN peserta_intensif p ON p.id = ce.student_id
                        LEFT JOIN lms_submissions s ON s.task_id = {$taskId} AND s.siswa_id = p.user_id
                        LEFT JOIN lms_grade_publications gp ON gp.submission_id = s.id
                        WHERE ce.class_id = {$taskClassId}
                          AND (LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed') OR s.id IS NOT NULL)
                        ORDER BY p.nama_lengkap ASC
                    ";
                    if ($sRes = $conn->query($subSql)) {
                        while ($sr = $sRes->fetch_assoc()) {
                            $hasScore = $sr['grade'] !== null && $sr['grade'] !== '';
                            $subRows[] = [
                                'id' => (int)$sr['student_id'],
                                'studentId' => $sr['nis'] ?? '',
                                'name' => $sr['nama_lengkap'],
                                'email' => $sr['email'] ?? '',
                                'classRoom' => $sr['class_name'],
                                'classId' => (int)$sr['class_id'],
                                'submissionId' => !empty($sr['submission_id']) ? (int)$sr['submission_id'] : null,
                                'submissionText' => $sr['submission_text'] ?? '',
                                'fileName' => $sr['submission_file'] ?? '',
                                'submittedAt' => !empty($sr['submitted_at']) ? date('d M Y, H:i', strtotime($sr['submitted_at'])) : 'Belum Mengumpulkan',
                                'status' => $hasScore ? 'Sudah Dinilai' : (!empty($sr['submission_id']) ? 'Menunggu Dinilai' : 'Belum Dinilai'),
                                'publishedAt' => $sr['published_at'],
                                'score' => $hasScore ? (float)$sr['grade'] : '',
                                'feedback' => $sr['feedback'] ?? ''
                            ];
                        }
                    }
                }

                $criteriaParsed = json_decode((string)($tRow['criteria_json'] ?? ''), true);
                if (!is_array($criteriaParsed) || count($criteriaParsed) === 0) {
                    $criteriaParsed = [
                        ['name' => 'Ketepatan materi & kaidah', 'weight' => 40],
                        ['name' => 'Kelengkapan jawaban', 'weight' => 30],
                        ['name' => 'Kerapihan & struktur', 'weight' => 20],
                        ['name' => 'Ketepatan waktu submit', 'weight' => 10]
                    ];
                }

                $tasks[] = [
                    'id' => $taskId,
                    'title' => $tRow['title'],
                    'subtitle' => $tRow['subtitle'] ?: ($tRow['description'] ? mb_substr($tRow['description'], 0, 120) : ''),
                    'description' => $tRow['description'] ?? '',
                    'classId' => $taskClassId,
                    'classRoom' => $tRow['class_name'] ?: 'Kelas belum terhubung',
                    'type' => $tRow['task_type'] ?: 'Tugas Individu',
                    'category' => $tRow['category'] ?: 'tugas',
                    'totalPoints' => (int)($tRow['total_points'] ?: 100),
                    'createdDate' => !empty($tRow['created_at']) ? date('d M Y', strtotime($tRow['created_at'])) : date('d M Y'),
                    'createdDateTime' => !empty($tRow['created_at']) ? date('d F Y, H:i', strtotime($tRow['created_at'])) : '-',
                    'dueDateRaw' => $tRow['due_date'] ? date('Y-m-d', strtotime($tRow['due_date'])) : '',
                    'dueTimeRaw' => $tRow['due_date'] ? date('H:i', strtotime($tRow['due_date'])) : '23:59',
                    'deadline' => !empty($tRow['due_date']) ? date('d M Y, H:i', strtotime($tRow['due_date'])) : '-',
                    'deadlineDateTime' => !empty($tRow['due_date']) ? date('d F Y, H:i', strtotime($tRow['due_date'])) : '-',
                    'status' => $tRow['status'] ?: 'Aktif',
                    'criteria' => $criteriaParsed,
                    'submissions' => $subRows
                ];
            }
        }

        echo json_encode([
            'status' => 'success',
            'classes' => $classes,
            'tasks' => $tasks
        ]);
        break;

    case 'save_task':
        $actor = $adminActor;
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Method not allowed']);
            break;
        }
        if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'owner', 'director', 'direktur', 'admin_lms', 'lms_admin', 'lpk', 'sensei'], true)) {
            http_response_code(403);
            echo json_encode(['status' => 'error', 'message' => 'Hanya Administrator atau Sensei yang dapat mengelola tugas.']);
            break;
        }
        lms_ensure_task_columns($conn);
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $title = trim((string)($input['title'] ?? ''));
        $subtitle = trim((string)($input['subtitle'] ?? ''));
        $description = trim((string)($input['description'] ?? ''));
        $classId = (int)($input['class_id'] ?? 0);
        $taskType = trim((string)($input['type'] ?? 'Tugas Individu'));
        $totalPoints = max(1, min(100, (int)($input['total_points'] ?? 100)));
        $dueDate = trim((string)($input['due_date'] ?? ''));
        $dueSql = $dueDate !== '' ? date('Y-m-d H:i:s', strtotime($dueDate)) : null;

        if ($title === '' || $classId <= 0) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Judul tugas dan kelas wajib dipilih.']);
            break;
        }

        if ($id > 0) {
            $currentTask = ls_task($conn,$actor,$id,true);
            if ((int)$currentTask['class_id'] !== $classId) ac_fail('Kelas mengikuti pertemuan yang dipilih saat tugas dibuat.',409);
            $stmtUpd = $conn->prepare("UPDATE lms_tasks SET class_id=?, title=?, subtitle=?, description=?, task_type=?, total_points=?, due_date=? WHERE id=?");
            $stmtUpd->bind_param("issssisi", $classId, $title, $subtitle, $description, $taskType, $totalPoints, $dueSql, $id);
            $stmtUpd->execute();
            $stmtUpd->close();
        } else {
            if (empty($input['meeting_id'])) ac_fail('Buat tugas melalui menu Tugas agar dapat memilih pertemuan kelas.');
            $meetingId = ac_id($input['meeting_id'],'Pertemuan');
            $meeting = rs_meeting($conn,$actor,$meetingId,true);
            if ((int)$meeting['class_id'] !== $classId) ac_fail('Pertemuan tidak berada di kelas yang dipilih.',409);
            $stmtIns = $conn->prepare("INSERT INTO lms_tasks (meeting_id, class_id, title, subtitle, description, due_date, category, task_type, total_points, status) VALUES (?, ?, ?, ?, ?, ?, 'tugas', ?, ?, 'Aktif')");
            $stmtIns->bind_param("iisssssi", $meetingId, $classId, $title, $subtitle, $description, $dueSql, $taskType, $totalPoints);
            $stmtIns->execute();
            $id = (int)$conn->insert_id;
            $stmtIns->close();
        }

        echo json_encode(['status' => 'success', 'id' => $id, 'message' => 'Tugas berhasil disimpan ke database.']);
        break;

    case 'delete_task':
        $actor = ed_start($conn);
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Method not allowed']);
            break;
        }
        if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'owner', 'director', 'direktur', 'admin_lms', 'lms_admin', 'lpk', 'sensei'], true)) {
            http_response_code(403);
            echo json_encode(['status' => 'error', 'message' => 'Akses ditolak.']);
            break;
        }
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'ID tugas tidak valid.']);
            break;
        }
        ac_fail('Riwayat tugas dan jawaban dipertahankan.',409);

    case 'save_task_grade':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $taskId = ac_id($input['task_id'] ?? null,'Tugas');
        $studentId = ac_id($input['student_id'] ?? null,'Siswa');
        $submission = ac_one($conn,'SELECT s.id FROM lms_submissions s JOIN peserta_intensif p ON p.user_id=s.siswa_id WHERE s.task_id=? AND p.id=? ORDER BY s.id DESC LIMIT 1',[$taskId,$studentId]);
        if (!$submission) ac_fail('Siswa belum mengumpulkan jawaban tugas ini.',409);
        $grade = ls_grade($conn,$adminActor,['submission_id'=>(int)$submission['id'],'grade'=>$input['score']??null,'feedback'=>$input['feedback']??'']);
        ed_respond(200,['status'=>'success','message'=>'Nilai tersimpan sebagai draf. Terbitkan dari menu Tugas.','data'=>$grade]);
        break;

    case 'save_ukom_attempt':
        ed_start($conn);
        ac_fail('Gunakan halaman Ujian Kompetensi untuk mengirim jawaban dan melihat hasil.',410);

    case 'leaderboard':

        $classParam = trim((string)($_GET['class_id'] ?? 'ALL_ENROLLED'));
        $classIdFilter = ctype_digit($classParam) ? (int)$classParam : 0;

        // Ambil kelas aktif
        $classes = [];
        if ($clsRes = $conn->query("SELECT id, name, level, batch FROM lms_classes WHERE COALESCE(status, 'active') <> 'closed' ORDER BY level DESC, name ASC")) {
            while ($cRow = $clsRes->fetch_assoc()) {
                $classes[] = $cRow;
            }
        }

        $classWhere = $classIdFilter > 0 ? " AND c.id = {$classIdFilter}" : "";
        $stSql = "
            SELECT p.id, p.user_id, p.nis, p.nama_lengkap, p.email, p.batch,
                   c.id AS class_id, c.name AS class_name, c.level AS class_level
            FROM lms_class_enrollments ce
            INNER JOIN lms_classes c ON c.id = ce.class_id
            INNER JOIN peserta_intensif p ON p.id = ce.student_id
            WHERE LOWER(COALESCE(ce.status, 'active')) IN ('active', 'completed')
              AND COALESCE(c.status, 'active') <> 'closed'
              {$classWhere}
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%sotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%shotsugyo%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%alumni%'
              AND LOWER(COALESCE(p.program, '')) NOT LIKE '%matching%'
              AND (
                  LOWER(COALESCE(p.program, '')) LIKE '%intensif%'
                  OR LOWER(COALESCE(p.program, '')) LIKE '%talang%'
                  OR LOWER(COALESCE(p.metode_pembayaran, '')) LIKE '%talang%'
              )
            ORDER BY p.nama_lengkap ASC
        ";
        $stRes = $conn->query($stSql);

        // Preload komponen nilai dari MySQL (Tugas, Quiz, Kaiwa, Presensi, UKOM manual)
        $subMap = [];
        if ($r = $conn->query("SELECT siswa_id, AVG(CAST(grade AS DECIMAL(5,2))) AS avg_g, COUNT(*) AS cnt FROM lms_submissions WHERE status = 'graded' AND grade IS NOT NULL AND grade <> '' GROUP BY siswa_id")) {
            while ($row = $r->fetch_assoc()) $subMap[(int)$row['siswa_id']] = ['avg' => round((float)$row['avg_g'], 1), 'cnt' => (int)$row['cnt']];
        }
        $quizMap = [];
        if ($r = $conn->query("SELECT student_id, AVG(total_score) AS avg_s FROM lms_quiz_attempts WHERE status IN ('submitted', 'graded') GROUP BY student_id")) {
            while ($row = $r->fetch_assoc()) $quizMap[(int)$row['student_id']] = round((float)$row['avg_s'], 1);
        }
        $kaiwaMap = [];
        if ($r = $conn->query("SELECT user_id, AVG(score_overall) AS avg_k FROM lms_kaiwa_sessions GROUP BY user_id")) {
            while ($row = $r->fetch_assoc()) $kaiwaMap[(int)$row['user_id']] = round((float)$row['avg_k'] * 20, 1);
        }
        $attMap = [];
        if ($r = $conn->query("SELECT siswa_id, SUM(CASE WHEN LOWER(COALESCE(status,'')) IN ('hadir','present','terlambat','late') THEN 1 ELSE 0 END) AS p_cnt, COUNT(*) AS t_cnt FROM lms_attendance GROUP BY siswa_id")) {
            while ($row = $r->fetch_assoc()) {
                if ((int)$row['t_cnt'] > 0) $attMap[(int)$row['siswa_id']] = round(((int)$row['p_cnt'] / (int)$row['t_cnt']) * 100, 1);
            }
        }
        $manualMap = [];
        if ($r = $conn->query("SELECT g.user_id, i.item_type, g.score FROM lms_gradebook_grades g JOIN lms_gradebook_items i ON i.id = g.item_id WHERE i.course_id = 1")) {
            while ($row = $r->fetch_assoc()) $manualMap[(int)$row['user_id']][$row['item_type']] = round((float)$row['score'], 1);
        }

        $board = [];
        if ($stRes) {
            while ($st = $stRes->fetch_assoc()) {
                $pid = (int)$st['id'];
                $uid = !empty($st['user_id']) ? (int)$st['user_id'] : 0;
                $ids = $uid > 0 && $uid !== $pid ? [$pid, $uid] : [$pid];

                $pick = static function (array $map) use ($ids) {
                    foreach ($ids as $id) {
                        if (isset($map[$id])) return $map[$id];
                    }
                    return null;
                };
                $pickManual = static function (string $t) use ($ids, $manualMap) {
                    foreach ($ids as $id) {
                        if (isset($manualMap[$id][$t])) return $manualMap[$id][$t];
                    }
                    return null;
                };

                $tSrc = $pick($subMap);
                $tugas = $pickManual('tugas') ?? ($tSrc !== null ? $tSrc['avg'] : null);
                $quiz = $pickManual('quiz') ?? $pick($quizMap);
                $kaiwa = $pickManual('kaiwa') ?? $pick($kaiwaMap);
                $att = $pickManual('kehadiran') ?? $pick($attMap);
                $ukom = $pickManual('ukom');

                $components = array_filter([$tugas, $quiz, $kaiwa, $att, $ukom], fn($v) => $v !== null);
                $avgGrade = count($components) > 0 ? round(array_sum($components) / count($components), 1) : 0;
                $totalPoints = (int)round(
                    (($tugas ?? 0) * 2) +
                    (($quiz ?? 0) * 2) +
                    (($kaiwa ?? 0) * 2.5) +
                    (($att ?? 0) * 1) +
                    (($ukom ?? 0) * 2.5)
                );

                $board[] = [
                    'id' => $pid,
                    'studentId' => $st['nis'] ?: ('TGCJ' . str_pad((string)$pid, 4, '0', STR_PAD_LEFT)),
                    'name' => $st['nama_lengkap'],
                    'email' => $st['email'] ?? '',
                    'classId' => (int)$st['class_id'],
                    'classRoom' => $st['class_name'],
                    'level' => $st['class_level'] ?: 'N5',
                    'batch' => $st['batch'] ?: '-',
                    'totalPoints' => $totalPoints,
                    'avgGrade' => $avgGrade,
                    'attendance' => $att !== null ? ($att . '%') : '0%',
                    'attendanceNum' => $att ?? 0,
                    'tasksScore' => $tugas !== null ? ($tugas . '%') : '0%',
                    'tasksNum' => $tugas ?? 0,
                    'quizScore' => $quiz !== null ? ($quiz . '%') : '0%',
                    'kaiwaScore' => $kaiwa !== null ? ($kaiwa . '%') : '0%',
                    'examScore' => $ukom !== null ? ($ukom . '%') : '0%',
                    'gradedCount' => count($components),
                    'badges' => ['crown', 'calendar', 'book'],
                    'badgeNames' => ['Siswa Aktif Kelas', 'Terintegrasi Gradebook', 'Evaluasi MySQL'],
                ];
            }
        }

        usort($board, static function ($a, $b) {
            if ($b['totalPoints'] !== $a['totalPoints']) return $b['totalPoints'] <=> $a['totalPoints'];
            if ($b['avgGrade'] !== $a['avgGrade']) return $b['avgGrade'] <=> $a['avgGrade'];
            return strcmp($a['name'], $b['name']);
        });

        foreach ($board as $idx => &$row) {
            $row['rank'] = $idx + 1;
            $row['title'] = $idx === 0
                ? "Juara 1 {$row['classRoom']}"
                : ($idx < 3 ? "Peringkat " . ($idx + 1) . " {$row['classRoom']}" : "Peserta {$row['classRoom']}");
        }
        unset($row);

        echo json_encode([
            'status' => 'success',
            'classes' => $classes,
            'data' => $board
        ]);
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
        // Ambil data enrollment nyata yang terdaftar di kelas (khusus Program Intensif & Dana Talang)
        $sql = "
            SELECT 
                ce.id as enrollment_id,
                p.id as student_id,
                p.nama_lengkap as student_name,
                p.email as student_email,
                c.id as class_id,
                c.name as class_name,
                co.id as course_id,
                co.title as course_title,
                COALESCE(co.jf_standard_level, 'A1') as jf_standard_level,
                COALESCE(co.jlpt_level, c.level, 'N5') as jlpt_level,
                COALESCE(ce.status, 'active') as status,
                e.progress_percent as progress_percent,
                COALESCE(ce.joined_on, CURDATE()) as enrolled_at
            FROM lms_class_enrollments ce
            JOIN peserta_intensif p ON p.id = ce.student_id
            JOIN lms_classes c ON c.id = ce.class_id
            LEFT JOIN lms_courses co ON co.id = c.course_id
            LEFT JOIN lms_enrollments e ON e.class_id = ce.class_id AND e.user_id = p.user_id AND e.course_id = c.course_id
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
        $actor = ed_start($conn);
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') ac_fail('Metode tidak diizinkan.',405);
        $input = json_decode(file_get_contents('php://input'),true);
        if (!is_array($input)) ac_fail('Data pendaftaran tidak valid.');
        $input['action'] = 'enrollment';
        ed_respond(200,['status'=>'success','data'=>rs_admin_mutate($conn,$actor,$input)]);
        break;

    case 'delete_enrollment':
        $actor = ed_start($conn);
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') ac_fail('Metode tidak diizinkan.',405);
        if (!rs_admin($actor)) ac_fail('Pendaftaran dikelola Admin LMS.',403);
        $input = json_decode(file_get_contents('php://input'),true);
        $id = ac_id($input['id'] ?? $input['enrollment_id'] ?? null,'Pendaftaran');
        $enrollment = ac_one($conn,'SELECT class_id,student_id,joined_on FROM lms_class_enrollments WHERE id=?',[$id]);
        if (!$enrollment) ac_fail('Pendaftaran tidak ditemukan.',404);
        $data = rs_admin_mutate($conn,$actor,[...$enrollment,'action'=>'enrollment','status'=>'withdrawn','left_on'=>max($enrollment['joined_on'],date('Y-m-d'))]);
        ed_respond(200,['status'=>'success','data'=>$data]);
        break;

    case 'delete_sensei':
        ac_fail('Data sensei mengikuti profil karyawan dan tidak dapat dihapus dari LMS. Ubah role atau status dari Manajemen Karyawan.',409);

    case 'save_program':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $code = $input['code'] ?? ('PROG-' . date('Y') . '-' . rand(10, 99));
        $name = $input['name'] ?? '';
        $target_level = $input['target_level'] ?? 'N5';
        $description = $input['description'] ?? '';
        $status = $input['status'] ?? 'active';
        if ($status === 'planned') $status = 'planning';
        if (!in_array($status,['planning','active','completed'],true)) ac_fail('Status batch tidak valid.');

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
            if (ac_one($conn,'SELECT id FROM lms_batches WHERE program_id=? LIMIT 1',[$id]) ||
                ac_one($conn,'SELECT id FROM lms_courses WHERE program_id=? LIMIT 1',[$id]) ||
                ac_one($conn,'SELECT id FROM lms_classes WHERE program_id=? LIMIT 1',[$id])) {
                ac_fail('Program masih dipakai. Nonaktifkan program untuk mempertahankan data terkait.',409);
            }
            $conn->query("DELETE FROM lms_programs WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Program berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID program tidak valid']);
        }
        break;

    case 'save_batch':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? 0);
        $programId = ac_id($input['program_id'] ?? null,'Program');
        $batchCode = $input['batch_code'] ?? ('BATCH-' . date('Y') . '-' . rand(10, 99));
        $batchName = $input['batch_name'] ?? '';
        $startDate = !empty($input['start_date']) ? $input['start_date'] : date('Y-m-d');
        $endDate = !empty($input['end_date']) ? $input['end_date'] : date('Y-m-d', strtotime('+6 months'));
        $status = $input['status'] ?? 'active';

        if (empty($batchName)) {
            echo json_encode(['status' => 'error', 'message' => 'Nama batch wajib diisi']);
            break;
        }
        if (!ac_one($conn,'SELECT id FROM lms_programs WHERE id=?',[$programId])) ac_fail('Program angkatan tidak ditemukan.');
        if (ac_date($endDate)<ac_date($startDate)) ac_fail('Tanggal selesai harus setelah atau sama dengan tanggal mulai.');
        if ($id && ac_one($conn,'SELECT id FROM lms_classes WHERE batch_id=? AND program_id<>? LIMIT 1',[$id,$programId])) {
            ac_fail('Angkatan masih dipakai oleh kelas pada program asal.',409);
        }

        if ($id > 0) {
            $stmt = $conn->prepare("UPDATE lms_batches SET program_id=?, batch_code=?, batch_name=?, start_date=?, end_date=?, status=? WHERE id=?");
            $stmt->bind_param("isssssi", $programId, $batchCode, $batchName, $startDate, $endDate, $status, $id);
        } else {
            $stmt = $conn->prepare("INSERT INTO lms_batches (program_id, batch_code, batch_name, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("isssss", $programId, $batchCode, $batchName, $startDate, $endDate, $status);
        }
        $stmt->execute();
        rs_sync_completed_batches($conn);
        echo json_encode(['status' => 'success', 'message' => 'Batch berhasil disimpan']);
        break;

    case 'delete_batch':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id > 0) {
            if (ac_one($conn,'SELECT id FROM lms_classes WHERE batch_id=? LIMIT 1',[$id])) ac_fail('Angkatan masih dipakai oleh kelas.',409);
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
            if (ac_one($conn,'SELECT id FROM lms_classes WHERE course_id=? LIMIT 1',[$id]) ||
                ac_one($conn,'SELECT id FROM lms_modules WHERE course_id=? LIMIT 1',[$id])) {
                ac_fail('Kurikulum masih memiliki kelas atau bab. Arsipkan kurikulum bila sudah tidak digunakan.',409);
            }
            $conn->query("DELETE FROM lms_courses WHERE id=$id");
            echo json_encode(['status' => 'success', 'message' => 'Course berhasil dihapus']);
        } else {
            echo json_encode(['status' => 'error', 'message' => 'ID course tidak valid']);
        }
        break;

    case 'save_module':
    case 'delete_module':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $input['action'] = $action;
        if ($action === 'delete_module') {
            $input['id'] = ac_id($input['id'] ?? $_GET['id'] ?? null, 'Bab');
            $module = ac_one($conn, 'SELECT course_id FROM lms_modules WHERE id=?', [$input['id']]);
            if (!$module) ac_fail('Bab tidak ditemukan.', 404);
            $input['course_id'] = $module['course_id'];
        }
        $module = lc_save_module($conn,$adminActor,ac_id($input['course_id'] ?? null, 'Kurikulum'),$input);
        ed_respond(200,['status'=>'success','message'=>$action === 'delete_module' ? 'Bab dihapus.' : 'Bab tersimpan.', 'data'=>$module]);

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
        rs_sync_completed_batches($conn);
        $sensei = ac_rows($conn, "SELECT e.id,e.id AS employee_id,s.id AS profile_id,u.id AS user_id,
            e.employee_code AS nip,e.full_name AS name_romaji,COALESCE(s.name_kanji,'') AS name_kanji,
            COALESCE(s.teacher_type,'local') AS teacher_type,COALESCE(s.jlpt_cert,'') AS jlpt_cert,
            COALESCE(s.specialization,'') AS specialization,e.position AS position,
            COALESCE((SELECT GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ')
              FROM lms_teaching_assignments ta JOIN lms_classes c ON c.id=ta.class_id
              LEFT JOIN lms_batches b ON b.id=c.batch_id
              WHERE ta.sensei_user_id=u.id AND ta.is_active=1 AND ta.starts_on<=CURDATE()
                AND (ta.ends_on IS NULL OR ta.ends_on>=CURDATE()) AND c.status='active'
                AND (c.batch_id IS NULL OR (b.status='active' AND (b.end_date IS NULL OR b.end_date>=CURDATE())))), '') AS assigned_classes,
            u.email,e.phone,e.photo_url AS photo,COALESCE(s.total_teaching_hours,0) AS total_teaching_hours,
            COALESCE(s.rating,0) AS rating,IF(u.is_active=1,'active','inactive') AS employee_status,
            IF(c.password_hash IS NULL,0,1) AS has_lms_password,COALESCE(c.is_active,0) AS lms_access_active
            FROM employees e JOIN users u ON u.id=e.user_id JOIN roles r ON r.id=u.role_id
            LEFT JOIN lms_sensei s ON s.user_id=u.id LEFT JOIN lms_sensei_credentials c ON c.user_id=u.id
            WHERE r.name IN ('sensei','sensei_intensif') ORDER BY e.full_name ASC");
        echo json_encode(['status' => 'success', 'data' => $sensei]);
        break;

    case 'save_sensei':
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($input['profile_id'] ?? 0);
        $userId = (int)($input['user_id'] ?? 0);
        $name_kanji = $input['name_kanji'] ?? '';
        $teacher_type = $input['teacher_type'] ?? 'local';
        $jlpt_cert = $input['jlpt_cert'] ?? 'N2';
        $specialization = $input['specialization'] ?? '';
        $assigned_classes = $input['assigned_classes'] ?? '';
        $photo = $input['photo'] ?? null;
        $status = $input['status'] ?? 'active';
        $email = trim((string)($input['email'] ?? ''));
        if ($userId < 1 && $email !== '') {
            $match = ac_one($conn, "SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id JOIN employees e ON e.user_id=u.id WHERE LOWER(TRIM(u.email))=LOWER(?) AND r.name IN ('sensei','sensei_intensif') LIMIT 1", [$email]);
            $userId = (int)($match['id'] ?? 0);
        }
        $employee = ac_one($conn, "SELECT e.id,e.employee_code,e.full_name,e.phone,e.photo_url,u.id AS user_id,u.email,u.is_active,r.name AS role_name
            FROM employees e JOIN users u ON u.id=e.user_id JOIN roles r ON r.id=u.role_id
            WHERE u.id=? AND r.name IN ('sensei','sensei_intensif') LIMIT 1", [$userId]);
        if (!$employee) ac_fail('Data sensei harus berasal dari Manajemen Karyawan dengan role Sensei.', 409);
        if ($id > 0) {
            $existing = ac_one($conn,'SELECT id FROM lms_sensei WHERE id=? AND user_id=? LIMIT 1',[$id,$userId]);
            if (!$existing) ac_fail('Data profil LMS tidak sesuai dengan karyawan sensei.',403);
            ac_query($conn,'UPDATE lms_sensei SET name_kanji=?,teacher_type=?,jlpt_cert=?,specialization=?,assigned_classes=?,status=? WHERE id=?',[$name_kanji,$teacher_type,$jlpt_cert,$specialization,$assigned_classes,$status,$id]);
        } else {
            $existing = ac_one($conn,'SELECT id FROM lms_sensei WHERE user_id=? LIMIT 1',[$userId]);
            if ($existing) {
                ac_query($conn,'UPDATE lms_sensei SET name_kanji=?,teacher_type=?,jlpt_cert=?,specialization=?,assigned_classes=?,status=? WHERE id=?',[$name_kanji,$teacher_type,$jlpt_cert,$specialization,$assigned_classes,$status,(int)$existing['id']]);
            } else {
                ac_query($conn,'INSERT INTO lms_sensei(user_id,nip,name_romaji,name_kanji,teacher_type,jlpt_cert,specialization,assigned_classes,email,phone,photo,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[(int)$employee['user_id'],$employee['employee_code'],$employee['full_name'],$name_kanji,$teacher_type,$jlpt_cert,$specialization,$assigned_classes,$employee['email'],$employee['phone'],$employee['photo_url'],$status]);
            }
        }
        echo json_encode(['status' => 'success', 'message' => 'Pengaturan LMS sensei berhasil disimpan']);
        break;

    case 'set_sensei_password':
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $userId = (int)($input['user_id'] ?? 0);
        $password = $input['password'] ?? '';
        if ($userId < 1 || !is_string($password)) ac_fail('Data sensei tidak valid.');
        if (strlen($password) < 12 || strlen($password) > 72 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/[0-9]/', $password)) {
            ac_fail('Sandi LMS harus 12–72 karakter dan memuat huruf serta angka.');
        }
        $sensei = ac_one($conn, "SELECT u.id AS user_id,u.is_active,r.name AS role_name FROM users u JOIN roles r ON r.id=u.role_id JOIN employees e ON e.user_id=u.id WHERE u.id=? AND r.name IN ('sensei','sensei_intensif') LIMIT 1", [$userId]);
        if (!$sensei) ac_fail('Akun tidak terhubung ke karyawan dengan role sensei.', 409);
        if (!in_array(strtolower((string)$sensei['role_name']), ['sensei','sensei_intensif'], true)) ac_fail('Role akun bukan sensei.', 409);
        if ((int)$sensei['is_active'] !== 1) ac_fail('Akun sensei sedang nonaktif. Aktifkan akun melalui pengelolaan akun LMS terlebih dahulu.', 409);
        ac_query($conn, 'INSERT INTO lms_sensei_credentials(user_id,password_hash,must_change_password,is_active) VALUES(?,?,0,1) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),must_change_password=0,is_active=1,updated_at=NOW()', [(int)$sensei['user_id'],password_hash($password,PASSWORD_DEFAULT)]);
        echo json_encode(['status'=>'success','message'=>'Sandi LMS Sensei berhasil disimpan.']);
        break;

    case 'set_sensei_access':
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $userId = (int)($input['user_id'] ?? 0);
        $active = $input['is_active'] ?? null;
        if ($userId < 1 || !in_array($active, [0,1,'0','1'], true)) ac_fail('Status akses sensei tidak valid.');
        $active = (int)$active;
        $sensei = ac_one($conn, "SELECT u.id,u.is_active FROM users u JOIN roles r ON r.id=u.role_id JOIN employees e ON e.user_id=u.id WHERE u.id=? AND r.name IN ('sensei','sensei_intensif') LIMIT 1", [$userId]);
        if (!$sensei) ac_fail('Akun tidak terhubung ke karyawan dengan role sensei.', 409);
        if ((int)$sensei['is_active'] !== 1) ac_fail('Akun karyawan sedang nonaktif.');
        if ($active && !ac_one($conn,'SELECT user_id FROM lms_sensei_credentials WHERE user_id=? AND password_hash IS NOT NULL',[$userId])) {
            ac_fail('Atur sandi LMS terlebih dahulu sebelum mengaktifkan akses.');
        }
        ac_query($conn,'INSERT INTO lms_sensei_credentials(user_id,password_hash,must_change_password,is_active) VALUES(?,NULL,0,?) ON DUPLICATE KEY UPDATE is_active=VALUES(is_active),updated_at=NOW()',[$userId,$active]);
        echo json_encode(['status'=>'success','message'=>$active?'Akses LMS sensei diaktifkan.':'Akses LMS sensei dinonaktifkan.']);
        break;

    case 'set_student_password':
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $studentId = (int)($input['student_id'] ?? 0);
        $password = $input['password'] ?? '';
        if ($studentId < 1 || !is_string($password)) ac_fail('Data siswa tidak valid.');
        if (strlen($password) < 12 || strlen($password) > 72 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/[0-9]/', $password)) {
            ac_fail('Sandi LMS harus 12–72 karakter dan memuat huruf serta angka.');
        }
        $credentialResult = ac_atomic($conn, function () use ($conn, $studentId, $password) {
            $profile = ac_one($conn, 'SELECT id,user_id,email,nama_lengkap FROM peserta_intensif WHERE id=? FOR UPDATE', [$studentId]);
            if (!$profile) ac_fail('Data siswa tidak ditemukan.', 404);
            $user = null;
            if (!empty($profile['user_id'])) {
                $user = ac_one($conn, 'SELECT u.id,u.is_active,r.name AS role_name FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? FOR UPDATE', [(int)$profile['user_id']]);
            } elseif (filter_var((string)$profile['email'], FILTER_VALIDATE_EMAIL)) {
                $matches = ac_rows($conn, 'SELECT u.id,u.is_active,r.name AS role_name FROM users u JOIN roles r ON r.id=u.role_id WHERE LOWER(TRIM(u.email))=LOWER(TRIM(?)) FOR UPDATE', [(string)$profile['email']]);
                if (count($matches) > 1) ac_fail('Email siswa terhubung ke lebih dari satu akun. Periksa relasi akun terlebih dahulu.', 409);
                $user = $matches[0] ?? null;
            }
            if ($user && !in_array(strtolower((string)$user['role_name']), ['peserta_intensif','siswa'], true)) {
                ac_fail('Email siswa sudah digunakan oleh akun dengan role lain.', 409);
            }
            if (!$user) {
                $email = trim((string)$profile['email']);
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) ac_fail('Isi email siswa yang valid sebelum membuat akses LMS.');
                $role = ac_one($conn, "SELECT id FROM roles WHERE name='peserta_intensif' LIMIT 1");
                if (!$role) $role = ac_one($conn, "SELECT id FROM roles WHERE name='siswa' LIMIT 1");
                if (!$role) ac_fail('Role siswa belum tersedia. Hubungi administrator.', 503);
                $placeholderHash = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
                ac_query($conn, 'INSERT INTO users(email,password_hash,role_id,is_active,created_at,updated_at) VALUES(?,?,?,?,NOW(),NOW())', [$email,$placeholderHash,(int)$role['id'],1]);
                $user = ['id'=>(int)$conn->insert_id,'is_active'=>1,'role_name'=>'peserta_intensif'];
            }
            if ((int)$user['is_active'] !== 1) ac_fail('Akun siswa sedang nonaktif. Aktifkan akun siswa terlebih dahulu.', 409);
            ac_query($conn, 'UPDATE peserta_intensif SET user_id=? WHERE id=? AND (user_id IS NULL OR user_id=?)', [(int)$user['id'],$studentId,(int)$user['id']]);
            ac_query($conn, 'INSERT INTO lms_student_credentials(user_id,password_hash,must_change_password,is_active) VALUES(?,?,1,1) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),must_change_password=1,is_active=1,updated_at=NOW()', [(int)$user['id'],password_hash($password,PASSWORD_DEFAULT)]);
            return ['user_id'=>(int)$user['id']];
        });
        echo json_encode(['status'=>'success','message'=>'Sandi LMS siswa berhasil diatur. Siswa diminta menggantinya setelah login pertama.']);
        break;

    case 'students':
        $syncInfo = null;
        $filter = $_GET['filter'] ?? 'all';
        $sql = "
            SELECT 
                p.id, p.nis, p.nama_lengkap, p.no_ktp, p.email, p.no_wa, p.level, p.batch, p.program, p.alamat, p.foto_profil, p.status as raw_status, p.created_at, p.metode_pembayaran, p.total_biaya,
                u.id AS user_id,u.is_active AS account_active,ur.name AS account_role,lc.password_hash AS lms_password_hash,lc.is_active AS lms_access_active,
                c.id as class_id,
                c.name as class_name,
                COALESCE(
                    (SELECT inv.status FROM billing_invoices inv WHERE (BINARY inv.meta_json LIKE BINARY CONCAT('%\"web_id\":', p.web_id, '%') OR inv.id = p.nis OR BINARY inv.customer = BINARY p.nama_lengkap) ORDER BY inv.id DESC LIMIT 1),
                    'No Invoice'
                ) as invoice_status,
                COALESCE(
                    (SELECT SUM(bp.jumlah) FROM billing_pembayaran bp JOIN billing_invoices inv2 ON bp.noInv = inv2.id WHERE (BINARY inv2.meta_json LIKE BINARY CONCAT('%\"web_id\":', p.web_id, '%') OR inv2.id = p.nis OR BINARY inv2.customer = BINARY p.nama_lengkap) AND LOWER(TRIM(bp.statusVerif)) IN ('terverifikasi', 'verified')),
                    0
                ) as total_paid
            FROM peserta_intensif p
            LEFT JOIN users u ON u.id=p.user_id OR (p.user_id IS NULL AND LOWER(TRIM(u.email))=LOWER(TRIM(p.email)))
            LEFT JOIN roles ur ON ur.id=u.role_id AND ur.name IN ('peserta_intensif','siswa')
            LEFT JOIN lms_student_credentials lc ON lc.user_id=u.id
            LEFT JOIN lms_class_enrollments ce ON ce.id = (
                SELECT ce2.id FROM lms_class_enrollments ce2
                WHERE ce2.student_id=p.id AND ce2.status='active' AND ce2.joined_on<=CURDATE()
                  AND (ce2.left_on IS NULL OR ce2.left_on>=CURDATE())
                ORDER BY ce2.joined_on DESC,ce2.id DESC LIMIT 1
            )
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
                if (in_array($rawStat, ['aktif','active','nonaktif','inactive','nonaktif (sinkron)','lulus program'], true)) {
                    $isOfficialStudent = true;
                    if (in_array($rawStat,['nonaktif','inactive','nonaktif (sinkron)'],true)) $statusFormatted = 'Nonaktif';
                    elseif ($rawStat==='lulus program') $statusFormatted = 'Lulus Program';
                    elseif (!$hasPaid) $statusFormatted = 'Aktif';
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
                $photo = trim((string)($row['foto_profil'] ?? ''));
                if ($photo !== '' && !preg_match('~^(?:https?:)?//|^data:image/~i', $photo)) {
                    $photo = 'https://creativabridging.com/' . ltrim($photo, '/');
                }

                $students[] = [
                    'id' => (int)$row['id'],
                    'studentId' => $row['nis'] ?: ('TGCJ' . date('ym') . str_pad($row['id'], 3, '0', STR_PAD_LEFT)),
                    'name' => $row['nama_lengkap'],
                    'nik' => $row['no_ktp'] ?: '',
                    'program' => $row['program'] ?: 'Program Intensif',
                    'classId' => $classId,
                    'classRoom' => $className ?: 'Belum Ditentukan',
                    'isEnrolled' => !empty($className),
                    'status' => $statusFormatted,
                    'rawStatus' => $row['raw_status'],
                    'paymentStatus' => $paymentStatus,
                    'isOfficialStudent' => $isOfficialStudent,
                    'totalPaid' => $paid,
                    'joinDate' => $row['created_at'] ? date('d M Y', strtotime($row['created_at'])) : '',
                    'email' => $row['email'],
                    'avatar' => $photo ?: null,
                    'userId' => !empty($row['account_role']) ? (int)$row['user_id'] : null,
                    'hasLmsAccount' => !empty($row['account_role']),
                    'hasLmsPassword' => !empty($row['lms_password_hash']),
                    'phone' => $row['no_wa'],
                    'address' => $row['alamat'] ?? '',
                    'attendanceRate' => null,
                    'gpa' => null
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
            if (!in_array($actor['role'] ?? '', ['admin', 'super_admin', 'owner', 'director', 'direktur', 'admin_lms', 'lms_admin', 'lpk'], true)) {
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
