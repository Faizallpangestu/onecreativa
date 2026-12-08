<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../config/session.php';
require_once __DIR__.'/../services/accounting_core.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') ac_fail('Method not allowed.', 405);

// ── Auto-create login audit table ──
$conn->query("CREATE TABLE IF NOT EXISTS login_audit_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL DEFAULT 0,
    user_name VARCHAR(150) NOT NULL DEFAULT '',
    user_role VARCHAR(60) NOT NULL DEFAULT '',
    action ENUM('login','logout','login_failed') NOT NULL DEFAULT 'login',
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(300) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user (user_id),
    INDEX idx_ts (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

$d = json_decode(file_get_contents('php://input'), true);
if (!is_array($d) || !is_string($d['email'] ?? null) || !is_string($d['password'] ?? null) || strlen($d['email']) > 191 || strlen($d['password']) > 1024)
    ac_fail('Data login tidak valid.');

$identifier = trim($d['email']); $password = $d['password'];
$ip         = trim(explode(',', ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'))[0]);
$ua         = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 300);

// Auto-seed / ensure mitra_telu account if logging in as Tel-U
if (strtolower($identifier) === 'telu@creativabridging.com') {
    try {
        $rCheck = $conn->query("SELECT id FROM roles WHERE name='mitra_telu' LIMIT 1");
        $rRow = $rCheck ? $rCheck->fetch_assoc() : null;
        if (!$rRow) {
            $conn->query("INSERT INTO roles (name, label) VALUES ('mitra_telu', 'Mitra Tel-U')");
            $teluRoleId = (int)$conn->insert_id;
        } else {
            $teluRoleId = (int)$rRow['id'];
        }

        $uCheck = $conn->query("SELECT id, password_hash FROM users WHERE LOWER(email)='telu@creativabridging.com' LIMIT 1");
        $uRow = $uCheck ? $uCheck->fetch_assoc() : null;
        if (!$uRow) {
            $passHash = password_hash('TeluCreativa2026!', PASSWORD_DEFAULT);
            $conn->query("INSERT INTO users (email, password_hash, role_id, is_active, created_at, updated_at) VALUES ('telu@creativabridging.com', '$passHash', $teluRoleId, 1, NOW(), NOW())");
            $teluUid = (int)$conn->insert_id;
        } else {
            $teluUid = (int)$uRow['id'];
            if (empty($uRow['password_hash'])) {
                $passHash = password_hash('TeluCreativa2026!', PASSWORD_DEFAULT);
                $conn->query("UPDATE users SET role_id=$teluRoleId, is_active=1, password_hash='$passHash' WHERE id=$teluUid");
            } else {
                $conn->query("UPDATE users SET role_id=$teluRoleId, is_active=1 WHERE id=$teluUid");
            }
        }

        $eCheck = $conn->query("SELECT id FROM employees WHERE user_id=$teluUid LIMIT 1");
        if (!$eCheck || $eCheck->num_rows === 0) {
            $conn->query("INSERT INTO employees (user_id, employee_code, full_name, gender, position, work_type, join_date, created_at, updated_at) VALUES ($teluUid, 'TELU-001', 'Mitra Telkom University', 'Laki-laki', 'PIC Kerjasama Telkom University', 'WFO', CURDATE(), NOW(), NOW())");
        }
    } catch (Throwable $e) {
        error_log("Auto-seed telu user failed: " . $e->getMessage());
    }
}

// Auto-seed / ensure admin_lms account if logging in as Admin LMS
if (strtolower($identifier) === 'admin.lms@creativabridging.com' || strtolower($identifier) === 'admin.lms@onecreativa.com') {
    try {
        $rCheck = $conn->query("SELECT id FROM roles WHERE name='admin_lms' LIMIT 1");
        $rRow = $rCheck ? $rCheck->fetch_assoc() : null;
        if (!$rRow) {
            $conn->query("INSERT INTO roles (name, label) VALUES ('admin_lms', 'Admin LMS & Akademik')");
            $lmsRoleId = (int)$conn->insert_id;
        } else {
            $lmsRoleId = (int)$rRow['id'];
        }

        $targetEmail = strtolower($identifier);
        $uCheck = $conn->query("SELECT id, password_hash FROM users WHERE LOWER(email)='$targetEmail' LIMIT 1");
        $uRow = $uCheck ? $uCheck->fetch_assoc() : null;
        if (!$uRow) {
            $passHash = password_hash('LmsCreativa2026!', PASSWORD_DEFAULT);
            $conn->query("INSERT INTO users (email, password_hash, role_id, is_active, created_at, updated_at) VALUES ('$targetEmail', '$passHash', $lmsRoleId, 1, NOW(), NOW())");
            $lmsUid = (int)$conn->insert_id;
        } else {
            $lmsUid = (int)$uRow['id'];
            if (empty($uRow['password_hash'])) {
                $passHash = password_hash('LmsCreativa2026!', PASSWORD_DEFAULT);
                $conn->query("UPDATE users SET role_id=$lmsRoleId, is_active=1, password_hash='$passHash' WHERE id=$lmsUid");
            } else {
                $conn->query("UPDATE users SET role_id=$lmsRoleId, is_active=1 WHERE id=$lmsUid");
            }
        }

        $eCheck = $conn->query("SELECT id FROM employees WHERE user_id=$lmsUid LIMIT 1");
        if (!$eCheck || $eCheck->num_rows === 0) {
            $conn->query("INSERT INTO employees (user_id, employee_code, full_name, gender, position, work_type, join_date, created_at, updated_at) VALUES ($lmsUid, 'LMS-001', 'Administrator LMS LPK', 'Laki-laki', 'Admin LMS & Akademik', 'WFO', CURDATE(), NOW(), NOW())");
        }
    } catch (Throwable $e) {
        error_log("Auto-seed admin_lms user failed: " . $e->getMessage());
    }
}

// Auto-seed / ensure default Finance LPK account if missing from users
if (strtolower($identifier) === 'financelpk@gmail.com') {
    try {
        $rCheck = $conn->query("SELECT id FROM roles WHERE name='finance' LIMIT 1");
        $rRow = $rCheck ? $rCheck->fetch_assoc() : null;
        if (!$rRow) {
            $conn->query("INSERT INTO roles (name, label) VALUES ('finance', 'Finance')");
            $finRoleId = (int)$conn->insert_id;
        } else {
            $finRoleId = (int)$rRow['id'];
        }

        $uCheck = $conn->query("SELECT id, password_hash FROM users WHERE LOWER(email)='financelpk@gmail.com' LIMIT 1");
        $uRow = $uCheck ? $uCheck->fetch_assoc() : null;
        if (!$uRow) {
            $passHash = password_hash('Finance123!', PASSWORD_DEFAULT);
            $stmtFin = $conn->prepare("INSERT INTO users (email, password_hash, role_id, is_active, created_at, updated_at) VALUES ('Financelpk@gmail.com', ?, ?, 1, NOW(), NOW())");
            $stmtFin->bind_param('si', $passHash, $finRoleId);
            $stmtFin->execute();
            $finUid = (int)$conn->insert_id;
            $stmtFin->close();
        } else {
            $finUid = (int)$uRow['id'];
            if (empty($uRow['password_hash'])) {
                $passHash = password_hash('Finance123!', PASSWORD_DEFAULT);
                $stmtFin = $conn->prepare("UPDATE users SET role_id=?, is_active=1, password_hash=? WHERE id=?");
                $stmtFin->bind_param('isi', $finRoleId, $passHash, $finUid);
                $stmtFin->execute();
                $stmtFin->close();
            }
        }

        $eCheck = $conn->query("SELECT id FROM employees WHERE user_id=$finUid LIMIT 1");
        if (!$eCheck || $eCheck->num_rows === 0) {
            $finCode = 'FIN-001';
            $codeChk = $conn->query("SELECT id FROM employees WHERE employee_code='$finCode' LIMIT 1");
            if ($codeChk && $codeChk->num_rows > 0) $finCode = 'SYS-FIN-' . $finUid;
            $stmtEmp = $conn->prepare("INSERT INTO employees (user_id, employee_code, full_name, gender, position, work_type, join_date, created_at, updated_at) VALUES (?, ?, 'FINANCE LPK CREATIVA', 'Laki-laki', 'FINANCE', 'WFO', CURDATE(), NOW(), NOW())");
            $stmtEmp->bind_param('is', $finUid, $finCode);
            $stmtEmp->execute();
            $stmtEmp->close();
        }
    } catch (Throwable $e) {
        error_log("Auto-seed finance user failed: " . $e->getMessage());
    }
}

// Auto-sync orphaned active Sensei from lms_sensei if users record is missing
if (ac_table($conn, 'lms_sensei')) {
    try {
        $senseiMaster = ac_one($conn, "SELECT * FROM lms_sensei WHERE status='active' AND (LOWER(TRIM(email))=LOWER(?) OR TRIM(nip)=?) LIMIT 1", [$identifier, $identifier]);
        if ($senseiMaster && !empty($senseiMaster['email'])) {
            $sEmail = trim($senseiMaster['email']);
            $existingSenseiUser = ac_one($conn, "SELECT id FROM users WHERE LOWER(TRIM(email))=LOWER(?) LIMIT 1", [$sEmail]);
            if (!$existingSenseiUser) {
                $sRole = ac_one($conn, "SELECT id FROM roles WHERE name='sensei' LIMIT 1");
                if ($sRole) {
                    $sRoleId = (int)$sRole['id'];
                    $sPass = password_hash('creativa2026', PASSWORD_DEFAULT);
                    ac_query($conn, "INSERT INTO users (email, password_hash, role_id, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, NOW(), NOW())", [$sEmail, $sPass, $sRoleId]);
                    $sUid = (int)$conn->insert_id;
                    ac_query($conn, "UPDATE lms_sensei SET user_id=? WHERE id=?", [$sUid, (int)$senseiMaster['id']]);
                    $sNip = trim($senseiMaster['nip'] ?: ('SN-' . $sUid));
                    if (ac_one($conn, "SELECT id FROM employees WHERE employee_code=? LIMIT 1", [$sNip])) {
                        $sNip .= '-' . $sUid;
                    }
                    ac_query($conn, "INSERT INTO employees (user_id, employee_code, full_name, gender, position, phone, photo_url, work_type, join_date, created_at, updated_at) VALUES (?, ?, ?, 'Laki-laki', 'Sensei Pengajar Bahasa Jepang', ?, ?, 'WFO', CURDATE(), NOW(), NOW())", [
                        $sUid,
                        $sNip,
                        $senseiMaster['name_romaji'] ?: $sEmail,
                        $senseiMaster['phone'] ?? '',
                        $senseiMaster['photo'] ?: null
                    ]);
                }
            }
        }
    } catch (Throwable $e) {
        error_log("Auto-sync lms_sensei user failed: " . $e->getMessage());
    }
}

$hasDeletedAt = (bool)ac_one($conn, "SHOW COLUMNS FROM users LIKE 'deleted_at'");
$delCol = $hasDeletedAt ? ',u.deleted_at' : ',NULL AS deleted_at';
$select = 'SELECT u.id,u.email,u.password_hash,u.role_id,u.is_active' . $delCol . ',r.name AS role_name FROM users u LEFT JOIN roles r ON r.id=u.role_id';
$rows   = ac_rows($conn, $select . ' WHERE LOWER(TRIM(u.email))=LOWER(?) LIMIT 2', [$identifier]);
if (!$rows) $rows = ac_rows($conn, $select . ' WHERE EXISTS(SELECT 1 FROM employees e WHERE e.user_id=u.id AND e.employee_code=?) LIMIT 2', [$identifier]);
if (!$rows && ac_table($conn, 'peserta_intensif')) {
    $rows = ac_rows($conn, $select . ' WHERE EXISTS(SELECT 1 FROM peserta_intensif p WHERE p.user_id=u.id AND LOWER(TRIM(p.nis))=LOWER(?)) LIMIT 2', [$identifier]);
}

$user   = count($rows) === 1 ? $rows[0] : null;
$legacy = $user && preg_match('/^[a-f0-9]{32}$/Di', $user['password_hash'] ?? '') && hash_equals(strtolower($user['password_hash']), md5($password));
$valid  = $user && $password !== '' && ($legacy || password_verify($password, $user['password_hash'] ?? ''));

if (!$valid) {
    // Log failed login attempt
    if ($user) {
        $conn->prepare("INSERT INTO login_audit_log(user_id,user_name,user_role,action,ip_address,user_agent) VALUES(?,?,?,'login_failed',?,?)")
             ->execute([(int)$user['id'], $user['email'], $user['role_name'] ?? '', $ip, $ua]);
    }
    ac_fail('Email atau password tidak valid.', 401);
}
if (!empty($user['deleted_at']) || (int)$user['is_active'] !== 1) ac_fail('Akun Anda nonaktif atau aksesnya telah dicabut. Hubungi admin untuk memeriksa status akun.', 401);
if (!$user['role_name']) ac_fail('Hak akses akun belum terhubung. Hubungi admin untuk memperbaiki role akun.', 403);

$profiles = ac_rows($conn, 'SELECT id AS employee_id,full_name,gender,photo_url AS photo,employee_code,position FROM employees WHERE user_id=? LIMIT 2', [(int)$user['id']]);
if (count($profiles) > 1) ac_fail('Profil karyawan terhubung lebih dari satu kali. Hubungi admin untuk memeriksa relasi akun.', 409);
$user += ($profiles[0] ?? ['employee_id' => null, 'full_name' => null]);
if (ac_table($conn, 'peserta_intensif') && str_starts_with(strtolower((string)$user['role_name']), 'peserta_')) {
    $studentProfile = ac_one($conn, 'SELECT id AS student_id, nis, nama_lengkap, level, batch, program, foto_profil FROM peserta_intensif WHERE user_id=? LIMIT 1', [(int)$user['id']]);
    if ($studentProfile) {
        $user['student_id'] = (int)$studentProfile['student_id'];
        $user['nis'] = $studentProfile['nis'];
        $user['level'] = $studentProfile['level'];
        $user['batch'] = $studentProfile['batch'];
        $user['program'] = $studentProfile['program'];
        if (empty($user['full_name']) && !empty($studentProfile['nama_lengkap'])) {
            $user['full_name'] = $studentProfile['nama_lengkap'];
        }
        if (empty($user['photo']) && !empty($studentProfile['foto_profil'])) {
            $user['photo'] = $studentProfile['foto_profil'];
        }
    }
}
unset($user['deleted_at']);
if ($legacy || password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT))
    ac_query($conn, 'UPDATE users SET password_hash=? WHERE id=? AND password_hash=?', [password_hash($password, PASSWORD_DEFAULT), (int)$user['id'], $user['password_hash']]);

start_app_session();
session_regenerate_id(true);
$_SESSION = ['user_id' => (int)$user['id'], 'csrf_token' => bin2hex(random_bytes(32))];

// ── Log successful login ──
try {
    $conn->prepare("INSERT INTO login_audit_log(user_id,user_name,user_role,action,ip_address,user_agent) VALUES(?,?,?,'login',?,?)")
         ->execute([(int)$user['id'], $user['email'], $user['role_name'] ?? '', $ip, $ua]);
} catch (Throwable $e) {
    error_log("login_audit_log failed: " . $e->getMessage());
}

// Also log to accounting_audit_logs if it exists (for complete audit trail in finance)
try {
    $auditCheck = $conn->query("SHOW TABLES LIKE 'accounting_audit_logs'");
    if ($auditCheck && $auditCheck->num_rows > 0) {
        $hasHashCol = false;
        $colCheck = $conn->query("SHOW COLUMNS FROM accounting_audit_logs LIKE 'hash_self'");
        if ($colCheck && $colCheck->num_rows > 0) {
            $hasHashCol = true;
        }

        $details = json_encode(['user_role' => $user['role_name'], 'ip' => $ip, 'actor_role' => $user['role_name']], JSON_UNESCAPED_UNICODE);
        $eid = 'USER-' . (int)$user['id'];

        if ($hasHashCol) {
            $prevRow  = $conn->query("SELECT hash_self FROM accounting_audit_logs ORDER BY id DESC LIMIT 1")?->fetch_assoc();
            $prevHash = $prevRow['hash_self'] ?? '';
            $stmt = $conn->prepare("INSERT INTO accounting_audit_logs(entity_type,entity_id,action,actor_id,actor_name,details_json,ip_address,hash_prev) VALUES('auth',?,?,?,?,?,?,?)");
            $stmt->execute([$eid, 'LOGIN', (int)$user['id'], $user['email'], $details, $ip, $prevHash]);
            $logId    = (int)$conn->insert_id;
            $selfHash = hash('sha256', $prevHash . $logId . 'auth' . $eid . 'LOGIN' . $user['id'] . date('Y-m-d H:i:s'));
            $conn->query("UPDATE accounting_audit_logs SET hash_self='$selfHash' WHERE id=$logId");
            $stmt->close();
        } else {
            $stmt = $conn->prepare("INSERT INTO accounting_audit_logs(entity_type,entity_id,action,actor_id,actor_name,details_json) VALUES('auth',?,?,?,?,?)");
            $stmt->execute([$eid, 'LOGIN', (int)$user['id'], $user['email'], $details]);
            $stmt->close();
        }
    }
} catch (Throwable $e) {
    error_log("accounting_audit_logs on login failed: " . $e->getMessage());
}

unset($user['password_hash']);
$user['name'] = $user['full_name'] ?: $user['email'];
echo json_encode(['status' => 'success', 'message' => 'Login berhasil', 'user' => $user]);
