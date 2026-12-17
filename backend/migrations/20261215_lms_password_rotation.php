<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../config/database.php';

$column = $conn->query("SHOW COLUMNS FROM users LIKE 'must_change_password'");
if (!$column || $column->num_rows === 0) {
    $conn->query("ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER password_hash");
}

echo "Kolom pergantian sandi login LMS siap.\n";
