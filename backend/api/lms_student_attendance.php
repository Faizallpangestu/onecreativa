<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../services/student_attendance.php';

$actor = rs_start($conn);
lmsa_ensure_schema($conn);
$action = (string)($_GET['action'] ?? 'records');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'GET' && $action === 'badge') {
    if (rs_learner($actor)) {
        $profile = rs_student($conn,$actor);
        $badge = lmsa_badge($conn,(int)$profile['id']);
    } else {
        if (!lmsa_admin($actor)) ac_fail('Barcode siswa hanya dapat dibuka oleh siswa atau Admin LMS.', 403);
        $studentId = ac_id($_GET['student_id'] ?? null,'ID siswa');
        $badge = lmsa_badge($conn,$studentId,(int)$actor['id']);
    }
    ed_respond(200, ['status'=>'success','data'=>$badge]);
}

if ($method === 'GET' && $action === 'records') {
    if (!lmsa_admin($actor)) ac_fail('Rekap absensi harian hanya dapat dilihat Admin LMS.', 403);
    $date = (string)($_GET['date'] ?? (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->format('Y-m-d'));
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date)) ac_fail('Tanggal absensi tidak valid.');
    $total = (int)(ac_one($conn, "SELECT COUNT(*) AS total FROM peserta_intensif p
        WHERE LOWER(COALESCE(p.status,'')) IN ('aktif','active')
          AND LOWER(COALESCE(p.program,'')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching'")['total'] ?? 0);
    ed_respond(200, ['status'=>'success','data'=>['records'=>lmsa_records($conn,$date),'total_students'=>$total]]);
}

if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
    if (!is_array($input)) ac_fail('Data presensi tidak valid.');
    if (($input['action'] ?? '') === 'scan') {
        $result = lmsa_scan($conn,$actor,(string)($input['token'] ?? ''),(string)($input['direction'] ?? ''));
        ed_respond(200, ['status'=>'success','message'=>$result['direction']==='in'?'Siswa berhasil dicatat masuk.':'Siswa berhasil dicatat pulang.','data'=>$result]);
    }
    if (($input['action'] ?? '') === 'reissue_badge') {
        if (!lmsa_admin($actor)) ac_fail('Penerbitan ulang kartu hanya dapat dilakukan Admin LMS.', 403);
        $studentId = ac_id($input['student_id'] ?? null,'ID siswa');
        $badge = lmsa_badge($conn,$studentId,(int)$actor['id'],true);
        rs_audit($conn,$actor,'lms_student_badge',(string)$studentId,'reissued',['student_id'=>$studentId]);
        ed_respond(200, ['status'=>'success','message'=>'Barcode baru diterbitkan. Barcode lama sudah tidak berlaku.','data'=>$badge]);
    }
}

header('Allow: GET, POST');
ac_fail('Metode atau aksi absensi tidak diizinkan.', 405);
