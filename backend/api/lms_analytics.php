<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/relationships.php';

$actor = rs_start($conn);
if (!rs_teacher($actor)) ac_fail('Laporan LMS hanya tersedia untuk Admin LMS dan sensei.', 403);

$classScope = rs_class_filter($actor, 'c');
$students = ac_rows($conn, "SELECT p.id AS student_id,p.user_id,p.nis,p.nama_lengkap AS student_name,
    p.batch,c.id AS class_id,c.name AS class_name,c.level,c.course_id,co.title AS course_title,
    COUNT(DISTINCT a.id) AS total_activities,
    COUNT(DISTINCT CASE WHEN ac.status IN ('completed','passed') THEN a.id END) AS completed_activities,
    cc.progress_percent AS course_progress,
    (SELECT e.progress_percent FROM lms_enrollments e WHERE e.class_id=c.id AND e.user_id=p.user_id
        ORDER BY e.id DESC LIMIT 1) AS enrollment_progress
    FROM lms_class_enrollments ce
    JOIN lms_classes c ON c.id=ce.class_id
    JOIN peserta_intensif p ON p.id=ce.student_id
    LEFT JOIN lms_courses co ON co.id=c.course_id
    LEFT JOIN lms_modules m ON m.course_id=c.course_id
    LEFT JOIN lms_lessons l ON l.module_id=m.id
    LEFT JOIN lms_activities a ON a.lesson_id=l.id AND a.is_mandatory=1
    LEFT JOIN lms_activity_completions ac ON ac.activity_id=a.id AND ac.user_id=p.user_id
    LEFT JOIN lms_course_completions cc ON cc.user_id=p.user_id AND cc.course_id=c.course_id
    WHERE {$classScope}
      AND COALESCE(c.status,'active')<>'closed'
      AND LOWER(COALESCE(ce.status,'active')) IN ('active','completed')
      AND (ce.status='completed' OR (ce.joined_on<=CURDATE() AND (ce.left_on IS NULL OR ce.left_on>=CURDATE())))
      AND LOWER(COALESCE(p.program,'')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching'
      AND LOWER(COALESCE(p.status,'')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching'
    GROUP BY p.id,p.user_id,p.nis,p.nama_lengkap,p.batch,c.id,c.name,c.level,c.course_id,co.title,cc.progress_percent
    ORDER BY c.name,p.nama_lengkap");

$classesById = [];
foreach ($students as &$student) {
    $total = (int)$student['total_activities'];
    $completed = (int)$student['completed_activities'];
    $storedProgress = $student['course_progress'] ?? $student['enrollment_progress'];
    $student['progress_percent'] = $storedProgress !== null && (float)$storedProgress > 0
        ? round((float)$storedProgress, 1)
        : ($total > 0 ? round(($completed / $total) * 100, 1) : ($storedProgress !== null ? round((float)$storedProgress, 1) : null));
    $student['total_activities'] = $total;
    $student['completed_activities'] = $completed;
    $student['progress_percent'] = $student['progress_percent'] === null ? null : min(100, max(0, $student['progress_percent']));
    $classId = (int)$student['class_id'];
    if (!isset($classesById[$classId])) {
        $classesById[$classId] = [
            'class_id'=>$classId,'class_name'=>$student['class_name'],'level'=>$student['level'],
            'course_title'=>$student['course_title'],'student_count'=>0,'students_with_progress'=>0,
            'progress_sum'=>0.0,'total_activities'=>0,'completed_activities'=>0
        ];
    }
    $classesById[$classId]['student_count']++;
    $classesById[$classId]['total_activities'] += $total;
    $classesById[$classId]['completed_activities'] += $completed;
    if ($student['progress_percent'] !== null) {
        $classesById[$classId]['students_with_progress']++;
        $classesById[$classId]['progress_sum'] += $student['progress_percent'];
    }
}
unset($student);

$classes = array_values(array_map(static function (array $class): array {
    $class['average_progress'] = $class['students_with_progress']
        ? round($class['progress_sum'] / $class['students_with_progress'], 1)
        : null;
    unset($class['progress_sum']);
    return $class;
}, $classesById));

$kaiwa = ac_rows($conn, "SELECT ks.user_id,p.nama_lengkap AS student_name,
    COUNT(*) AS session_count,AVG(ks.score_overall) AS average_score,
    AVG(ks.score_grammar) AS grammar,AVG(ks.score_vocabulary) AS vocabulary,
    AVG(ks.score_fluency) AS fluency,AVG(ks.score_naturalness) AS naturalness,
    MAX(ks.created_at) AS last_session
    FROM lms_kaiwa_sessions ks
    JOIN peserta_intensif p ON p.user_id=ks.user_id
    WHERE ks.status='evaluated'
      AND EXISTS (
        SELECT 1 FROM lms_class_enrollments ce
        JOIN lms_classes c ON c.id=ce.class_id
        WHERE ce.student_id=p.id AND LOWER(COALESCE(ce.status,'active')) IN ('active','completed')
          AND COALESCE(c.status,'active')<>'closed'
          AND LOWER(COALESCE(p.program,'')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching'
          AND LOWER(COALESCE(p.status,'')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching'
          AND (ks.course_id IS NULL OR c.course_id=ks.course_id)
          AND {$classScope}
      )
    GROUP BY ks.user_id,p.nama_lengkap ORDER BY average_score DESC,session_count DESC,p.nama_lengkap");

$kaiwaSummary = ['session_count'=>0,'average_score'=>null,'grammar'=>null,'vocabulary'=>null,'fluency'=>null,'naturalness'=>null];
if ($kaiwa) {
    foreach (['session_count','average_score','grammar','vocabulary','fluency','naturalness'] as $field) {
        $values = array_values(array_filter(array_map(static fn($row) => $row[$field] ?? null, $kaiwa), static fn($value) => $value !== null));
        if (!$values) continue;
        $kaiwaSummary[$field] = $field === 'session_count'
            ? array_sum(array_map('intval', $values))
            : round(array_sum(array_map('floatval', $values)) / count($values), 1);
    }
}

$progressValues = array_values(array_filter(array_column($students,'progress_percent'), static fn($value) => $value !== null));
$academic = [
    'student_count'=>count($students),
    'class_count'=>count($classes),
    'students_with_progress'=>count($progressValues),
    'average_progress'=>$progressValues ? round(array_sum($progressValues) / count($progressValues),1) : null,
    'completed_activities'=>array_sum(array_column($students,'completed_activities')),
    'total_activities'=>array_sum(array_column($students,'total_activities')),
    'kaiwa_sessions'=>$kaiwaSummary['session_count'],
];

ed_respond(200,['status'=>'success','data'=>[
    'students'=>$students,
    'classes'=>$classes,
    'kaiwa'=>['summary'=>$kaiwaSummary,'students'=>$kaiwa],
    'academic'=>$academic,
]]);
