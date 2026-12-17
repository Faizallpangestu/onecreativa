<?php
function install_budget_schema(mysqli $db): void {
    if (function_exists('ac_table') ? ac_table($db, 'finance_records') : (bool)$db->query("SHOW TABLES LIKE 'finance_records'")->num_rows) {
        try {
            if (!$db->query("SHOW COLUMNS FROM finance_records LIKE 'source'")->num_rows) {
                $db->query('ALTER TABLE finance_records ADD COLUMN source VARCHAR(255) NULL');
            }
        } catch (Throwable $ignored) {}
    }
    $db->query("CREATE TABLE IF NOT EXISTS budget_requests (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        request_key CHAR(36) NOT NULL UNIQUE,
        title VARCHAR(180) NOT NULL, period DATE NOT NULL, notes TEXT,
        status ENUM('draft','submitted','approved','rejected','cancelled') NOT NULL DEFAULT 'draft',
        total_amount DECIMAL(15,2) NOT NULL,
        created_by INT UNSIGNED NOT NULL, created_by_name VARCHAR(255) NOT NULL,
        reviewed_by INT UNSIGNED NULL, reviewed_by_name VARCHAR(255) NULL, review_note TEXT,
        submitted_at DATETIME NULL, reviewed_at DATETIME NULL,
        version INT UNSIGNED NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_budget_period_status(period,status), INDEX idx_budget_submitted(submitted_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    foreach (['attachment_key' => 'CHAR(32) NULL', 'attachment_name' => 'VARCHAR(255) NULL', 'attachment_link' => 'VARCHAR(2048) NULL', 'department_name' => 'VARCHAR(150) NULL', 'requester_name' => 'VARCHAR(150) NULL'] as $name => $definition) {
        try {
            if (!$db->query("SHOW COLUMNS FROM budget_requests LIKE '$name'")->num_rows) {
                $db->query("ALTER TABLE budget_requests ADD COLUMN $name $definition");
            }
        } catch (Throwable $ignored) {}
    }
    $db->query("CREATE TABLE IF NOT EXISTS budget_request_attachments (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        budget_request_id INT UNSIGNED NOT NULL,
        attachment_type ENUM('file','link') NOT NULL,
        attachment_key CHAR(32) NULL,
        attachment_name VARCHAR(255) NULL,
        attachment_mime VARCHAR(100) NULL,
        attachment_link VARCHAR(2048) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_budget_attachments_request FOREIGN KEY(budget_request_id) REFERENCES budget_requests(id) ON DELETE CASCADE,
        INDEX idx_budget_attachments_request(budget_request_id,id),
        INDEX idx_budget_attachments_key(attachment_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    try {
        $db->query("INSERT INTO budget_request_attachments (budget_request_id,attachment_type,attachment_key,attachment_name)
            SELECT b.id,'file',b.attachment_key,b.attachment_name FROM budget_requests b
            WHERE b.attachment_key IS NOT NULL AND NOT EXISTS (
                SELECT 1 FROM budget_request_attachments a WHERE a.budget_request_id=b.id AND a.attachment_type='file' AND a.attachment_key=b.attachment_key
            )");
        $db->query("INSERT INTO budget_request_attachments (budget_request_id,attachment_type,attachment_link)
            SELECT b.id,'link',b.attachment_link FROM budget_requests b
            WHERE b.attachment_link IS NOT NULL AND b.attachment_link<>'' AND NOT EXISTS (
                SELECT 1 FROM budget_request_attachments a WHERE a.budget_request_id=b.id AND a.attachment_type='link' AND a.attachment_link=b.attachment_link
            )");
    } catch (Throwable $ignored) {}
    $db->query("CREATE TABLE IF NOT EXISTS budget_request_items (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, budget_request_id INT UNSIGNED NOT NULL,
        category VARCHAR(100) NOT NULL, description VARCHAR(500) NOT NULL,
        quantity INT UNSIGNED NOT NULL, unit VARCHAR(40) NOT NULL,
        unit_price DECIMAL(15,2) NOT NULL, total_amount DECIMAL(15,2) NOT NULL,
        CONSTRAINT fk_budget_items_request FOREIGN KEY(budget_request_id) REFERENCES budget_requests(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    $db->query("CREATE TABLE IF NOT EXISTS budget_request_history (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, budget_request_id INT UNSIGNED NOT NULL,
        action VARCHAR(30) NOT NULL, from_status VARCHAR(20) NULL, to_status VARCHAR(20) NOT NULL,
        actor_id INT UNSIGNED NOT NULL, actor_name VARCHAR(255) NOT NULL, actor_role VARCHAR(50) NOT NULL,
        note TEXT, snapshot_json LONGTEXT NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_budget_history_request FOREIGN KEY(budget_request_id) REFERENCES budget_requests(id),
        INDEX idx_budget_history_request(budget_request_id,id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    if (function_exists('ac_table') ? ac_table($db, 'finance_records') : (bool)$db->query("SHOW TABLES LIKE 'finance_records'")->num_rows) {
        try {
            $column = $db->query("SHOW COLUMNS FROM finance_records LIKE 'budget_request_id'");
            if (!$column->num_rows) {
                $db->query("ALTER TABLE finance_records ADD COLUMN budget_request_id INT UNSIGNED NULL,
                    ADD UNIQUE KEY uq_finance_budget_request(budget_request_id),
                    ADD CONSTRAINT fk_finance_budget_request FOREIGN KEY(budget_request_id) REFERENCES budget_requests(id)");
            }
        } catch (Throwable $ignored) {}
    }
}
