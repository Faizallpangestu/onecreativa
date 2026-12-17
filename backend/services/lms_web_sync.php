<?php
/**
 * Sinkronisasi 2-arah (mirror) data siswa LMS dari creativabridging.com.
 * Aturan LMS Creativa:
 * 1. Hanya program Intensif & Dana Talang yang ditarik dan tampil di LMS.
 * 2. Matching Job, Sotsugyousei, dan Alumni dikecualikan.
 * 3. Profil web yang tidak lagi memenuhi cakupan sinkronisasi menjadi nonaktif.
 */

if (!function_exists('lms_fetch_remote_participants')) {
    function lms_fetch_remote_participants(): array {
        $fetchJson = static function (string $url): array {
            if (!function_exists('curl_init')) {
                return ['ok' => false, 'error' => 'Ekstensi cURL PHP tidak tersedia', 'data' => null];
            }
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_TIMEOUT => 12,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_USERAGENT => 'OneCreativa/2.0 (LMS-Sync)',
            ]);
            $res = curl_exec($ch);
            $err = curl_error($ch);
            $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($res === false || $status < 200 || $status >= 300) {
                return ['ok' => false, 'error' => $err ?: ('HTTP ' . $status), 'data' => null];
            }
            $decoded = json_decode($res, true);
            if (!is_array($decoded)) {
                return ['ok' => false, 'error' => 'Respons bukan JSON valid', 'data' => null];
            }
            return ['ok' => true, 'error' => '', 'data' => $decoded];
        };

        $primary = $fetchJson('https://creativabridging.com/api/index.php?table=participants');
        if ($primary['ok']) {
            if (isset($primary['data']['data']) && is_array($primary['data']['data'])) {
                return ['ok' => true, 'rows' => $primary['data']['data'], 'error' => ''];
            }
            if (array_is_list($primary['data'])) {
                return ['ok' => true, 'rows' => $primary['data'], 'error' => ''];
            }
        }

        $fallback = $fetchJson('https://creativabridging.com/api_peserta.php?api_key=CREATIVA_SYNC_SECRET_2026');
        if ($fallback['ok'] && isset($fallback['data']['data']) && is_array($fallback['data']['data'])) {
            return ['ok' => true, 'rows' => $fallback['data']['data'], 'error' => ''];
        }

        return [
            'ok' => false,
            'rows' => [],
            'error' => $primary['error'] ?: $fallback['error'] ?: 'Gagal mengambil data dari creativabridging.com'
        ];
    }
}

