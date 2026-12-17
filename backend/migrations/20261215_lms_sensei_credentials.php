<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../config/database.php';

$conn->query("CREATE TABLE IF NOT EXISTS lms_sensei_credentials (
 user_id INT(10) UNSIGNED NOT NULL PRIMARY KEY,
 password_hash VARCHAR(255) NULL,
 must_change_password TINYINT(1) NOT NULL DEFAULT 1,
 is_active TINYINT(1) NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_lms_sensei_credentials_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

$passwordColumn = $conn->query("SHOW COLUMNS FROM lms_sensei_credentials LIKE 'password_hash'")->fetch_assoc();
if ($passwordColumn && strtoupper((string)$passwordColumn['Null']) !== 'YES') {
    $conn->query('ALTER TABLE lms_sensei_credentials MODIFY password_hash VARCHAR(255) NULL');
}
$activeColumn = $conn->query("SHOW COLUMNS FROM lms_sensei_credentials LIKE 'is_active'");
if (!$activeColumn || $activeColumn->num_rows === 0) {
    $conn->query('ALTER TABLE lms_sensei_credentials ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER must_change_password');
}

echo "Penyimpanan sandi LMS sensei terpisah siap.\n";
