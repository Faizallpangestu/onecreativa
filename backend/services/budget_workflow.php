<?php
class BudgetWorkflowException extends RuntimeException {}
require_once __DIR__ . '/budget_attachments.php';
require_once __DIR__ . '/accounting_core.php';

function budget_fail(string $message, int $status = 422): void { throw new BudgetWorkflowException($message, $status); }

function budget_query(mysqli $db, string $sql, string $types = '', array $params = []): mysqli_stmt {
    $statement = $db->prepare($sql);
    if ($types !== '') $statement->bind_param($types, ...$params);
    $statement->execute();
    return $statement;
}

function budget_is_management_approver(array $actor): bool {
    return in_array(strtolower(trim((string)($actor['role'] ?? ''))), ['admin', 'super_admin', 'owner', 'director', 'direktur'], true);
}

function budget_permissions(array $actor, ?mysqli $db = null): array {
    $role = strtolower(trim((string)($actor['role'] ?? '')));
    $isManagement = budget_is_management_approver($actor);
    $isFinance = in_array($role, ['finance', 'finance_admin'], true);
    $canSubmit = ($db ? ac_can($db, $actor, 'prepare') : false) || $isFinance || $isManagement;
    $canApprove = ($db ? ac_can($db, $actor, 'approve') : false) || $isManagement;
    return [
        'can_submit' => $canSubmit,
        'can_approve' => $canApprove,
        'can_self_approve' => $isManagement && $canApprove,
        'actor_id' => (int)$actor['id'],
        'actor_name' => $actor['name'],
        'actor_role' => $role,
    ];
}

function budget_require_access(array $actor, ?mysqli $db = null): void {
    $role = strtolower(trim((string)($actor['role'] ?? '')));
    $allowedByRole = in_array($role, ['finance', 'finance_admin', 'admin', 'super_admin', 'owner', 'director', 'direktur'], true);
    $allowedByDb = $db ? ac_can($db, $actor, 'read') : false;
    if (!$allowedByRole && !$allowedByDb) budget_fail('Anda tidak memiliki izin mengakses RAB.', 403);
}

function budget_ensure_ready(mysqli $db): void {
    if (!ac_table($db, 'budget_requests') || !ac_table($db, 'budget_request_items') || !ac_table($db, 'budget_request_history')) {
        require_once __DIR__ . '/budget_schema.php';
        if (function_exists('install_budget_schema')) {
            install_budget_schema($db);
        }
    }
    if (ac_table($db, 'budget_requests')) {
        foreach ([
            'department_id' => 'INT UNSIGNED NULL',
            'department_name' => 'VARCHAR(150) NULL',
            'requester_name' => 'VARCHAR(150) NULL',
            'approved_amount' => 'DECIMAL(15,2) NULL',
        ] as $col => $def) {
            if (!ac_one($db, 'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', ['budget_requests', $col])) {
                try { $db->query("ALTER TABLE budget_requests ADD COLUMN $col $def"); } catch (Throwable $ignored) {}
            }
        }
        try {
            $statusCol = ac_one($db, "SHOW COLUMNS FROM budget_requests LIKE 'status'");
            if ($statusCol && isset($statusCol['Type']) && !str_contains($statusCol['Type'], 'under_review')) {
                $db->query("ALTER TABLE budget_requests MODIFY status ENUM('draft','submitted','under_review','approved','rejected','cancelled','partially_realized','fully_realized','closed') NOT NULL DEFAULT 'draft'");
            }
        } catch (Throwable $ignored) {}
    }
    if (ac_table($db, 'budget_request_items')) {
        if (!ac_one($db, 'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', ['budget_request_items', 'approved_amount'])) {
            try { $db->query('ALTER TABLE budget_request_items ADD COLUMN approved_amount DECIMAL(15,2) NULL'); } catch (Throwable $ignored) {}
        }
    }
    require_once __DIR__ . '/budget_schema.php';
    if (function_exists('install_budget_schema')) install_budget_schema($db);
}

function budget_text($value, string $label, int $max, bool $required = true): string {
    if (!is_string($value)) budget_fail("$label tidak valid.");
    $value = trim($value);
    if (($required && $value === '') || mb_strlen($value) > $max) budget_fail("$label wajib diisi dan maksimal $max karakter.");
    return $value;
}

function budget_decimal(int $cents): string { return intdiv($cents, 100) . '.' . str_pad((string)($cents % 100), 2, '0', STR_PAD_LEFT); }

function budget_validate(array $data): array {
    $title = budget_text($data['title'] ?? '', 'Judul RAB', 180);
    $period = $data['period'] ?? '';
    if (!is_string($period) || !preg_match('/^(19|20|21|22)\d{2}-(0[1-9]|1[0-2])$/D', $period)) budget_fail('Periode RAB harus berupa bulan dan tahun yang valid.');
    $notes = budget_text($data['notes'] ?? '', 'Catatan', 2000, false);
    $rows = $data['items'] ?? null;
    if (!is_array($rows) || count($rows) < 1 || count($rows) > 200) budget_fail('RAB harus memiliki 1–200 rincian kebutuhan.');
    $items = []; $total = 0; $max = 999999999999999;
    foreach ($rows as $row) {
        if (!is_array($row)) budget_fail('Rincian RAB tidak valid.');
        if (!is_scalar($row['quantity'] ?? null) || is_bool($row['quantity']) || !is_scalar($row['unit_price'] ?? null) || is_bool($row['unit_price'])) budget_fail('Jumlah atau harga kebutuhan tidak valid.');
        $quantity = (string)$row['quantity'];
        $price = (string)$row['unit_price'];
        if (!preg_match('/^[1-9]\d{0,5}$/D', $quantity)) budget_fail('Jumlah kebutuhan harus bilangan bulat positif, maksimal 999999.');
        if (!preg_match('/^\d{1,13}(\.\d{1,2})?$/D', $price)) budget_fail('Harga satuan harus berupa angka dengan maksimal dua desimal.');
        $parts = explode('.', $price);
        $cents = (int)$parts[0] * 100 + (int)str_pad($parts[1] ?? '', 2, '0');
        $qty = (int)$quantity;
        if ($cents <= 0 || $cents > intdiv($max - $total, $qty)) budget_fail('Nominal RAB harus positif dan tidak melebihi batas penyimpanan.');
        $lineTotal = $cents * $qty;
        $items[] = ['category' => budget_text($row['category'] ?? '', 'Kategori', 100),
            'description' => budget_text($row['description'] ?? '', 'Kebutuhan', 500),
            'quantity' => $qty, 'unit' => budget_text($row['unit'] ?? '', 'Satuan', 40),
            'unit_price' => budget_decimal($cents), 'total_amount' => budget_decimal($lineTotal)];
        $total += $lineTotal;
    }
    return ['title' => $title, 'period' => $period . '-01', 'notes' => $notes, 'items' => $items, 'total_amount' => budget_decimal($total)];
}

