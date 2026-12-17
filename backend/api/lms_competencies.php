<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/lms_classroom.php';

$actor = rs_start($conn);
$method = $_SERVER['REQUEST_METHOD'];
$payload = $method === 'POST' ? json_decode(file_get_contents('php://input'),true) : $_GET;
if (!is_array($payload)) ac_fail('Data kompetensi tidak valid.');
$classId = ac_id($payload['class_id'] ?? null,'Kelas');
$class = lc_class($conn,$actor,$classId);
$teacher = rs_teacher($actor);
$selectedStudentId = empty($payload['student_id']) ? null : ac_id($payload['student_id'],'Siswa');
$learners = $teacher ? ac_rows($conn,"SELECT p.id,p.user_id,p.nama_lengkap AS name FROM peserta_intensif p
    JOIN lms_class_enrollments e ON e.student_id=p.id AND e.class_id=? AND e.status IN ('active','completed')
    JOIN users u ON u.id=p.user_id JOIN roles r ON r.id=u.role_id AND r.name IN ('peserta_intensif','siswa')
    ORDER BY p.nama_lengkap",[$classId]) : [];
$userId = $teacher ? 0 : (int)$actor['id'];
if ($teacher && $selectedStudentId) {
    foreach ($learners as $student) {
        if ((int)$student['id'] === $selectedStudentId) {
            $userId = (int)$student['user_id'];
            break;
        }
    }
    if (!$userId) ac_fail('Siswa tidak terdaftar di kelas ini.',403);
}
if ($method === 'GET') {
    $targets = ac_rows($conn,"SELECT c.id,c.code,c.category,c.can_do_text,c.jf_level,
        COALESCE(p.status,'not_started') AS status FROM lms_competencies c
        LEFT JOIN lms_student_competencies p ON p.competency_id=c.id AND p.user_id=?
        WHERE c.jlpt_level=? ORDER BY c.category,c.code",[$userId,$class['level']]);
    ed_respond(200,['status'=>'success','data'=>['targets'=>$targets,'students'=>$learners]]);
}
if ($method !== 'POST') ac_fail('Metode tidak diizinkan.',405);
if (!$teacher || !$userId || $class['status']==='closed') ac_fail('Pilih siswa dari kelas yang Anda kelola.',403);
$competencyId = ac_id($payload['competency_id'] ?? null,'Target kemampuan');
$status = $payload['status'] ?? '';
if (!in_array($status,['not_started','in_progress','achieved','mastered'],true) ||
    !ac_one($conn,'SELECT id FROM lms_competencies WHERE id=? AND jlpt_level=?',[$competencyId,$class['level']])) {
    ac_fail('Target kemampuan atau status tidak valid.');
}
ac_atomic($conn,function () use ($conn,$actor,$classId,$userId,$competencyId,$status) {
    $achievedAt = in_array($status,['achieved','mastered'],true) ? date('Y-m-d H:i:s') : null;
    ac_query($conn,'INSERT INTO lms_student_competencies(user_id,competency_id,status,achieved_at,verified_by)
        VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status),achieved_at=VALUES(achieved_at),verified_by=VALUES(verified_by)',
        [$userId,$competencyId,$status,$achievedAt,(int)$actor['id']]);
    rs_audit($conn,$actor,'class_competency',$competencyId,'updated',['class_id'=>$classId,'student_user_id'=>$userId,'status'=>$status]);
});
ed_respond(200,['status'=>'success','data'=>['status'=>$status]]);