if (!function_exists('lms_classify_web_participant')) {
    /**
     * Validasi dan normalisasi peserta dari creativabridging.com khusus LMS (Intensif & Dana Talang).
     * Mengembalikan array ternormalisasi atau null jika tidak memenuhi syarat LMS.
     */
    function lms_classify_web_participant(array $p): ?array {
        $details = [];
        if (!empty($p['details'])) {
            if (is_array($p['details'])) {
                $details = $p['details'];
            } elseif (is_string($p['details'])) {
                $parsedDet = json_decode($p['details'], true);
                if (is_array($parsedDet)) {
                    $details = $parsedDet;
                }
            }
        }

        $name = trim((string)($p['nama'] ?? $p['name'] ?? $p['namaLengkap'] ?? $details['namaLengkap'] ?? ''));
        $rawId = (int)($p['id'] ?? 0);
        if ($name === '' || $rawId <= 0) {
            return null;
        }

        $rawProgram = trim((string)($p['program'] ?? ''));
        $programMinat = trim((string)($p['programMinat'] ?? $details['programMinat'] ?? ''));
        $metode = trim((string)($details['metodePembayaran'] ?? $p['metodePembayaran'] ?? $p['metode_pembayaran'] ?? $p['tipe_pembayaran'] ?? ''));
        $rawStatus = trim((string)($p['status'] ?? ''));

        $programCheck = strtolower(trim($rawProgram . ' ' . $rawStatus));
        if (
            str_contains($programCheck, 'sotsugyo') ||
            str_contains($programCheck, 'shotsugyo') ||
            str_contains($programCheck, 'alumni') ||
            str_contains($programCheck, 'matching')
        ) {
            return null;
        }

        $haystack = strtolower(trim(
            $rawProgram . ' ' .
            $programMinat . ' ' .
            $metode . ' ' .
            ($p['program_type'] ?? '') . ' ' .
            ($details['program_type'] ?? '') . ' ' .
            ($details['skema'] ?? '')
        ));

        $isIntensif = str_contains($haystack, 'intensif');
        $isDanaTalang = str_contains($haystack, 'talang');

        if (!$isIntensif && !$isDanaTalang) {
            return null;
        }

        // Normalisasi label program yang tampil di LMS
        $normalizedProgram = $rawProgram;
        $rawProgLower = strtolower($rawProgram);
        if ($isDanaTalang && !str_contains($rawProgLower, 'talang')) {
            $normalizedProgram = $rawProgram !== '' ? ($rawProgram . ' (Dana Talang)') : 'Program Dana Talang';
        } elseif ($normalizedProgram === '' || (!str_contains($rawProgLower, 'intensif') && !str_contains($rawProgLower, 'talang'))) {
            $normalizedProgram = $programMinat !== '' ? $programMinat : ($isDanaTalang ? 'Program Dana Talang' : 'Kelas Intensif');
        }

        $phone = trim((string)($p['phone'] ?? $p['no_wa'] ?? $p['noWhatsapp'] ?? $details['noWhatsapp'] ?? ''));
        $email = trim((string)($p['email'] ?? $details['email'] ?? ''));
        $noKtp = trim((string)($p['noKtp'] ?? $p['no_ktp'] ?? $details['noKtp'] ?? ''));
        $level = trim((string)($p['kemampuanBahasa'] ?? $details['kemampuanBahasa'] ?? 'N5'));
        if (!in_array(strtoupper($level), ['N5', 'N4', 'N3', 'N2', 'N1'], true)) {
            $level = 'N5';
        } else {
            $level = strtoupper($level);
        }

        $feeStatus = strtolower(trim((string)($p['fee_status'] ?? $details['fee_status'] ?? '')));
        $payStatus = strtolower(trim((string)($p['payment_status'] ?? $details['payment_status'] ?? '')));
        $feeAmount = (float)($p['fee_amount'] ?? $details['fee_amount'] ?? 0);
        $feeProofUrl = trim((string)($p['fee_proof_url'] ?? $details['fee_proof_url'] ?? ''));

        if ($isDanaTalang) {
            $metode = 'Full Payment';
        } elseif ($metode === '') {
            if (stripos($normalizedProgram, 'cicil') !== false) {
                $metode = 'Cicilan';
            } else {
                $metode = 'Full Payment';
            }
        }
        $metodeLower = strtolower($metode);

        $hasPaidRemote = (
            $feeAmount > 0 ||
            $feeProofUrl !== '' ||
            str_contains($feeStatus, 'lunas') ||
            str_contains($feeStatus, 'cicil') ||
            str_contains($feeStatus, 'dp') ||
            str_contains($feeStatus, 'verif') ||
            str_contains($payStatus, 'paid') ||
            str_contains($payStatus, 'lunas') ||
            str_contains($metodeLower, 'lunas') ||
            str_contains($metodeLower, 'dp') ||
            strtolower($rawStatus) === 'pembayaran'
        );

        $isCicilan = $isDanaTalang ? false : (stripos($metode, 'cicil') !== false || stripos($metode, 'dp') !== false);
        $totalBiaya = (float)($p['total_biaya'] ?? $details['total_biaya'] ?? 0);
        if ($totalBiaya <= 0) {
            $totalBiaya = $isDanaTalang ? 5000000.00 : ($isCicilan ? 15000000.00 : 12000000.00);
        }

        $kota = trim((string)($p['kotaDomisili'] ?? $p['kota'] ?? $details['kotaDomisili'] ?? 'Cianjur'));
        $lokasi = trim((string)($p['lokasiTinggal'] ?? $details['lokasiTinggal'] ?? ''));
        $alamatLengkap = trim((string)($details['alamatLengkap'] ?? ''));
        $alamat = $alamatLengkap !== '' ? ($alamatLengkap . ($kota ? ', ' . $kota : '')) : ($kota . ($lokasi ? ', ' . $lokasi : ', Jawa Barat'));
        $batch = !empty($p['batch']) ? trim((string)$p['batch']) : 'Batch 2';
        $nis = !empty($p['nis']) ? trim((string)$p['nis']) : ('TGCJ' . date('ym') . str_pad((string)$rawId, 3, '0', STR_PAD_LEFT));
        $status = $hasPaidRemote ? 'Aktif' : 'Menunggu Pembayaran';
        $photo = trim((string)($p['foto_profil'] ?? $p['fotoProfil'] ?? $p['profile_photo'] ?? $p['photo_url'] ?? $p['profile_picture'] ?? $p['avatar'] ?? $p['foto'] ?? $p['photo'] ?? $details['foto_profil'] ?? $details['fotoProfil'] ?? $details['profile_photo'] ?? $details['photo_url'] ?? $details['profile_picture'] ?? $details['avatar'] ?? $details['foto'] ?? $details['photo'] ?? ''));

        return [
            'web_id' => $rawId,
            'name' => $name,
            'phone' => $phone,
            'email' => $email,
            'no_ktp' => $noKtp,
            'program' => $normalizedProgram,
            'is_dana_talang' => $isDanaTalang,
            'has_paid_remote' => $hasPaidRemote,
            'metode_pembayaran' => $metode,
            'total_biaya' => $totalBiaya,
            'status' => $status,
            'kota' => $kota,
            'alamat' => $alamat,
            'batch' => $batch,
            'level' => $level,
            'nis' => $nis,
            'photo' => $photo,
            'raw' => $p,
            'details' => $details,
        ];
    }
}

