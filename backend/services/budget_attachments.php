<?php
function budget_attachment_dir(): string {
    return defined('BUDGET_ATTACHMENT_DIR') ? BUDGET_ATTACHMENT_DIR : __DIR__ . '/../storage/budget-attachments';
}

function budget_attachment_path(string $key): string {
    if (!preg_match('/^[a-f0-9]{32}$/D', $key)) budget_fail('Lampiran tidak ditemukan.', 404);
    return budget_attachment_dir() . '/' . $key . '.bin';
}

function budget_uploads(array $uploads): array {
    if (!$uploads) return [];
    if (isset($uploads['name']) && is_array($uploads['name'])) {
        $normalized = [];
        foreach ($uploads['name'] as $index => $name) {
            $normalized[] = [
                'name' => $name,
                'type' => $uploads['type'][$index] ?? '',
                'tmp_name' => $uploads['tmp_name'][$index] ?? '',
                'error' => $uploads['error'][$index] ?? UPLOAD_ERR_NO_FILE,
                'size' => $uploads['size'][$index] ?? 0,
            ];
        }
        return $normalized;
    }
    return [$uploads];
}

function budget_validate_attachment_link(string $link): string {
    $link = budget_text($link, 'Link referensi', 2048);
    if (!filter_var($link, FILTER_VALIDATE_URL) || !in_array(strtolower(parse_url($link, PHP_URL_SCHEME) ?? ''), ['http', 'https'], true)
        || parse_url($link, PHP_URL_USER) !== null || parse_url($link, PHP_URL_PASS) !== null) {
        budget_fail('Link referensi harus berupa URL http:// atau https:// yang valid.');
    }
    return $link;
}

