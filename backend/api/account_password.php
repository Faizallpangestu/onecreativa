<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../services/employee_directory.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    ac_fail('Metode tidak diizinkan.', 405);
}

$actor = ed_start($conn);
$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) ac_fail('Data sandi tidak valid.');
$current = $data['current_password'] ?? '';
$next = $data['new_password'] ?? '';
$confirm = $data['confirm_password'] ?? '';
if (!is_string($current) || !is_string($next) || !is_string($confirm)) ac_fail('Data sandi tidak valid.');
if (strlen($next) < 12 || strlen($next) > 72 || !preg_match('/[A-Za-z]/', $next) || !preg_match('/[0-9]/', $next)) {
    ac_fail('Sandi baru harus 12–72 karakter dan memuat huruf serta angka.');
}
if (!hash_equals($next, $confirm)) ac_fail('Konfirmasi sandi tidak sama.');

$isLmsSensei = (string)($actor['auth_context'] ?? '') === 'lms_sensei';
$isLmsStudent = (string)($actor['auth_context'] ?? '') === 'lms_student';
$row = $isLmsSensei
    ? ac_one($conn, 'SELECT c.password_hash FROM lms_sensei_credentials c JOIN users u ON u.id=c.user_id WHERE c.user_id=? AND u.is_active=1', [(int)$actor['id']])
    : ($isLmsStudent
        ? ac_one($conn, 'SELECT c.password_hash FROM lms_student_credentials c JOIN users u ON u.id=c.user_id WHERE c.user_id=? AND u.is_active=1 AND c.is_active=1', [(int)$actor['id']])
        : ac_one($conn, 'SELECT password_hash FROM users WHERE id=? AND is_active=1', [(int)$actor['id']]));
if (!$row) ac_fail('Akun tidak ditemukan atau tidak aktif.', 401);
$oldHash = (string)$row['password_hash'];
$valid = preg_match('/^[a-f0-9]{32}$/Di', $oldHash)
    ? hash_equals(strtolower($oldHash), md5($current))
    : password_verify($current, $oldHash);
if (!$valid) ac_fail('Sandi saat ini tidak sesuai.', 403);
if (password_verify($next, $oldHash) || (preg_match('/^[a-f0-9]{32}$/Di', $oldHash) && hash_equals(strtolower($oldHash), md5($next)))) {
    ac_fail('Gunakan sandi baru yang berbeda dari sandi saat ini.');
}

if ($isLmsSensei) {
    ac_query($conn, 'UPDATE lms_sensei_credentials SET password_hash=?,must_change_password=0,updated_at=NOW() WHERE user_id=?', [password_hash($next, PASSWORD_DEFAULT), (int)$actor['id']]);
} elseif ($isLmsStudent) {
    ac_query($conn, 'UPDATE lms_student_credentials SET password_hash=?,must_change_password=0,updated_at=NOW() WHERE user_id=?', [password_hash($next, PASSWORD_DEFAULT), (int)$actor['id']]);
} else {
    ac_query($conn, 'UPDATE users SET password_hash=?,must_change_password=0,updated_at=NOW() WHERE id=?', [password_hash($next, PASSWORD_DEFAULT), (int)$actor['id']]);
}
echo json_encode(['status'=>'success','message'=>'Sandi berhasil diperbarui.']);
