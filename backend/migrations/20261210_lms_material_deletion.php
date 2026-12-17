<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../config/database.php';

if (!$conn->query("SHOW COLUMNS FROM lms_materials LIKE 'deleted_at'")->num_rows) {
    $conn->query('ALTER TABLE lms_materials ADD COLUMN deleted_at DATETIME NULL');
}

echo "Skema penghapusan materi LMS siap.\n";