function budget_update_attachments(mysqli $db, int $id, array $data, array $uploads, ?string &$newFile): void {
    $mode = $data['attachment_action'] ?? 'keep';
    if (!in_array($mode, ['keep', 'remove', 'replace', 'upload'], true)) budget_fail('Pilihan lampiran tidak valid.');
    if ($mode === 'upload') $mode = 'replace';
    if (!ac_table($db, 'budget_request_attachments')) budget_fail('Penyimpanan lampiran RAB belum siap.', 500);
    $hasSingularLink = array_key_exists('attachment_link', $data) && is_string($data['attachment_link']) && trim($data['attachment_link']) !== '';
    if ($mode === 'keep' && ($uploads || array_key_exists('attachment_links', $data) || $hasSingularLink)) $mode = 'replace';
    if ($mode === 'keep') return;

    $keepIds = array_values(array_filter(array_map('intval', is_array($data['attachment_keep_ids'] ?? null) ? $data['attachment_keep_ids'] : []), static fn($v) => $v > 0));
    if ($mode === 'remove') $keepIds = [];
    $keepSql = $keepIds ? ' AND id NOT IN (' . implode(',', $keepIds) . ')' : '';
    ac_query($db, 'DELETE FROM budget_request_attachments WHERE budget_request_id=?' . $keepSql, [$id]);

    $copyFrom = (int)($data['copy_attachment_from'] ?? 0);
    if ($mode !== 'remove' && $copyFrom > 0 && !$uploads) {
        $source = ac_one($db, 'SELECT status FROM budget_requests WHERE id=?', [$copyFrom]);
        if (!$source || !in_array($source['status'], ['rejected', 'cancelled'], true)) budget_fail('Lampiran hanya dapat disalin dari RAB yang ditolak atau dibatalkan.');
        foreach (ac_rows($db, 'SELECT attachment_type,attachment_key,attachment_name,attachment_mime,attachment_link FROM budget_request_attachments WHERE budget_request_id=? ORDER BY id', [$copyFrom]) as $attachment) {
            ac_query($db, 'INSERT INTO budget_request_attachments (budget_request_id,attachment_type,attachment_key,attachment_name,attachment_mime,attachment_link) VALUES(?,?,?,?,?,?)', [$id, $attachment['attachment_type'], $attachment['attachment_key'], $attachment['attachment_name'], $attachment['attachment_mime'], $attachment['attachment_link']]);
        }
    }

    $links = is_array($data['attachment_links'] ?? null) ? $data['attachment_links'] : [];
    if ($mode !== 'remove' && $hasSingularLink) {
        $links[] = $data['attachment_link'];
    }
    foreach ($links as $link) {
        if (!is_string($link) || trim($link) === '') continue;
        $link = budget_validate_attachment_link($link);
        if (!ac_one($db, 'SELECT id FROM budget_request_attachments WHERE budget_request_id=? AND attachment_type=\'link\' AND attachment_link=? LIMIT 1', [$id, $link])) {
            ac_query($db, 'INSERT INTO budget_request_attachments (budget_request_id,attachment_type,attachment_link) VALUES(?,?,?)', [$id, 'link', $link]);
        }
    }

    $files = budget_uploads($uploads);
    if (count($files) > 10) budget_fail('Maksimal 10 file lampiran RAB.');
    foreach ($files as $upload) {
        if (($upload['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) continue;
        if (($upload['error'] ?? UPLOAD_ERR_OK) !== UPLOAD_ERR_OK) budget_fail('Salah satu file lampiran gagal diunggah.');
        $temporary = $upload['tmp_name'] ?? '';
        $size = (int)($upload['size'] ?? 0);
        if (!is_uploaded_file($temporary) || $size < 1 || $size > 2 * 1024 * 1024) budget_fail('Setiap file lampiran maksimal 2 MB.');
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($temporary);
        if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], true)) budget_fail('File harus berupa JPG, PNG, WebP, atau PDF.');
        if ($mime !== 'application/pdf') {
            $image = @getimagesize($temporary);
            if (!$image || $image['mime'] !== $mime) budget_fail('File gambar harus valid.');
        }
        $name = budget_text(basename(str_replace('\\', '/', $upload['name'] ?? 'lampiran')), 'Nama file', 255);
        if (!is_dir(budget_attachment_dir()) && !mkdir(budget_attachment_dir(), 0750, true) && !is_dir(budget_attachment_dir())) throw new RuntimeException('Cannot create attachment directory');
        $key = bin2hex(random_bytes(16));
        $newFile = budget_attachment_path($key);
        if (!move_uploaded_file($temporary, $newFile)) throw new RuntimeException('Cannot store RAB attachment');
        ac_query($db, 'INSERT INTO budget_request_attachments (budget_request_id,attachment_type,attachment_key,attachment_name,attachment_mime) VALUES(?,?,?,?,?)', [$id, 'file', $key, $name, $mime]);
    }

    $firstFile = ac_one($db, "SELECT * FROM budget_request_attachments WHERE budget_request_id=? AND attachment_type='file' ORDER BY id LIMIT 1", [$id]);
    $firstLink = ac_one($db, "SELECT * FROM budget_request_attachments WHERE budget_request_id=? AND attachment_type='link' ORDER BY id LIMIT 1", [$id]);
    ac_query($db, 'UPDATE budget_requests SET attachment_key=?,attachment_name=?,attachment_link=? WHERE id=?', [$firstFile['attachment_key'] ?? null, $firstFile['attachment_name'] ?? null, $firstLink['attachment_link'] ?? null, $id]);
}

function budget_serve_attachment(mysqli $db, int $id, string $key): void {
    $path = budget_attachment_path($key);
    $request = budget_read($db, $id);
    $found = false;
    foreach (($request['attachments'] ?? []) as $attachment) {
        if (($attachment['attachment_key'] ?? null) === $key) { $found = true; break; }
    }
    if (!$found) {
        foreach ($request['history'] as $event) {
            $snapshot = json_decode($event['snapshot_json'], true);
            foreach (($snapshot['attachments'] ?? []) as $attachment) {
                if (($attachment['attachment_key'] ?? null) === $key) { $found = true; break 2; }
            }
            if (($snapshot['attachment_key'] ?? null) === $key) $found = true;
        }
    }
    if (!$found || !is_file($path)) budget_fail('Lampiran tidak ditemukan.', 404);
    header('Content-Type: ' . (new finfo(FILEINFO_MIME_TYPE))->file($path));
    header('X-Content-Type-Options: nosniff');
    header('Content-Length: ' . filesize($path));
    readfile($path);
}
