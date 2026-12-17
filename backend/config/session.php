<?php
require_once __DIR__.'/../services/lms_student_accounts.php';

function start_app_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('ONE_CREATIVA_SESSION');
    session_set_cookie_params([
        'lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    if (!session_start()) throw new RuntimeException('Sesi login gagal dimulai.');
}

function session_actor(mysqli $db): ?array {
    start_app_session();
    $id = (int)($_SESSION['user_id'] ?? 0);
    if (!$id) return null;
    $hasMustChangeRes = $db->query("SHOW COLUMNS FROM users LIKE 'must_change_password'");
    $mustChangeCol = ($hasMustChangeRes && $hasMustChangeRes->num_rows > 0)
        ? 'COALESCE(u.must_change_password,0) AS must_change_password'
        : '0 AS must_change_password';
    $statement = $db->prepare("SELECT u.id,u.email,{$mustChangeCol}, r.name AS role, COALESCE(NULLIF(e.full_name, ''), u.email) AS name,
        e.id AS employee_id,e.employee_code,e.position,e.gender,e.photo_url AS photo
        FROM users u JOIN roles r ON r.id=u.role_id LEFT JOIN employees e ON e.user_id=u.id
        WHERE u.id=? AND u.is_active=1 LIMIT 1");
    $statement->bind_param('i', $id);
    $statement->execute();
    $actor = $statement->get_result()->fetch_assoc();
    $statement->close();
    if ($actor) {
        $actor['role'] = strtolower(trim($actor['role']));
        $context = (string)($_SESSION['auth_context'] ?? 'system');
        $actor['auth_context'] = $context;
        if (!empty($_SESSION['auth_role_override'])) {
            $actor['role'] = strtolower(trim((string)$_SESSION['auth_role_override']));
        }
        if (in_array($actor['role'], ['peserta_intensif','siswa'], true)) {
            lms_student_accounts_ensure_schema($db);
        }
        if (in_array($actor['role'], ['peserta_intensif','siswa'], true) && $context !== 'lms_student') {
            $studentCredential = $db->prepare('SELECT password_hash FROM lms_student_credentials WHERE user_id=? LIMIT 1');
            $studentCredential->bind_param('i', $id);
            $studentCredential->execute();
            $studentCredentialRow = $studentCredential->get_result()->fetch_assoc();
            $studentCredential->close();
            if ($studentCredentialRow && !empty($studentCredentialRow['password_hash'])) return null;
        }
        if ($context === 'lms_sensei') {
            $credential = $db->prepare('SELECT must_change_password,is_active,password_hash FROM lms_sensei_credentials WHERE user_id=? LIMIT 1');
            $credential->bind_param('i', $id);
            $credential->execute();
            $credentialRow = $credential->get_result()->fetch_assoc();
            $credential->close();
            if (!$credentialRow || (int)$credentialRow['is_active'] !== 1 || empty($credentialRow['password_hash'])) return null;
            $actor['must_change_password'] = (int)($credentialRow['must_change_password'] ?? 1);
        } elseif ($context === 'lms_student') {
            $credential = $db->prepare('SELECT must_change_password,is_active,password_hash FROM lms_student_credentials WHERE user_id=? LIMIT 1');
            $credential->bind_param('i', $id);
            $credential->execute();
            $credentialRow = $credential->get_result()->fetch_assoc();
            $credential->close();
            if (!$credentialRow || (int)$credentialRow['is_active'] !== 1 || empty($credentialRow['password_hash'])) return null;
            $actor['must_change_password'] = (int)($credentialRow['must_change_password'] ?? 1);
        } else {
            $actor['must_change_password'] = (int)($actor['must_change_password'] ?? 0);
        }
        if (str_starts_with($actor['role'], 'peserta_') || $actor['role'] === 'siswa') {
            $chk = $db->query("SHOW TABLES LIKE 'peserta_intensif'");
            if ($chk && $chk->num_rows > 0) {
                $st = $db->prepare("SELECT id AS student_id, nis, nama_lengkap, level, batch, foto_profil FROM peserta_intensif WHERE user_id=? LIMIT 1");
                if ($st) {
                    $st->bind_param('i', $id);
                    $st->execute();
                    $sp = $st->get_result()->fetch_assoc();
                    $st->close();
                    if ($sp) {
                        $actor['student_id'] = (int)$sp['student_id'];
                        $actor['nis'] = $sp['nis'];
                        $actor['level'] = $sp['level'];
                        $actor['batch'] = $sp['batch'];
                        if (($actor['name'] === $actor['email'] || empty($actor['name'])) && !empty($sp['nama_lengkap'])) {
                            $actor['name'] = $sp['nama_lengkap'];
                        }
                        if (!empty($sp['foto_profil'])) {
                            $actor['photo'] = $sp['foto_profil'];
                            if (!preg_match('~^(?:https?:)?//|^data:image/~i', (string)$actor['photo'])) {
                                $actor['photo'] = 'https://creativabridging.com/' . ltrim((string)$actor['photo'], '/');
                            }
                        }
                    }
                }
            }
        }
    }
    return $actor;
}
