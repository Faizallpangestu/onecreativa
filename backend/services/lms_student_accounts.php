<?php
function lms_student_accounts_ensure_schema(mysqli $db): void {
    static $ready = false;
    if ($ready) return;

    $table = $db->query("SHOW TABLES LIKE 'lms_student_credentials'");
    if (!$table || $table->num_rows === 0) {
        $db->query("CREATE TABLE IF NOT EXISTS lms_student_credentials (
            user_id INT(10) UNSIGNED NOT NULL PRIMARY KEY,
            password_hash VARCHAR(255) NULL,
            must_change_password TINYINT(1) NOT NULL DEFAULT 1,
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_lms_student_credentials_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    }

    $profiles = $db->query("SHOW TABLES LIKE 'peserta_intensif'");
    if ($profiles && $profiles->num_rows > 0) {
        $photoColumn = $db->query("SHOW COLUMNS FROM peserta_intensif LIKE 'foto_profil'");
        if (!$photoColumn || $photoColumn->num_rows === 0) {
            $db->query('ALTER TABLE peserta_intensif ADD COLUMN foto_profil VARCHAR(500) NULL');
        }
    }

    $ready = true;
}
