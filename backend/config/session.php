<?php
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
    $statement = $db->prepare("SELECT u.id,u.email, r.name AS role, COALESCE(NULLIF(e.full_name, ''), u.email) AS name,
        e.id AS employee_id,e.employee_code,e.position,e.gender,e.photo_url AS photo
        FROM users u JOIN roles r ON r.id=u.role_id LEFT JOIN employees e ON e.user_id=u.id
        WHERE u.id=? AND u.is_active=1 LIMIT 1");
    $statement->bind_param('i', $id);
    $statement->execute();
    $actor = $statement->get_result()->fetch_assoc();
    $statement->close();
    if ($actor) {
        $actor['role'] = strtolower(trim($actor['role']));
        if (str_starts_with($actor['role'], 'peserta_')) {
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
                        if (empty($actor['photo']) && !empty($sp['foto_profil'])) {
                            $actor['photo'] = $sp['foto_profil'];
                        }
                    }
                }
            }
        }
    }
    return $actor;
}
