<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../config/session.php';
require_once __DIR__.'/../services/accounting_core.php';
require_once __DIR__.'/../services/lms_student_accounts.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') ac_fail('Metode tidak diizinkan.', 405);
$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data) || !is_string($data['email'] ?? null) || !is_string($data['password'] ?? null)) ac_fail('Data login tidak valid.');
$identifier = trim($data['email']);
$password = $data['password'];
if ($identifier === '' || strlen($identifier) > 191 || strlen($password) > 1024) ac_fail('Data login tidak valid.');

$query = <<<'SQL'
SELECT u.id,u.email,u.password_hash,u.must_change_password,u.is_active,u.deleted_at,r.name AS role_name,
       COALESCE(NULLIF((SELECT p.nama_lengkap FROM peserta_intensif p WHERE p.user_id=u.id LIMIT 1),''),NULLIF(e.full_name,''),u.email) AS full_name,e.id AS employee_id,
       e.employee_code,e.position,e.gender,e.photo_url AS photo
FROM users u JOIN roles r ON r.id=u.role_id
LEFT JOIN employees e ON e.user_id=u.id
WHERE LOWER(TRIM(u.email))=LOWER(TRIM(?))
LIMIT 2
SQL;
$matches = ac_rows($conn, $query, [$identifier]);
if (!$matches && ac_table($conn, 'peserta_intensif')) {
    $matches = ac_rows($conn, "SELECT u.id,u.email,u.password_hash,u.must_change_password,u.is_active,u.deleted_at,r.name AS role_name,
        COALESCE(NULLIF(p.nama_lengkap,''),u.email) AS full_name,NULL AS employee_id,p.nis AS employee_code,
        NULL AS position,NULL AS gender,p.foto_profil AS photo
        FROM users u JOIN roles r ON r.id=u.role_id JOIN peserta_intensif p ON p.user_id=u.id
        WHERE LOWER(TRIM(p.nis))=LOWER(TRIM(?)) LIMIT 2", [$identifier]);
}
$user = count($matches) === 1 ? $matches[0] : null;
if (!$user || (int)$user['is_active'] !== 1 || !empty($user['deleted_at'])) ac_fail('Email atau sandi LMS tidak valid.', 401);
$role = strtolower(trim((string)$user['role_name']));
$allowed = ['admin','super_admin','owner','lpk','admin_lms','lms_admin','akademik','admin_akademik','sensei','sensei_intensif','peserta_intensif','siswa'];
if (!in_array($role, $allowed, true)) ac_fail('Akun ini tidak memiliki akses portal LMS.', 403);

$mustChange = (int)($user['must_change_password'] ?? 0);
$studentUsesLmsCredential = false;
if (in_array($role, ['sensei','sensei_intensif'], true)) {
    $credential = ac_one($conn, 'SELECT password_hash,must_change_password,is_active FROM lms_sensei_credentials WHERE user_id=?', [(int)$user['id']]);
    if (!$credential || empty($credential['password_hash'])) ac_fail('Sandi LMS sensei belum diatur. Hubungi Admin LMS.', 401);
    if ((int)$credential['is_active'] !== 1) ac_fail('Akses LMS Sensei sedang nonaktif. Hubungi Admin LMS.', 403);
    $valid = password_verify($password, $credential['password_hash']);
    $mustChange = (int)$credential['must_change_password'];
} elseif (in_array($role, ['peserta_intensif','siswa'], true)) {
    $credentialTable = $conn->query("SHOW TABLES LIKE 'lms_student_credentials'");
    $credential = $credentialTable && $credentialTable->num_rows > 0
        ? ac_one($conn, 'SELECT password_hash,must_change_password,is_active FROM lms_student_credentials WHERE user_id=?', [(int)$user['id']])
        : null;
    if ($credential && !empty($credential['password_hash'])) {
        if ((int)$credential['is_active'] !== 1) ac_fail('Akses LMS siswa sedang nonaktif. Hubungi Admin LMS.', 403);
        $valid = password_verify($password, $credential['password_hash']);
        $mustChange = (int)$credential['must_change_password'];
        $studentUsesLmsCredential = true;
    } else {
        $hash = (string)$user['password_hash'];
        $legacy = preg_match('/^[a-f0-9]{32}$/Di', $hash) && hash_equals(strtolower($hash), md5($password));
        $valid = $legacy || password_verify($password, $hash);
        if ($valid && ($legacy || password_needs_rehash($hash, PASSWORD_DEFAULT))) {
            ac_query($conn, 'UPDATE users SET password_hash=? WHERE id=?', [password_hash($password, PASSWORD_DEFAULT), (int)$user['id']]);
        }
    }
} else {
    $hash = (string)$user['password_hash'];
    $legacy = preg_match('/^[a-f0-9]{32}$/Di', $hash) && hash_equals(strtolower($hash), md5($password));
    $valid = $legacy || password_verify($password, $hash);
    if ($valid && ($legacy || password_needs_rehash($hash, PASSWORD_DEFAULT))) {
        ac_query($conn, 'UPDATE users SET password_hash=? WHERE id=?', [password_hash($password, PASSWORD_DEFAULT), (int)$user['id']]);
    }
}
if (!$valid) ac_fail('Email atau sandi LMS tidak valid.', 401);

if (in_array($role, ['peserta_intensif','siswa'], true)) {
    lms_student_accounts_ensure_schema($conn);
    $studentPhoto = ac_one($conn, 'SELECT foto_profil FROM peserta_intensif WHERE user_id=? LIMIT 1', [(int)$user['id']]);
    if (!empty($studentPhoto['foto_profil'])) $user['photo'] = $studentPhoto['foto_profil'];
    if (!empty($user['photo']) && !preg_match('~^(?:https?:)?//|^data:image/~i', (string)$user['photo'])) {
        $user['photo'] = 'https://creativabridging.com/' . ltrim((string)$user['photo'], '/');
    }
}

start_app_session();
session_regenerate_id(true);
$_SESSION = ['user_id'=>(int)$user['id'],'csrf_token'=>bin2hex(random_bytes(32)),'auth_context'=>in_array($role,['sensei','sensei_intensif'],true)?'lms_sensei':($studentUsesLmsCredential?'lms_student':'lms')];
unset($user['password_hash'],$user['deleted_at']);
$user['role_name'] = $role;
$user['must_change_password'] = $mustChange;
$user['name'] = $user['full_name'] ?: $user['email'];
echo json_encode(['status'=>'success','message'=>'Login LMS berhasil.','user'=>$user]);
