<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/../config/database.php';

$conn->query("CREATE TABLE IF NOT EXISTS lms_student_credentials (
 user_id INT(10) UNSIGNED NOT NULL PRIMARY KEY,
 password_hash VARCHAR(255) NULL,
 must_change_password TINYINT(1) NOT NULL DEFAULT 1,
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_lms_student_credentials_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

$columns = [];
$result = $conn->query("SHOW COLUMNS FROM peserta_intensif");
if ($result) while ($column = $result->fetch_assoc()) $columns[strtolower($column['Field'])] = true;
if (!isset($columns['foto_profil'])) {
    $conn->query('ALTER TABLE peserta_intensif ADD COLUMN foto_profil VARCHAR(500) NULL');
}

echo "Kredensial LMS siswa dan kolom foto pendaftaran siap.\n";