function budget_read(mysqli $db, int $id): array {
    $hasDepts = ac_table($db, 'departments');
    $hasDeptNameCol = (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='budget_requests' AND COLUMN_NAME='department_name'");
    $hasFinRecords = ac_table($db, 'finance_records') && (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='finance_records' AND COLUMN_NAME='budget_request_id'");
    $deptSel = ($hasDeptNameCol && $hasDepts)
        ? ', COALESCE(NULLIF(b.department_name, \'\'), d.name) AS department_name'
        : ($hasDeptNameCol ? ', b.department_name AS department_name' : ($hasDepts ? ', d.name AS department_name' : ''));
    $deptJoin = $hasDepts ? ' LEFT JOIN departments d ON d.id=b.department_id' : '';
    $finSel = $hasFinRecords ? ', f.id AS finance_record_id' : ', NULL AS finance_record_id';
    $finJoin = $hasFinRecords ? ' LEFT JOIN finance_records f ON f.budget_request_id=b.id' : '';

    $request = budget_query($db, "SELECT b.*{$deptSel}{$finSel} FROM budget_requests b{$deptJoin}{$finJoin} WHERE b.id=?", 'i', [$id])->get_result()->fetch_assoc();
    if (!$request) budget_fail('Pengajuan RAB tidak ditemukan.', 404);
    $request['items'] = budget_query($db, 'SELECT * FROM budget_request_items WHERE budget_request_id=? ORDER BY id', 'i', [$id])->get_result()->fetch_all(MYSQLI_ASSOC);
    $request['attachments'] = ac_table($db, 'budget_request_attachments')
        ? ac_rows($db, 'SELECT id,attachment_type,attachment_key,attachment_name,attachment_mime,attachment_link,created_at FROM budget_request_attachments WHERE budget_request_id=? ORDER BY id', [$id])
        : [];
    $request['history'] = budget_query($db, 'SELECT * FROM budget_request_history WHERE budget_request_id=? ORDER BY id DESC', 'i', [$id])->get_result()->fetch_all(MYSQLI_ASSOC);
    if (ac_table($db, 'budget_realizations')) {
        $hasCommitments = ac_table($db, 'budget_commitments');
        $hasAccTx = ac_table($db, 'accounting_transactions');
        $request['commitments'] = $hasCommitments
            ? ac_rows($db, 'SELECT c.* FROM budget_commitments c JOIN budget_request_items i ON i.id=c.budget_item_id WHERE i.budget_request_id=? ORDER BY c.id', [$id])
            : [];
        $request['realizations'] = $hasAccTx
            ? ac_rows($db, 'SELECT r.*,t.number,t.approval_status,t.payment_status,t.journal_status FROM budget_realizations r LEFT JOIN accounting_transactions t ON t.id=r.transaction_id WHERE r.budget_request_id=? ORDER BY r.id', [$id])
            : ac_rows($db, 'SELECT r.* FROM budget_realizations r WHERE r.budget_request_id=? ORDER BY r.id', [$id]);
        $committed = 0;
        $realized = 0;
        foreach ($request['items'] as &$item) {
            $c = $hasCommitments ? ac_one($db, "SELECT COALESCE(SUM(amount),0) AS total FROM budget_commitments WHERE budget_item_id=? AND status='open'", [(int)$item['id']]) : ['total' => '0.00'];
            $r = ac_one($db, "SELECT COALESCE(SUM(amount),0) AS total FROM budget_realizations WHERE budget_item_id=? AND status='recorded'", [(int)$item['id']]);
            $item['committed_amount'] = $c['total'];
            $item['realized_amount'] = $r['total'];
            $item['remaining_amount'] = $item['approved_amount'] === null ? null : ac_decimal(ac_cents($item['approved_amount']) - ac_cents($c['total']) - ac_cents($r['total']));
            $committed += ac_cents($c['total']);
            $realized += ac_cents($r['total']);
        }
        unset($item);
        $request['committed_amount'] = ac_decimal($committed);
        $request['realized_amount'] = ac_decimal($realized);
        $request['remaining_amount'] = $request['approved_amount'] === null ? null : ac_decimal(ac_cents($request['approved_amount']) - $committed - $realized);
    }
    return $request;
}

function budget_list(mysqli $db, array $filters = []): array {
    $where = [];
    $types = '';
    $params = [];
    if (!empty($filters['month'])) {
        $month = (string)$filters['month'];
        if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/D', $month)) budget_fail('Filter bulan tidak valid.');
        if (($filters['month_by'] ?? '') === 'submitted') {
            $where[] = 'b.submitted_at>=? AND b.submitted_at<DATE_ADD(?, INTERVAL 1 MONTH)';
            $params = [$month . '-01', $month . '-01'];
            $types = 'ss';
        } else {
            $where[] = 'b.period=?';
            $params[] = $month . '-01';
            $types .= 's';
        }
    }

    $hasDepts = ac_table($db, 'departments');
    $hasDeptNameCol = (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='budget_requests' AND COLUMN_NAME='department_name'");
    $hasFinRecords = ac_table($db, 'finance_records') && (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='finance_records' AND COLUMN_NAME='budget_request_id'");
    $hasRealizations = ac_table($db, 'budget_realizations');
    $hasCommitments = ac_table($db, 'budget_commitments');

    $deptSel = ($hasDeptNameCol && $hasDepts)
        ? ', COALESCE(NULLIF(b.department_name, \'\'), d.name) AS department_name'
        : ($hasDeptNameCol ? ', b.department_name AS department_name' : ($hasDepts ? ', d.name AS department_name' : ''));
    $deptJoin = $hasDepts ? ' LEFT JOIN departments d ON d.id=b.department_id' : '';
    $finSel = $hasFinRecords ? ', f.id AS finance_record_id' : ', NULL AS finance_record_id';
    $finJoin = $hasFinRecords ? ' LEFT JOIN finance_records f ON f.budget_request_id=b.id' : '';

    $commitSel = $hasCommitments
        ? ", CAST(COALESCE((SELECT SUM(c.amount) FROM budget_commitments c JOIN budget_request_items i ON i.id=c.budget_item_id WHERE i.budget_request_id=b.id AND c.status='open'), 0) AS CHAR) AS committed_amount"
        : ", '0.00' AS committed_amount";
    $realSel = $hasRealizations
        ? ", CAST(COALESCE((SELECT SUM(r.amount) FROM budget_realizations r WHERE r.budget_request_id=b.id AND r.status='recorded'), 0) AS CHAR) AS realized_amount"
        : ", '0.00' AS realized_amount";

    $sql = "SELECT b.*{$deptSel}{$finSel}{$commitSel}{$realSel} FROM budget_requests b{$deptJoin}{$finJoin}";
    if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
    $sql .= ' ORDER BY b.period DESC, b.created_at DESC, b.id DESC';

    $rows = budget_query($db, $sql, $types, $params)->get_result()->fetch_all(MYSQLI_ASSOC);
    if (!$rows) return [];

    $ids = array_map(static fn(array $r): int => (int)$r['id'], $rows);
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $idTypes = str_repeat('i', count($ids));
    $allItems = budget_query($db, "SELECT * FROM budget_request_items WHERE budget_request_id IN ($placeholders) ORDER BY id", $idTypes, $ids)->get_result()->fetch_all(MYSQLI_ASSOC);

    $itemsByReq = [];
    foreach ($allItems as $it) {
        $reqId = (int)$it['budget_request_id'];
        $itemsByReq[$reqId][] = $it;
    }

    foreach ($rows as &$row) {
        $reqId = (int)$row['id'];
        $row['items'] = $itemsByReq[$reqId] ?? [];
        $row['attachments'] = ac_table($db, 'budget_request_attachments')
            ? ac_rows($db, 'SELECT id,attachment_type,attachment_key,attachment_name,attachment_mime,attachment_link,created_at FROM budget_request_attachments WHERE budget_request_id=? ORDER BY id', [$reqId])
            : [];
        if ($row['approved_amount'] !== null) {
            $remCents = ac_cents($row['approved_amount']) - ac_cents($row['committed_amount'] ?? '0.00') - ac_cents($row['realized_amount'] ?? '0.00');
            $row['remaining_amount'] = ac_decimal(max(0, $remCents));
        } else {
            $row['remaining_amount'] = null;
        }
    }
    unset($row);

    return $rows;
}

function budget_replace_items(mysqli $db, int $id, array $items): void {
    budget_query($db, 'DELETE FROM budget_request_items WHERE budget_request_id=?', 'i', [$id]);
    foreach ($items as $item) budget_query($db, 'INSERT INTO budget_request_items
        (budget_request_id,category,description,quantity,unit,unit_price,total_amount) VALUES(?,?,?,?,?,?,?)',
        'ississs', [$id, $item['category'], $item['description'], $item['quantity'], $item['unit'], $item['unit_price'], $item['total_amount']]);
}

function budget_history(mysqli $db, int $id, array $actor, string $action, ?string $from, string $to, string $note = ''): void {
    $snapshot = budget_read($db, $id);
    unset($snapshot['history']);
    budget_query($db, 'INSERT INTO budget_request_history
        (budget_request_id,action,from_status,to_status,actor_id,actor_name,actor_role,note,snapshot_json) VALUES(?,?,?,?,?,?,?,?,?)',
        'isssissss', [$id, $action, $from, $to, (int)$actor['id'], $actor['name'], $actor['role'], $note, json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
}

function budget_assign_department(mysqli $db, int $budgetId, array $data): void {
    $hasDeptId = (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='budget_requests' AND COLUMN_NAME='department_id'");
    $hasDeptName = (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='budget_requests' AND COLUMN_NAME='department_name'");
    $hasReqName = (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='budget_requests' AND COLUMN_NAME='requester_name'");

    if ($hasReqName && (array_key_exists('requester_name', $data) || array_key_exists('pic_name', $data))) {
        $pic = budget_text((string)($data['requester_name'] ?? $data['pic_name'] ?? ''), 'PIC Pengaju', 150, false);
        ac_query($db, 'UPDATE budget_requests SET requester_name=? WHERE id=?', [$pic !== '' ? $pic : null, $budgetId]);
    }

    $rawDeptName = $data['department_name'] ?? $data['department'] ?? null;
    if ($rawDeptName !== null && is_string($rawDeptName) && trim($rawDeptName) !== '') {
        $deptName = budget_text($rawDeptName, 'Departemen', 150);
        $deptId = null;
        if (ac_table($db, 'departments')) {
            $match = ac_one($db, 'SELECT id FROM departments WHERE LOWER(TRIM(name))=LOWER(?) LIMIT 1', [$deptName]);
            if ($match) $deptId = (int)$match['id'];
        }
        if ($hasDeptName && $hasDeptId) {
            ac_query($db, 'UPDATE budget_requests SET department_id=?, department_name=? WHERE id=?', [$deptId, $deptName, $budgetId]);
        } elseif ($hasDeptName) {
            ac_query($db, 'UPDATE budget_requests SET department_name=? WHERE id=?', [$deptName, $budgetId]);
        } elseif ($hasDeptId && $deptId !== null) {
            ac_query($db, 'UPDATE budget_requests SET department_id=? WHERE id=?', [$deptId, $budgetId]);
        }
        return;
    }

    $rawDept = $data['department_id'] ?? null;
    if ($rawDept === null || $rawDept === '') {
        return;
    }
    if (!$hasDeptId) return;
    $department = ac_id($rawDept, 'Departemen');
    $matchedName = null;
    if (ac_table($db, 'departments')) {
        $deptRow = ac_one($db, 'SELECT id, name FROM departments WHERE id=?', [$department]);
        if (!$deptRow) {
            $deptCount = ac_one($db, 'SELECT COUNT(*) AS n FROM departments');
            if ((int)($deptCount['n'] ?? 0) > 0) {
                budget_fail('Departemen tidak ditemukan.');
            }
        } else {
            $matchedName = $deptRow['name'];
        }
    }
    if ($hasDeptName) {
        ac_query($db, 'UPDATE budget_requests SET department_id=?, department_name=? WHERE id=?', [$department, $matchedName, $budgetId]);
    } else {
        ac_query($db, 'UPDATE budget_requests SET department_id=? WHERE id=?', [$department, $budgetId]);
    }
}

function budget_apply_approval_amounts(mysqli $db, int $id, $provided = null): void {
    $hasItemCol = (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='budget_request_items' AND COLUMN_NAME='approved_amount'");
    $hasReqCol = (bool)ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='budget_requests' AND COLUMN_NAME='approved_amount'");
    if (!$hasItemCol || !$hasReqCol) return;

    $items = ac_rows($db, 'SELECT * FROM budget_request_items WHERE budget_request_id=? ORDER BY id FOR UPDATE', [$id]);
    $total = 0;
    if ($provided !== null && !is_array($provided)) budget_fail('Nominal item approval tidak valid.');
    foreach ($items as $item) {
        $value = $provided === null ? $item['total_amount'] : ($provided[(string)$item['id']] ?? null);
        $cents = ac_cents($value);
        if ($cents > ac_cents($item['total_amount'])) budget_fail('Approval tidak boleh melebihi nominal pengajuan.');
        $total = ac_add($total, $cents);
        ac_query($db, 'UPDATE budget_request_items SET approved_amount=? WHERE id=?', [ac_decimal($cents), (int)$item['id']]);
    }
    if (!$total) budget_fail('Total approval harus positif.');
    ac_query($db, 'UPDATE budget_requests SET approved_amount=? WHERE id=?', [ac_decimal($total), $id]);
}

function budget_mutate(mysqli $db, array $actor, array $data, ?array $upload = null): array {
    budget_require_access($actor, $db);
    $action = $data['action'] ?? '';
    if (!in_array($action, ['create', 'save', 'update', 'submit', 'cancel', 'approve', 'reject', 'review', 'return_revision', 'delete'], true)) {
        budget_fail('Aksi RAB tidak valid.');
    }
    $permissions = budget_permissions($actor, $db);
    if ($action === 'delete') {
        if (!$permissions['can_submit'] && !$permissions['can_approve']) budget_fail('Anda tidak berhak menghapus RAB.', 403);
    } elseif (in_array($action, ['approve', 'reject', 'review', 'return_revision'], true)) {
        if (!$permissions['can_approve']) budget_fail('Anda tidak berhak melakukan aksi ini.', 403);
    } else {
        if (!$permissions['can_submit']) budget_fail('Anda tidak berhak melakukan aksi ini.', 403);
    }

    $validated = in_array($action, ['create', 'save', 'update'], true) ? budget_validate($data) : null;
    if (!$validated && ($upload || isset($data['attachment_action']) || isset($data['attachment_link']) || isset($data['attachment_links']))) {
        budget_fail('Lampiran hanya dapat diubah saat membuat atau mengedit draft RAB.', 409);
    }
    $newFile = null;
    $db->begin_transaction();
    try {
        if ($action === 'create') {
            $key = $data['request_key'] ?? '';
            if (!is_string($key) || !preg_match('/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/Di', $key)) budget_fail('Identitas pengajuan tidak valid.');
            budget_query($db, 'SELECT id FROM users WHERE id=? FOR UPDATE', 'i', [(int)$actor['id']]);
            $existing = budget_query($db, 'SELECT id,created_by FROM budget_requests WHERE request_key=?', 's', [$key])->get_result()->fetch_assoc();
            if ($existing) {
                if ((int)$existing['created_by'] !== (int)$actor['id']) budget_fail('Identitas pengajuan sudah digunakan.', 409);
                $result = budget_read($db, (int)$existing['id']);
                $db->commit();
                return $result;
            }
            $autoApprove = (($data['auto_approve'] ?? false) === true) && $permissions['can_approve'] && $permissions['can_self_approve'];
            $submit = (($data['submit'] ?? false) === true) || $autoApprove;
            budget_query($db, 'INSERT INTO budget_requests (request_key,title,period,notes,total_amount,created_by,created_by_name) VALUES(?,?,?,?,?,?,?)',
                'sssssis', [$key, $validated['title'], $validated['period'], $validated['notes'], $validated['total_amount'], (int)$actor['id'], $actor['name']]);
            $id = (int)$db->insert_id;
            budget_assign_department($db, $id, $data);
            budget_update_attachments($db, $id, $data, $upload ? (isset($upload['name']) && is_array($upload['name']) ? $upload : ['name' => [$upload['name'] ?? ''], 'type' => [$upload['type'] ?? ''], 'tmp_name' => [$upload['tmp_name'] ?? ''], 'error' => [$upload['error'] ?? UPLOAD_ERR_NO_FILE], 'size' => [$upload['size'] ?? 0]]) : [], $newFile);
            budget_replace_items($db, $id, $validated['items']);
            budget_history($db, $id, $actor, 'create', null, 'draft');
            if ($submit) {
                budget_query($db, "UPDATE budget_requests SET status='submitted',submitted_at=NOW(),version=version+1 WHERE id=?", 'i', [$id]);
                budget_history($db, $id, $actor, 'submit', 'draft', 'submitted');
            }
            if ($autoApprove) {
                budget_apply_approval_amounts($db, $id, null);
                $approveNote = budget_text($data['note'] ?? 'Disusun dan diotorisasi langsung oleh Manajemen/Admin', 'Catatan keputusan', 2000, false);
                budget_query($db, "UPDATE budget_requests SET status='approved',reviewed_by=?,reviewed_by_name=?,review_note=?,reviewed_at=NOW(),version=version+1 WHERE id=?",
                    'issi', [(int)$actor['id'], $actor['name'], $approveNote, $id]);
                budget_history($db, $id, $actor, 'approve', 'submitted', 'approved', $approveNote);
            }
        } elseif ($action === 'delete') {
            $id = (int)($data['id'] ?? 0);
            $request = budget_query($db, 'SELECT * FROM budget_requests WHERE id=? FOR UPDATE', 'i', [$id])->get_result()->fetch_assoc();
            if (!$request) budget_fail('Pengajuan RAB tidak ditemukan.', 404);
            $isOwn = (int)$request['created_by'] === (int)$actor['id'];
            if (!$permissions['can_approve'] && (!$isOwn || !in_array($request['status'], ['draft', 'submitted', 'under_review', 'cancelled', 'rejected'], true))) {
                budget_fail('Hanya draft/pengajuan belum disetujui milik sendiri atau Admin yang dapat menghapus RAB.', 403);
            }
            if (ac_table($db, 'budget_realizations') && ac_one($db, "SELECT id FROM budget_realizations WHERE budget_request_id=? AND status='recorded' LIMIT 1", [$id])) {
                budget_fail('RAB yang sudah memiliki realisasi tercatat tidak dapat dihapus.', 409);
            }
            if (ac_table($db, 'budget_commitments') && ac_one($db, "SELECT c.id FROM budget_commitments c JOIN budget_request_items i ON i.id=c.budget_item_id WHERE i.budget_request_id=? AND c.status='open' LIMIT 1", [$id])) {
                budget_fail('RAB yang memiliki komitmen terbuka tidak dapat dihapus.', 409);
            }
            if (ac_table($db, 'finance_records') && ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='finance_records' AND COLUMN_NAME='budget_request_id'") && ac_one($db, 'SELECT id FROM finance_records WHERE budget_request_id=? LIMIT 1', [$id])) {
                budget_fail('RAB terhubung dengan catatan keuangan historis dan tidak dapat dihapus.', 409);
            }
            if (ac_table($db, 'budget_realizations')) {
                ac_query($db, 'DELETE FROM budget_realizations WHERE budget_request_id=?', [$id]);
            }
            if (ac_table($db, 'budget_commitments')) {
                $db->query('DELETE c FROM budget_commitments c JOIN budget_request_items i ON i.id=c.budget_item_id WHERE i.budget_request_id=' . (int)$id);
            }
            budget_query($db, 'DELETE FROM budget_request_history WHERE budget_request_id=?', 'i', [$id]);
            budget_query($db, 'DELETE FROM budget_request_items WHERE budget_request_id=?', 'i', [$id]);
            budget_query($db, 'DELETE FROM budget_requests WHERE id=?', 'i', [$id]);
            $db->commit();
            return ['id' => $id, 'deleted' => true];
        } else {
            $id = (int)($data['id'] ?? 0);
            $request = budget_query($db, 'SELECT * FROM budget_requests WHERE id=? FOR UPDATE', 'i', [$id])->get_result()->fetch_assoc();
            if (!$request) budget_fail('Pengajuan RAB tidak ditemukan.', 404);
            if (!$permissions['can_approve'] && (int)$request['created_by'] !== (int)$actor['id']) budget_fail('Hanya pengaju yang dapat mengubah RAB ini.', 403);
            if ($action === 'approve' && $request['status'] === 'approved') { $result = budget_read($db, $id); $db->commit(); return $result; }
            if ((int)($data['version'] ?? 0) !== (int)$request['version']) budget_fail('RAB telah berubah. Muat ulang rincian sebelum melanjutkan.', 409);
            $from = $request['status'];
            if ($action === 'save' || $action === 'update') {
                if ($action === 'save' && $from !== 'draft') {
                    budget_fail('Hanya draft yang dapat diedit. RAB yang diajukan dikunci.', 409);
                }
                if (in_array($from, ['partially_realized', 'fully_realized', 'closed'], true)) {
                    budget_fail('RAB yang sudah terealisasi atau ditutup tidak dapat diubah.', 409);
                }
                if ($action === 'update') {
                    if ($from === 'approved' && !$permissions['can_approve']) {
                        budget_fail('RAB yang sudah disetujui hanya dapat diubah oleh Admin/Approver.', 403);
                    }
                    if (ac_table($db, 'budget_realizations') && ac_one($db, "SELECT id FROM budget_realizations WHERE budget_request_id=? AND status='recorded' LIMIT 1", [$id])) {
                        budget_fail('RAB yang sudah memiliki realisasi tercatat tidak dapat diubah.', 409);
                    }
                    if (ac_table($db, 'budget_commitments') && ac_one($db, "SELECT c.id FROM budget_commitments c JOIN budget_request_items i ON i.id=c.budget_item_id WHERE i.budget_request_id=? AND c.status='open' LIMIT 1", [$id])) {
                        budget_fail('RAB yang memiliki komitmen terbuka tidak dapat diubah.', 409);
                    }
                }
                budget_query($db, 'UPDATE budget_requests SET title=?,period=?,notes=?,total_amount=?,version=version+1 WHERE id=?',
                    'ssssi', [$validated['title'], $validated['period'], $validated['notes'], $validated['total_amount'], $id]);
                budget_replace_items($db, $id, $validated['items']);
                budget_assign_department($db, $id, $data);
                budget_update_attachments($db, $id, $data, $upload ? (isset($upload['name']) && is_array($upload['name']) ? $upload : ['name' => [$upload['name'] ?? ''], 'type' => [$upload['type'] ?? ''], 'tmp_name' => [$upload['tmp_name'] ?? ''], 'error' => [$upload['error'] ?? UPLOAD_ERR_NO_FILE], 'size' => [$upload['size'] ?? 0]]) : [], $newFile);

                $autoApprove = (($data['auto_approve'] ?? false) === true) && $permissions['can_approve'] && $permissions['can_self_approve'];
                $submitAfterSave = (($data['submit'] ?? false) === true) || $autoApprove;

                if ($autoApprove) {
                    budget_apply_approval_amounts($db, $id, null);
                    $approveNote = budget_text($data['note'] ?? 'Diperbarui dan diotorisasi langsung oleh Manajemen/Admin', 'Catatan keputusan', 2000, false);
                    budget_query($db, "UPDATE budget_requests SET status='approved',submitted_at=COALESCE(submitted_at,NOW()),reviewed_by=?,reviewed_by_name=?,review_note=?,reviewed_at=NOW(),version=version+1 WHERE id=?",
                        'issi', [(int)$actor['id'], $actor['name'], $approveNote, $id]);
                    budget_history($db, $id, $actor, $action, $from, 'approved', $approveNote);
                } elseif ($submitAfterSave) {
                    if ($from === 'approved') {
                        ac_query($db, 'UPDATE budget_requests SET approved_amount=NULL, reviewed_by=NULL, reviewed_by_name=NULL, review_note=NULL, reviewed_at=NULL WHERE id=?', [$id]);
                    }
                    budget_query($db, "UPDATE budget_requests SET status='submitted',submitted_at=COALESCE(submitted_at,NOW()),version=version+1 WHERE id=?", 'i', [$id]);
                    budget_history($db, $id, $actor, $action, $from, 'submitted');
                } else {
                    if ($action === 'update' && $from !== 'draft') {
                        ac_query($db, 'UPDATE budget_requests SET status=\'draft\', approved_amount=NULL, reviewed_by=NULL, reviewed_by_name=NULL, review_note=NULL, reviewed_at=NULL WHERE id=?', [$id]);
                        budget_history($db, $id, $actor, 'update', $from, 'draft');
                    } else {
                        budget_history($db, $id, $actor, 'save', $from, $from);
                    }
                }
            } else {
                $targets = ['submit' => 'submitted', 'cancel' => 'cancelled', 'approve' => 'approved', 'reject' => 'rejected', 'review' => 'under_review', 'return_revision' => 'draft'];
                $to = $targets[$action];
                $allowed = $action === 'submit' ? $from === 'draft' : ($action === 'cancel' ? in_array($from, ['draft', 'submitted'], true) : in_array($from, ['submitted', 'under_review'], true));
                if (!$allowed) budget_fail('Status RAB tidak mengizinkan aksi ini.', 409);
                $note = budget_text($data['note'] ?? '', 'Catatan keputusan', 2000, in_array($action, ['reject', 'return_revision'], true));
                if (in_array($action, ['approve', 'reject', 'review', 'return_revision'], true)) {
                    if ((int)$request['created_by'] === (int)$actor['id'] && !$permissions['can_self_approve']) {
                        budget_fail('Pengaju tidak dapat menyetujui RAB sendiri.', 403);
                    }
                    if ($action === 'approve') {
                        // Approval authorizes a budget; it never moves cash or posts a journal.
                        budget_apply_approval_amounts($db, $id, $data['approved_items'] ?? null);
                    }
                    budget_query($db, 'UPDATE budget_requests SET status=?,reviewed_by=?,reviewed_by_name=?,review_note=?,reviewed_at=NOW(),version=version+1 WHERE id=?',
                        'sissi', [$to, (int)$actor['id'], $actor['name'], $note, $id]);
                } else {
                    $submittedSql = $action === 'submit' ? ',submitted_at=NOW()' : '';
                    budget_query($db, "UPDATE budget_requests SET status=?,version=version+1 $submittedSql WHERE id=?", 'si', [$to, $id]);
                }
                budget_history($db, $id, $actor, $action, $from, $to, $note);
            }
        }
        $result = budget_read($db, $id);
        $db->commit();
        return $result;
    } catch (Throwable $error) {
        $db->rollback();
        if ($newFile && is_file($newFile)) unlink($newFile);
        throw $error;
    }
}

function budget_realize_direct(mysqli $db, array $actor, array $data, ?array $upload = null): array {
    budget_require_access($actor, $db);
    $permissions = budget_permissions($actor, $db);
    if (!$permissions['can_submit'] && !$permissions['can_approve']) {
        budget_fail('Anda tidak berhak mencatat realisasi anggaran.', 403);
    }

    $budgetId = ac_id($data['budget_request_id'] ?? $data['budgetId'] ?? null, 'Pos anggaran');
    $amountNum = round((float)($data['amount'] ?? $data['nominal'] ?? 0), 2);
    if ($amountNum <= 0) budget_fail('Nominal realisasi harus lebih dari 0.');
    $amountStr = number_format($amountNum, 2, '.', '');
    $amountCents = ac_cents($amountStr);

    $date = ac_date(substr((string)($data['transaction_date'] ?? $data['tanggal'] ?? date('Y-m-d')), 0, 10));
    $description = budget_text((string)($data['description'] ?? $data['deskripsi'] ?? ''), 'Uraian pembayaran', 1000);
    $vendorName = budget_text((string)($data['vendor'] ?? $data['party_name'] ?? 'Vendor / Mitra LPK'), 'Penerima dana / Vendor', 255, false);
    if ($vendorName === '') $vendorName = 'Vendor / Mitra LPK';
    $bankLabel = budget_text((string)($data['sumber_dana'] ?? $data['sumberDana'] ?? 'Bank BCA Operasional'), 'Sumber dana', 150, false);
    if ($bankLabel === '') $bankLabel = 'Bank BCA Operasional';
    $bankAccountId = (int)($data['bank_account_id'] ?? $data['bankAccountId'] ?? 0);
    $driveLink = budget_text((string)($data['attachment_link'] ?? $data['buktiLink'] ?? ''), 'Link bukti', 2048, false);
    if ($driveLink !== '' && (!filter_var($driveLink, FILTER_VALIDATE_URL) || !in_array(strtolower(parse_url($driveLink, PHP_URL_SCHEME) ?? ''), ['http', 'https'], true))) {
        budget_fail('Link bukti harus berupa URL HTTP(S) yang valid.');
    }

    $uploadedPhotoPath = null;
    if ($upload && ($upload['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
        if (!is_uploaded_file($upload['tmp_name'] ?? '') || filesize($upload['tmp_name']) > 8 * 1024 * 1024) {
            budget_fail('Ukuran file bukti maksimal 8 MB.');
        }
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($upload['tmp_name']);
        if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], true)) {
            budget_fail('Bukti harus berformat JPG, PNG, WebP, atau PDF.');
        }
        $dir = __DIR__ . '/../uploads/finance_proofs';
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            budget_fail('Folder bukti transaksi tidak tersedia.', 500);
        }
        $ext = strtolower(pathinfo($upload['name'] ?? '', PATHINFO_EXTENSION));
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'pdf'], true)) {
            $ext = $mime === 'application/pdf' ? 'pdf' : 'jpg';
        }
        $filename = bin2hex(random_bytes(16)) . '.' . $ext;
        if (!move_uploaded_file($upload['tmp_name'], $dir . '/' . $filename)) {
            budget_fail('Gagal menyimpan file bukti realisasi.', 500);
        }
        $uploadedPhotoPath = 'finance_proofs/' . $filename;
    }

    if (!ac_table($db, 'budget_realizations')) {
        require_once __DIR__ . '/accounting_schema.php';
        if (function_exists('install_accounting_schema')) {
            install_accounting_schema($db);
        }
    }

    try {
        return ac_atomic($db, function () use ($db, $actor, $budgetId, $amountCents, $amountNum, $amountStr, $date, $description, $vendorName, $bankLabel, $bankAccountId, $driveLink, $uploadedPhotoPath, $data) {
            $budget = ac_one($db, 'SELECT * FROM budget_requests WHERE id=? FOR UPDATE', [$budgetId]);
            if (!$budget) budget_fail('Pos anggaran tidak ditemukan.', 404);
            if (!in_array($budget['status'], ['approved', 'partially_realized', 'fully_realized'], true)) {
                budget_fail('Hanya anggaran yang telah disetujui (Approved) yang dapat direalisasikan.', 409);
            }
            $approvedTotalCents = ac_cents($budget['approved_amount'] ?? $budget['total_amount']);
            if ($approvedTotalCents <= 0) budget_fail('Pagu anggaran belum memiliki nilai persetujuan.', 409);

            $hasCommitments = ac_table($db, 'budget_commitments');
            $committedRow = $hasCommitments
                ? ac_one($db, "SELECT COALESCE(SUM(c.amount),0) AS total FROM budget_commitments c JOIN budget_request_items i ON i.id=c.budget_item_id WHERE i.budget_request_id=? AND c.status='open'", [$budgetId])
                : ['total' => '0.00'];
            $realizedRow = ac_one($db, "SELECT COALESCE(SUM(amount),0) AS total FROM budget_realizations WHERE budget_request_id=? AND status='recorded'", [$budgetId]);

            $availableTotalCents = $approvedTotalCents - ac_cents($committedRow['total']) - ac_cents($realizedRow['total']);
            if ($amountCents > $availableTotalCents) {
                budget_fail('Nominal realisasi (Rp ' . number_format($amountNum, 0, ',', '.') . ') melebihi sisa pagu anggaran tersedia (Rp ' . number_format($availableTotalCents / 100, 0, ',', '.') . ').', 409);
            }

            $items = ac_rows($db, 'SELECT * FROM budget_request_items WHERE budget_request_id=? ORDER BY id FOR UPDATE', [$budgetId]);
            if (!$items) budget_fail('Item rincian RAB tidak ditemukan.', 409);

            // Ensure approved_amount is populated on items if null
            foreach ($items as &$it) {
                if ($it['approved_amount'] === null) {
                    $it['approved_amount'] = $it['total_amount'];
                    ac_query($db, 'UPDATE budget_request_items SET approved_amount=? WHERE id=?', [$it['total_amount'], (int)$it['id']]);
                }
            }
            unset($it);

            // Allocate across requested item or sequentially across items with remaining capacity
            $requestedItemId = !empty($data['budget_item_id']) ? (int)$data['budget_item_id'] : 0;
            $remainingToAllocate = $amountCents;
            $createdRealizationIds = [];
            $primaryCategory = $items[0]['category'] ?? 'Operasional Kantor';

            foreach ($items as $item) {
                if ($remainingToAllocate <= 0) break;
                $itemId = (int)$item['id'];
                if ($requestedItemId > 0 && $itemId !== $requestedItemId) continue;

                $itemCommitted = $hasCommitments
                    ? ac_cents(ac_one($db, "SELECT COALESCE(SUM(amount),0) AS total FROM budget_commitments WHERE budget_item_id=? AND status='open'", [$itemId])['total'])
                    : 0;
                $itemRealized = ac_cents(ac_one($db, "SELECT COALESCE(SUM(amount),0) AS total FROM budget_realizations WHERE budget_item_id=? AND status='recorded'", [$itemId])['total']);
                $itemAvail = ac_cents($item['approved_amount']) - $itemCommitted - $itemRealized;
                if ($itemAvail <= 0) continue;

                $sliceCents = min($remainingToAllocate, $itemAvail);
                $reqKey = 'real_' . $budgetId . '_' . $itemId . '_' . bin2hex(random_bytes(8));
                ac_query($db, "INSERT INTO budget_realizations (request_key, budget_request_id, budget_item_id, amount, classification, status, created_by) VALUES (?, ?, ?, ?, 'expense', 'recorded', ?)",
                    [$reqKey, $budgetId, $itemId, ac_decimal($sliceCents), (int)$actor['id']]);
                $createdRealizationIds[] = (int)$db->insert_id;
                $primaryCategory = $item['category'] ?: $primaryCategory;
                $remainingToAllocate -= $sliceCents;
            }

            if ($remainingToAllocate > 0) {
                budget_fail('Nominal melebihi sisa pagu pada item RAB yang dipilih.', 409);
            }

            // Record actual paid expense in finance_records and post journal if cash/bank account resolves
            $newExpenseId = null;
            $journalId = null;
            if (ac_table($db, 'finance_records')) {
                foreach ([
                    'status' => "ALTER TABLE finance_records ADD COLUMN status VARCHAR(50) NOT NULL DEFAULT 'Lunas'",
                    'party_name' => "ALTER TABLE finance_records ADD COLUMN party_name VARCHAR(255) NULL AFTER category",
                    'bank_account_id' => "ALTER TABLE finance_records ADD COLUMN bank_account_id INT UNSIGNED NULL",
                    'journal_entry_id' => "ALTER TABLE finance_records ADD COLUMN journal_entry_id BIGINT UNSIGNED NULL",
                ] as $colName => $ddl) {
                    $chk = $db->query("SHOW COLUMNS FROM finance_records LIKE '{$colName}'");
                    if ($chk && $chk->num_rows === 0) { @$db->query($ddl); }
                }

                $resolvedBank = null;
                if (ac_table($db, 'cash_bank_accounts')) {
                    if ($bankAccountId > 0) {
                        $resolvedBank = ac_one($db, 'SELECT b.*, a.is_active AS acc_active, a.is_detail AS acc_detail FROM cash_bank_accounts b LEFT JOIN accounts a ON a.id=b.account_id WHERE b.id=? LIMIT 1', [$bankAccountId]);
                    }
                    if (!$resolvedBank) {
                        $allBanks = ac_rows($db, 'SELECT b.*, a.is_active AS acc_active, a.is_detail AS acc_detail FROM cash_bank_accounts b LEFT JOIN accounts a ON a.id=b.account_id WHERE b.is_active=1');
                        $lowerLabel = strtolower($bankLabel);
                        foreach ($allBanks as $cand) {
                            $cName = strtolower((string)($cand['name'] ?? ''));
                            $cBank = strtolower((string)($cand['bank_name'] ?? ''));
                            if (($cName !== '' && (str_contains($lowerLabel, $cName) || str_contains($cName, $lowerLabel))) ||
                                (str_contains($lowerLabel, 'bca') && (str_contains($cName, 'bca') || str_contains($cBank, 'bca'))) ||
                                ((str_contains($lowerLabel, 'petty') || str_contains($lowerLabel, 'kas')) && (str_contains($cName, 'petty') || str_contains($cName, 'kas')))) {
                                $resolvedBank = $cand;
                                break;
                            }
                        }
                    }
                }

                $resolvedBankId = $resolvedBank ? (int)$resolvedBank['id'] : ($bankAccountId > 0 ? $bankAccountId : null);
                $finalBankName = $resolvedBank ? $resolvedBank['name'] : $bankLabel;
                $rabRef = 'RAB-' . str_pad((string)$budgetId, 6, '0', STR_PAD_LEFT);
                $fullDesc = str_contains($description, $rabRef) ? $description : "{$description} ({$rabRef})";

                ac_query($db, "INSERT INTO finance_records (type, category, party_name, amount, description, transaction_date, created_by, status, source, bank_name, bank_account_id, drive_link, photo_path, metode) VALUES ('expense', ?, ?, ?, ?, ?, ?, 'Paid', ?, ?, ?, ?, ?, 'Transfer')",
                    [$primaryCategory, $vendorName, $amountNum, $fullDesc, $date, (int)$actor['id'], $vendorName, $finalBankName, $resolvedBankId, $driveLink ?: null, $uploadedPhotoPath]);
                $newExpenseId = (int)$db->insert_id;

                if ($resolvedBank && !empty($resolvedBank['account_id']) && ac_table($db, 'journal_entries') && ac_table($db, 'journal_lines') && ac_table($db, 'accounts')) {
                    require_once __DIR__ . '/accounting_journal.php';
                    $cashAccId = (int)$resolvedBank['account_id'];
                    if (!(int)$resolvedBank['acc_active'] || !(int)$resolvedBank['acc_detail']) {
                        ac_query($db, 'UPDATE accounts SET is_active=1, is_detail=1 WHERE id=?', [$cashAccId]);
                    }
                    $expAcc = ac_one($db, "SELECT id FROM accounts WHERE account_group=5 AND is_detail=1 AND is_active=1 ORDER BY CASE WHEN code IN ('5200','5100') THEN 0 ELSE 1 END, code LIMIT 1");
                    if ($expAcc && (int)$expAcc['id'] !== $cashAccId) {
                        ac_query($db, "INSERT IGNORE INTO accounting_periods (month, status) VALUES (?, 'open')", [substr($date, 0, 7)]);
                        $periodRow = ac_one($db, 'SELECT status FROM accounting_periods WHERE month=?', [substr($date, 0, 7)]);
                        if (($periodRow['status'] ?? 'open') === 'open') {
                            $lines = [
                                ['account_id' => (int)$expAcc['id'], 'debit' => $amountStr, 'credit' => '0.00', 'cash_flow_class' => 'operating', 'party_name' => $vendorName, 'department_id' => $budget['department_id'] ?: null],
                                ['account_id' => $cashAccId, 'debit' => '0.00', 'credit' => $amountStr, 'cash_flow_class' => 'operating', 'party_name' => $vendorName, 'department_id' => $budget['department_id'] ?: null],
                            ];
                            $srcKey = $newExpenseId . '-rab-' . $budgetId . '-' . bin2hex(random_bytes(3));
                            $journal = ac_post($db, $actor, $date, 'budget_realization', $srcKey, 'realization_expense', $fullDesc, $lines);
                            $journalId = (int)$journal['id'];
                            ac_query($db, 'UPDATE finance_records SET journal_entry_id=? WHERE id=?', [$journalId, $newExpenseId]);
                            if (!empty($createdRealizationIds[0])) {
                                ac_query($db, 'UPDATE budget_realizations SET journal_entry_id=? WHERE id=?', [$journalId, $createdRealizationIds[0]]);
                            }
                        }
                    }
                }
            }

            $newRealizedTotal = ac_cents(ac_one($db, "SELECT COALESCE(SUM(amount),0) AS total FROM budget_realizations WHERE budget_request_id=? AND status='recorded'", [$budgetId])['total']);
            $newStatus = $newRealizedTotal >= $approvedTotalCents ? 'fully_realized' : 'partially_realized';
            ac_query($db, 'UPDATE budget_requests SET status=?, version=version+1 WHERE id=?', [$newStatus, $budgetId]);
            budget_history($db, $budgetId, $actor, 'realization', $budget['status'], $newStatus, $description . ' — Rp ' . number_format($amountNum, 0, ',', '.'));

            return [
                'budget' => budget_read($db, $budgetId),
                'expense_id' => $newExpenseId,
                'journal_entry_id' => $journalId,
                'realization_ids' => $createdRealizationIds,
            ];
        });
    } catch (Throwable $e) {
        if ($uploadedPhotoPath) {
            $full = __DIR__ . '/../uploads/' . $uploadedPhotoPath;
            if (is_file($full)) @unlink($full);
        }
        throw $e;
    }
}