if (!function_exists('lms_ensure_peserta_columns')) {
    function lms_ensure_peserta_columns(mysqli $conn): void {
        $existingCols = [];
        if ($colRes = mysqli_query($conn, "SHOW COLUMNS FROM peserta_intensif")) {
            while ($col = mysqli_fetch_assoc($colRes)) {
                $existingCols[strtolower($col['Field'])] = true;
            }
        }
        $columnsToEnsure = [
            'web_id' => 'INT(11) DEFAULT NULL',
            'affiliator' => 'VARCHAR(100) DEFAULT NULL',
            'nis' => 'VARCHAR(50) DEFAULT NULL',
            'program' => "VARCHAR(150) DEFAULT 'Kelas Intensif'",
            'metode_pembayaran' => 'VARCHAR(100) DEFAULT NULL',
            'total_biaya' => 'DECIMAL(15,2) DEFAULT NULL',
            'batch' => "VARCHAR(100) DEFAULT 'Batch 2'",
            'level' => "VARCHAR(50) DEFAULT 'N5'",
            'alamat' => 'TEXT DEFAULT NULL',
            'kota' => "VARCHAR(100) DEFAULT 'Kab. Cianjur'",
            'provinsi' => "VARCHAR(100) DEFAULT 'Jawa Barat'",
            'kode_pos' => "VARCHAR(20) DEFAULT '43211'",
            'negara' => "VARCHAR(50) DEFAULT 'Indonesia'",
            'source' => "VARCHAR(50) DEFAULT 'creativabridging.com'",
            'status' => "VARCHAR(50) DEFAULT 'Aktif'",
            'no_ktp' => 'VARCHAR(50) DEFAULT NULL',
            'foto_profil' => 'VARCHAR(500) DEFAULT NULL',
        ];
        foreach ($columnsToEnsure as $colName => $colDef) {
            if (!isset($existingCols[$colName])) {
                @mysqli_query($conn, "ALTER TABLE `peserta_intensif` ADD COLUMN `$colName` $colDef");
            }
        }
    }
}

