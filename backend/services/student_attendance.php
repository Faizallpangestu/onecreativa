<?php
require_once __DIR__.'/relationships.php';

function lmsa_ensure_schema(mysqli $db): void {
    static $ready = false;
    if ($ready) return;
    $db->query("CREATE TABLE IF NOT EXISTS lms_student_badges (
        student_id INT(10) UNSIGNED NOT NULL PRIMARY KEY,
        barcode_token CHAR(48) NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        issued_by INT(10) UNSIGNED NULL,
        issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        rotated_at DATETIME NULL,
        UNIQUE KEY uq_lms_student_badge_token (barcode_token),
        CONSTRAINT fk_lms_student_badge_issuer FOREIGN KEY (issued_by) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $db->query("CREATE TABLE IF NOT EXISTS lms_student_daily_attendance (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        student_id INT(10) UNSIGNED NOT NULL,
        attendance_date DATE NOT NULL,
        check_in_at DATETIME NULL,
        check_out_at DATETIME NULL,
        check_in_by INT(10) UNSIGNED NULL,
        check_out_by INT(10) UNSIGNED NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'hadir',
        source VARCHAR(32) NOT NULL DEFAULT 'navuda_card',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_lms_student_daily_date (student_id,attendance_date),
        KEY idx_lms_student_daily_date (attendance_date,check_in_at),
        CONSTRAINT fk_lms_student_daily_checkin_by FOREIGN KEY (check_in_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_lms_student_daily_checkout_by FOREIGN KEY (check_out_by) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $ready = true;
}

function lmsa_admin(array $actor): bool { return rs_admin($actor); }

function lmsa_badge(mysqli $db, int $studentId, ?int $issuerId = null, bool $rotate = false): array {
    return ac_atomic($db, function () use ($db, $studentId, $issuerId, $rotate) {
        $student = ac_one($db, "SELECT p.id,p.user_id,p.nis,p.nama_lengkap,p.status,u.is_active AS user_active
            FROM peserta_intensif p LEFT JOIN users u ON u.id=p.user_id WHERE p.id=?
              AND LOWER(COALESCE(p.program,'')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching' FOR UPDATE", [$studentId]);
        if (!$student || !in_array(strtolower(trim((string)$student['status'])), ['aktif','active'], true)
            || ($student['user_id'] && (int)$student['user_active'] !== 1)) {
            ac_fail('Siswa aktif tidak ditemukan atau akun siswa sedang nonaktif.', 404);
        }
        $badge = ac_one($db, 'SELECT * FROM lms_student_badges WHERE student_id=? FOR UPDATE', [$studentId]);
        if (!$badge || $rotate || (int)$badge['is_active'] !== 1) {
            $token = bin2hex(random_bytes(24));
            if ($badge) {
                ac_query($db, 'UPDATE lms_student_badges SET barcode_token=?,is_active=1,issued_by=?,issued_at=NOW(),rotated_at=NOW() WHERE student_id=?', [$token,$issuerId,$studentId]);
            } else {
                ac_query($db, 'INSERT INTO lms_student_badges(student_id,barcode_token,is_active,issued_by) VALUES(?,?,1,?)', [$studentId,$token,$issuerId]);
            }
        } else {
            $token = (string)$badge['barcode_token'];
        }
        return ['student_id'=>$studentId,'token'=>$token,'nis'=>$student['nis'],'name'=>$student['nama_lengkap']];
    });
}

function lmsa_records(mysqli $db, string $date): array {
    return ac_rows($db, "SELECT a.id,a.student_id,a.attendance_date,a.check_in_at,a.check_out_at,a.status,a.source,
        p.nama_lengkap AS student_name,p.nis,p.level,p.batch,
        (SELECT GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ')
         FROM lms_class_enrollments ce JOIN lms_classes c ON c.id=ce.class_id
         WHERE ce.student_id=p.id AND ce.status='active' AND ce.joined_on<=a.attendance_date
           AND (ce.left_on IS NULL OR ce.left_on>=a.attendance_date)) AS class_name
        FROM lms_student_daily_attendance a LEFT JOIN peserta_intensif p ON p.id=a.student_id
        WHERE a.attendance_date=? ORDER BY a.check_in_at,a.id", [$date]);
}

function lmsa_scan(mysqli $db, array $actor, string $token, string $direction): array {
    if (!lmsa_admin($actor)) ac_fail('Pencatatan barcode harian hanya dapat dilakukan Admin LMS.', 403);
    if (!preg_match('/^[a-f0-9]{48}$/D', $token)) ac_fail('Barcode kartu tidak valid.');
    if (!in_array($direction, ['in','out'], true)) ac_fail('Pilih arah absensi masuk atau pulang.');
    $now = new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta'));
    $date = $now->format('Y-m-d');
    return ac_atomic($db, function () use ($db,$actor,$token,$direction,$now,$date) {
        $student = ac_one($db, "SELECT p.id,p.user_id,p.nama_lengkap,p.nis,p.status,u.is_active AS user_active
            FROM lms_student_badges b JOIN peserta_intensif p ON p.id=b.student_id
            LEFT JOIN users u ON u.id=p.user_id
            WHERE b.barcode_token=? AND b.is_active=1
              AND LOWER(COALESCE(p.program,'')) NOT REGEXP 'alumni|sotsugyo|shotsugyo|matching' FOR UPDATE", [$token]);
        if (!$student || !in_array(strtolower(trim((string)$student['status'])), ['aktif','active'], true)
            || ($student['user_id'] && (int)$student['user_active'] !== 1)) {
            ac_fail('Barcode tidak terdaftar atau siswa tidak aktif.', 404);
        }
        $studentId = (int)$student['id'];
        $row = ac_one($db, 'SELECT * FROM lms_student_daily_attendance WHERE student_id=? AND attendance_date=? FOR UPDATE', [$studentId,$date]);
        $stamp = $now->format('Y-m-d H:i:s');
        if ($direction === 'in') {
            if ($row && $row['check_in_at']) ac_fail('Siswa ini sudah tercatat masuk hari ini.', 409);
            if ($row) {
                ac_query($db, "UPDATE lms_student_daily_attendance SET check_in_at=?,check_in_by=?,status='hadir',source='navuda_card' WHERE id=?", [$stamp,(int)$actor['id'],(int)$row['id']]);
            } else {
                ac_query($db, "INSERT INTO lms_student_daily_attendance(student_id,attendance_date,check_in_at,check_in_by,status,source) VALUES(?,?,?,?,'hadir','navuda_card')", [$studentId,$date,$stamp,(int)$actor['id']]);
            }
        } else {
            if (!$row || !$row['check_in_at']) ac_fail('Siswa belum tercatat masuk hari ini.');
            if ($row['check_out_at']) ac_fail('Siswa ini sudah tercatat pulang hari ini.', 409);
            ac_query($db, 'UPDATE lms_student_daily_attendance SET check_out_at=?,check_out_by=? WHERE id=?', [$stamp,(int)$actor['id'],(int)$row['id']]);
        }
        $saved = ac_one($db, 'SELECT * FROM lms_student_daily_attendance WHERE student_id=? AND attendance_date=?', [$studentId,$date]);
        rs_audit($db,$actor,'lms_student_daily_attendance',(string)$saved['id'],$direction==='in'?'check_in':'check_out',['student_id'=>$studentId,'attendance_date'=>$date,'source'=>'navuda_card']);
        return ['attendance'=>$saved,'student'=>['id'=>$studentId,'name'=>$student['nama_lengkap'],'nis'=>$student['nis']],'direction'=>$direction];
    });
}
