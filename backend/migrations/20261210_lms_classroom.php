<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../config/database.php';

$columns = [
    'lms_classes' => ['program_id' => 'INT UNSIGNED NULL', 'batch_id' => 'INT UNSIGNED NULL', 'course_id' => 'INT UNSIGNED NULL'],
    'lms_materials' => [
        'module_id' => 'INT UNSIGNED NULL',
        'lesson_id' => 'INT UNSIGNED NULL',
        'source_url' => 'VARCHAR(1000) NULL',
        'description' => 'TEXT NULL',
        'is_visible' => 'TINYINT(1) NOT NULL DEFAULT 1',
    ],
    'lms_quizzes' => [
        'assessment_kind' => "ENUM('quiz','ukom') NOT NULL DEFAULT 'quiz'",
        'passing_score' => 'DECIMAL(5,2) NOT NULL DEFAULT 75',
    ],
];

foreach ($columns as $table => $definitions) {
    $existing = array_column($conn->query("SHOW COLUMNS FROM {$table}")->fetch_all(MYSQLI_ASSOC), 'Field');
    foreach ($definitions as $column => $definition) {
        if (!in_array($column, $existing, true)) {
            $conn->query("ALTER TABLE {$table} ADD COLUMN {$column} {$definition}");
        }
    }
}

$conn->query("CREATE TABLE IF NOT EXISTS lms_material_progress (
    material_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (material_id,user_id),
    INDEX idx_material_progress_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
$conn->query("CREATE TABLE IF NOT EXISTS lms_kotoba_progress (
    user_id INT UNSIGNED PRIMARY KEY,
    favorites LONGTEXT NOT NULL,
    mastered LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

echo "Skema kelas, materi, dan progres LMS siap.\n";