if (!function_exists('lms_archive_stale_peserta')) {
    /**
     * Nonaktifkan profil sumber web yang tidak lagi masuk daftar sinkronisasi.
     */
    function lms_archive_stale_peserta(mysqli $conn, array $eligibleWebIds): int {
        if (count($eligibleWebIds) > 0) {
            $idList = implode(',', array_map('intval', $eligibleWebIds));
            $cond = "(source = 'creativabridging.com' OR web_id IS NOT NULL) AND (web_id IS NULL OR web_id NOT IN ($idList))";
        } else {
            $cond = "source = 'creativabridging.com' OR web_id IS NOT NULL";
        }

        $conn->query("UPDATE peserta_intensif SET status='Nonaktif (Sinkron)' WHERE ($cond)
            AND LOWER(TRIM(COALESCE(status,''))) NOT IN ('nonaktif','inactive','nonaktif (sinkron)','lulus program','alumni')");
        return max(0, (int)$conn->affected_rows);
    }
}

if (!function_exists('lms_sync_students_from_web')) {
    /**
     * Menarik siswa Program Intensif & Dana Talang dari creativabridging.com,
     * melakukan upsert ke peserta_intensif dan menonaktifkan profil web di luar cakupan.
     */
    function lms_sync_students_from_web(mysqli $conn, bool $force = false): array {
        $now = time();
        $cooldownSeconds = 30;

        if (!$force) {
            if ($resTs = @mysqli_query($conn, "SELECT setting_value FROM lms_settings WHERE setting_key = 'last_web_sync_at' LIMIT 1")) {
                if ($rowTs = mysqli_fetch_assoc($resTs)) {
                    $lastSync = (int)($rowTs['setting_value'] ?? 0);
                    if ($lastSync > 0 && ($now - $lastSync) < $cooldownSeconds) {
                        return [
                            'ok' => true,
                            'throttled' => true,
                            'last_sync' => $lastSync,
                        ];
                    }
                }
            }
        }

        $remote = lms_fetch_remote_participants();
        if (!$remote['ok'] || !is_array($remote['rows'])) {
            return [
                'ok' => false,
                'throttled' => false,
                'error' => $remote['error'] ?? 'Upstream gagal',
            ];
        }

        lms_ensure_peserta_columns($conn);

        $eligibleWebIds = [];
        $inserted = 0;
        $updated = 0;
        $archived = 0;

        foreach ($remote['rows'] as $p) {
            if (!is_array($p)) {
                continue;
            }
            $norm = lms_classify_web_participant($p);
            if ($norm === null) {
                continue;
            }

            $rawId = $norm['web_id'];
            $eligibleWebIds[] = $rawId;

            $existing = null;
            $stmt = $conn->prepare("SELECT id, nis, status, metode_pembayaran FROM peserta_intensif WHERE web_id = ? LIMIT 1");
            $stmt->bind_param("i", $rawId);
            $stmt->execute();
            $existing = $stmt->get_result()->fetch_assoc();
            $stmt->close();

            if (!$existing && $norm['email'] !== '') {
                $stmt = $conn->prepare("SELECT id, nis, status, metode_pembayaran FROM peserta_intensif WHERE email = ? LIMIT 1");
                $stmt->bind_param("s", $norm['email']);
                $stmt->execute();
                $existing = $stmt->get_result()->fetch_assoc();
                $stmt->close();
            }
            if (!$existing && $norm['phone'] !== '' && $norm['phone'] !== '-') {
                $stmt = $conn->prepare("SELECT id, nis, status, metode_pembayaran FROM peserta_intensif WHERE no_wa = ? LIMIT 1");
                $stmt->bind_param("s", $norm['phone']);
                $stmt->execute();
                $existing = $stmt->get_result()->fetch_assoc();
                $stmt->close();
            }

            if ($existing) {
                $existingId = (int)$existing['id'];
                $existingNis = !empty($existing['nis']) ? $existing['nis'] : $norm['nis'];
                // Pertahankan status Aktif jika sudah terverifikasi pembayaran lokal di billing
                $finalStatus = (strcasecmp((string)($existing['status'] ?? ''), 'Aktif') === 0 || $norm['has_paid_remote'])
                    ? 'Aktif'
                    : $norm['status'];
                if (in_array(strtolower(trim($existing['status'] ?? '')), ['nonaktif','inactive','lulus program','alumni'], true)) {
                    $finalStatus = $existing['status'];
                }
                $finalMetode = $norm['metode_pembayaran'];
                if ($finalMetode === 'Full Payment' && !empty($existing['metode_pembayaran']) && stripos((string)$existing['metode_pembayaran'], 'lunas') !== false) {
                    $finalMetode = (string)$existing['metode_pembayaran'];
                }

                $upd = $conn->prepare("UPDATE peserta_intensif SET nama_lengkap=?, no_wa=?, email=?, no_ktp=?, program=?, metode_pembayaran=?, total_biaya=?, status=?, kota=?, alamat=?, nis=?, batch=?, level=?, web_id=?, foto_profil=IF(?<>'',?,foto_profil), source='creativabridging.com' WHERE id=?");
                $upd->bind_param(
                    "ssssssdssssssissi",
                    $norm['name'],
                    $norm['phone'],
                    $norm['email'],
                    $norm['no_ktp'],
                    $norm['program'],
                    $finalMetode,
                    $norm['total_biaya'],
                    $finalStatus,
                    $norm['kota'],
                    $norm['alamat'],
                    $existingNis,
                    $norm['batch'],
                    $norm['level'],
                    $rawId,
                    $norm['photo'],
                    $norm['photo'],
                    $existingId
                );
                $upd->execute();
                $upd->close();
                $updated++;
            } else {
                $ins = $conn->prepare("INSERT INTO peserta_intensif (nama_lengkap, no_wa, email, no_ktp, program, metode_pembayaran, total_biaya, status, kota, provinsi, negara, alamat, nis, batch, level, web_id, foto_profil, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Jawa Barat', 'Indonesia', ?, ?, ?, ?, ?, ?, 'creativabridging.com')");
                $ins->bind_param(
                    "ssssssdssssssis",
                    $norm['name'],
                    $norm['phone'],
                    $norm['email'],
                    $norm['no_ktp'],
                    $norm['program'],
                    $norm['metode_pembayaran'],
                    $norm['total_biaya'],
                    $norm['status'],
                    $norm['kota'],
                    $norm['alamat'],
                    $norm['nis'],
                    $norm['batch'],
                    $norm['level'],
                    $rawId,
                    $norm['photo']
                );
                $ins->execute();
                $ins->close();
                $inserted++;
            }
        }

        // Profil web di luar cakupan menjadi nonaktif setelah respons daftar valid.
        if (count($remote['rows']) > 0) {
            $archived = lms_archive_stale_peserta($conn, $eligibleWebIds);
        }

        // Catat timestamp sinkronisasi terakhir
        $nowStr = (string)$now;
        if ($stTs = $conn->prepare("INSERT INTO lms_settings (setting_key, setting_value) VALUES ('last_web_sync_at', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)")) {
            $stTs->bind_param("s", $nowStr);
            $stTs->execute();
            $stTs->close();
        }

        return [
            'ok' => true,
            'throttled' => false,
            'remote_total' => count($remote['rows']),
            'eligible_count' => count($eligibleWebIds),
            'inserted' => $inserted,
            'updated' => $updated,
            'archived' => $archived,
            'deleted' => 0,
            'last_sync' => $now,
        ];
    }
}
