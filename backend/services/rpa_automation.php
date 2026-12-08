<?php
/**
 * Shared helper untuk RPA Invoice & Receipt Automation (Fase 1 & Fase 2)
 */

$rpaConfig = __DIR__ . '/../config/rpa_config.php';
if (is_file($rpaConfig)) {
    include_once $rpaConfig;
}

$rpaLocalConfig = __DIR__ . '/../config/rpa.local.php';
if (is_file($rpaLocalConfig)) {
    include_once $rpaLocalConfig;
}

if (!function_exists('rpa_get_secret')) {
    function rpa_get_secret(): string {
        if (defined('CREATIVA_WEBHOOK_SECRET') && CREATIVA_WEBHOOK_SECRET !== '') {
            return (string)CREATIVA_WEBHOOK_SECRET;
        }
        $envSecret = getenv('CREATIVA_WEBHOOK_SECRET');
        return ($envSecret !== false && trim($envSecret) !== '') ? trim($envSecret) : 'CREATIVA_SYNC_SECRET_2026';
    }
}

if (!function_exists('rpa_get_receipt_webhook_url')) {
    function rpa_get_receipt_webhook_url(): string {
        $stored = function_exists('rpa_load_stored_settings') ? rpa_load_stored_settings() : [];
        if (!empty($stored['n8n_receipt_webhook_url']) && trim((string)$stored['n8n_receipt_webhook_url']) !== '') {
            return trim((string)$stored['n8n_receipt_webhook_url']);
        }
        if (defined('N8N_RECEIPT_WEBHOOK_URL') && trim((string)N8N_RECEIPT_WEBHOOK_URL) !== '') {
            return trim((string)N8N_RECEIPT_WEBHOOK_URL);
        }
        $envUrl = getenv('N8N_RECEIPT_WEBHOOK_URL');
        return ($envUrl !== false && trim($envUrl) !== '') ? trim($envUrl) : '';
    }
}

if (!function_exists('rpa_base_api_url')) {
    function rpa_base_api_url(): string {
        if (defined('CREATIVA_PUBLIC_API_URL') && CREATIVA_PUBLIC_API_URL !== '') {
            return rtrim((string)CREATIVA_PUBLIC_API_URL, '/');
        }
        $host = strtolower(trim((string)($_SERVER['HTTP_HOST'] ?? '')));
        if ($host !== '' && (str_starts_with($host, 'localhost') || str_starts_with($host, '127.0.0.1'))) {
            $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
            return "{$scheme}://{$host}/One-creativa/backend/api";
        }
        return 'https://one.creativabridging.com/api';
    }
}

if (!function_exists('rpa_public_status_base_url')) {
    function rpa_public_status_base_url(): string {
        if (defined('CREATIVA_PUBLIC_STATUS_BASE_URL') && CREATIVA_PUBLIC_STATUS_BASE_URL !== '') {
            return rtrim((string)CREATIVA_PUBLIC_STATUS_BASE_URL, '/');
        }
        $envUrl = getenv('CREATIVA_PUBLIC_STATUS_BASE_URL');
        if ($envUrl !== false && trim($envUrl) !== '') {
            return rtrim(trim($envUrl), '/');
        }
        return 'https://creativabridging.com/siswa/dashboard';
    }
}

if (!function_exists('rpa_format_wa_phone')) {
    function rpa_format_wa_phone(string $phone): string {
        $digits = preg_replace('/[^0-9]/', '', $phone) ?: '';
        if ($digits !== '' && str_starts_with($digits, '0')) {
            $digits = '62' . substr($digits, 1);
        }
        return $digits;
    }
}

if (!function_exists('rpa_terbilang_chunk')) {
    function rpa_terbilang_chunk(int $angka): string {
        $satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
        if ($angka < 12) return $satuan[$angka];
        if ($angka < 20) return rpa_terbilang_chunk($angka - 10) . ' Belas';
        if ($angka < 100) return trim(rpa_terbilang_chunk(intdiv($angka, 10)) . ' Puluh ' . rpa_terbilang_chunk($angka % 10));
        if ($angka < 200) return trim('Seratus ' . rpa_terbilang_chunk($angka - 100));
        if ($angka < 1000) return trim(rpa_terbilang_chunk(intdiv($angka, 100)) . ' Ratus ' . rpa_terbilang_chunk($angka % 100));
        if ($angka < 2000) return trim('Seribu ' . rpa_terbilang_chunk($angka - 1000));
        if ($angka < 1000000) return trim(rpa_terbilang_chunk(intdiv($angka, 1000)) . ' Ribu ' . rpa_terbilang_chunk($angka % 1000));
        if ($angka < 1000000000) return trim(rpa_terbilang_chunk(intdiv($angka, 1000000)) . ' Juta ' . rpa_terbilang_chunk($angka % 1000000));
        if ($angka < 1000000000000) return trim(rpa_terbilang_chunk(intdiv($angka, 1000000000)) . ' Miliar ' . rpa_terbilang_chunk($angka % 1000000000));
        return trim(rpa_terbilang_chunk(intdiv($angka, 1000000000000)) . ' Triliun ' . rpa_terbilang_chunk($angka % 1000000000000));
    }
}

if (!function_exists('rpa_terbilang')) {
    function rpa_terbilang($amount): string {
        $num = (int)round(abs((float)$amount));
        if ($num === 0) return 'Nol Rupiah';
        $words = preg_replace('/\s+/', ' ', trim(rpa_terbilang_chunk($num)));
        return $words . ' Rupiah';
    }
}

if (!function_exists('rpa_format_receipt_number')) {
    function rpa_format_receipt_number(int $paymentId, ?string $paymentDate = null): string {
        $ts = $paymentDate ? strtotime($paymentDate) : false;
        $ym = $ts !== false ? date('ym', $ts) : date('ym');
        return 'RCT-' . $ym . '-' . str_pad((string)$paymentId, 4, '0', STR_PAD_LEFT);
    }
}

if (!function_exists('rpa_ensure_billing_columns')) {
    function rpa_ensure_billing_columns(mysqli $conn): void {
        foreach (['public_token' => 'VARCHAR(64) NULL', 'meta_json' => 'LONGTEXT NULL'] as $col => $def) {
            $chk = @mysqli_query($conn, "SHOW COLUMNS FROM `billing_invoices` LIKE '{$col}'");
            if ($chk && mysqli_num_rows($chk) === 0) {
                @mysqli_query($conn, "ALTER TABLE `billing_invoices` ADD COLUMN `{$col}` {$def}");
            }
        }
        foreach (['proof_path' => 'VARCHAR(255) NULL', 'external_ref' => 'VARCHAR(255) NULL'] as $col => $def) {
            $chk = @mysqli_query($conn, "SHOW COLUMNS FROM `billing_pembayaran` LIKE '{$col}'");
            if ($chk && mysqli_num_rows($chk) === 0) {
                @mysqli_query($conn, "ALTER TABLE `billing_pembayaran` ADD COLUMN `{$col}` {$def}");
            }
        }
    }
}

if (!function_exists('rpa_ensure_automation_logs_table')) {
    function rpa_ensure_automation_logs_table(mysqli $conn): void {
        @mysqli_query($conn, "CREATE TABLE IF NOT EXISTS `automation_logs` (
            `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
            `invoice_id` VARCHAR(64) NOT NULL,
            `stage` VARCHAR(64) NOT NULL DEFAULT 'phase1_delivery',
            `channel` VARCHAR(32) NOT NULL DEFAULT 'n8n',
            `status` VARCHAR(32) NOT NULL DEFAULT 'success',
            `recipient` VARCHAR(255) NULL,
            `detail_json` LONGTEXT NULL,
            `error_message` TEXT NULL,
            `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
            INDEX `idx_invoice` (`invoice_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    }
}

if (!function_exists('rpa_ensure_processed_table')) {
    function rpa_ensure_processed_table(mysqli $conn): void {
        @mysqli_query($conn, "CREATE TABLE IF NOT EXISTS `rpa_processed_registrations` (
            `web_id` INT NOT NULL PRIMARY KEY,
            `invoice_id` VARCHAR(64) NOT NULL,
            `customer` VARCHAR(255) NOT NULL,
            `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            `deleted_at` DATETIME NULL,
            INDEX `idx_rpa_proc_inv` (`invoice_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    }
}

if (!function_exists('rpa_ensure_invoice_token')) {
    function rpa_ensure_invoice_token(mysqli $conn, string $invoiceId): string {
        rpa_ensure_billing_columns($conn);
        $stmt = $conn->prepare("SELECT public_token FROM billing_invoices WHERE id = ? LIMIT 1");
        if (!$stmt) return '';
        $stmt->bind_param('s', $invoiceId);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        $token = trim((string)($row['public_token'] ?? ''));
        if ($token === '') {
            $token = bin2hex(random_bytes(16));
            $uStmt = $conn->prepare("UPDATE billing_invoices SET public_token = ? WHERE id = ?");
            if ($uStmt) {
                $uStmt->bind_param('ss', $token, $invoiceId);
                $uStmt->execute();
                $uStmt->close();
            }
        }
        return $token;
    }
}

if (!function_exists('rpa_build_public_urls')) {
    function rpa_build_public_urls(string $invoiceId, string $token, ?int $paymentId = null): array {
        $baseApi = rpa_base_api_url();
        $invEncoded = rawurlencode($invoiceId);
        $tokEncoded = rawurlencode($token);
        $invoiceUrl = "{$baseApi}/invoice_document.php?id={$invEncoded}&token={$tokEncoded}";
        $statusUrl = rpa_public_status_base_url() . "?inv={$invEncoded}&token={$tokEncoded}";
        $receiptUrl = $paymentId !== null && $paymentId > 0
            ? "{$baseApi}/receipt_document.php?id={$invEncoded}&payment_id={$paymentId}&token={$tokEncoded}"
            : "{$baseApi}/receipt_document.php?id={$invEncoded}&token={$tokEncoded}";
        return [
            'invoice_url' => $invoiceUrl,
            'pdf_render_url' => $invoiceUrl . '&print=1',
            'receipt_url' => $receiptUrl,
            'receipt_pdf_render_url' => $receiptUrl . '&print=1',
            'status_url' => $statusUrl,
        ];
    }
}

if (!function_exists('rpa_sync_invoices_to_remote_student_dashboard')) {
    function rpa_sync_invoices_to_remote_student_dashboard(int $rawId, string $invoiceId, float $total, array $installments, string $invoiceUrl): void {
        if ($rawId <= 0) return;

        $isMultiple = count($installments) > 1;
        $tipePembayaran = $isMultiple ? 'cicilan' : 'fullpayment';
        $metodePembayaran = $isMultiple ? 'Cicilan' : 'Full Payment';

        // 1. Update participant di creativabridging.com
        $ch = curl_init("https://creativabridging.com/api/index.php?table=participants&id={$rawId}");
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => 'PUT',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 6,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode([
                'total_biaya' => $total,
                'tipe_pembayaran' => $tipePembayaran,
                'metode_pembayaran' => $metodePembayaran,
                'fee_status' => 'Pending'
            ])
        ]);
        curl_exec($ch);
        curl_close($ch);

        // 2. Cek apakah invoice sudah pernah dimasukkan agar tidak duplikat
        $cCh = curl_init("https://creativabridging.com/api/index.php?table=invoices&participant_id={$rawId}");
        curl_setopt_array($cCh, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6]);
        $cRes = curl_exec($cCh);
        curl_close($cCh);
        $existing = json_decode((string)$cRes, true);
        if (is_array($existing) && count($existing) > 0) {
            return; // Sudah ada, tidak perlu insert ulang
        }

        // 3. Masukkan termin cicilan / full payment ke tabel invoices di creativabridging.com
        if (!$isMultiple) {
            // Full Payment: Masukkan 1 record resmi saja (nominal 12jt)
            $inst = $installments[0] ?? [];
            $payload = [
                'participant_id' => $rawId,
                'nomor_invoice' => $invoiceId,
                'keterangan' => 'Full Payment',
                'nominal' => $total > 0 ? $total : (float)($inst['nominal'] ?? 12000000.00),
                'status' => 'Menunggu',
                'tipe' => 'Full Payment',
                'tanggal_tagihan' => $inst['jatuhTempo'] ?? date('Y-m-d'),
                'invoice_url' => $invoiceUrl,
                'catatan' => 'Tenggat waktu pembayaran 2x24 jam'
            ];

            $iCh = curl_init("https://creativabridging.com/api/index.php?table=invoices");
            curl_setopt_array($iCh, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => json_encode($payload)
            ]);
            curl_exec($iCh);
            curl_close($iCh);
        } else {
            // Cicilan: Masukkan setiap termin (6 termin)
            foreach ($installments as $idx => $inst) {
                $itemNo = $idx + 1;
                $payload = [
                    'participant_id' => $rawId,
                    'nomor_invoice' => "{$invoiceId}-{$itemNo}",
                    'keterangan' => $inst['deskripsi'] ?? "Cicilan {$itemNo}",
                    'nominal' => (float)($inst['nominal'] ?? 0),
                    'status' => 'Menunggu',
                    'tipe' => 'Cicilan',
                    'tanggal_tagihan' => $inst['jatuhTempo'] ?? date('Y-m-d'),
                    'invoice_url' => $invoiceUrl,
                    'catatan' => $idx === 0 ? 'Tenggat waktu pembayaran 2x24 jam' : 'Pembayaran Termin Ke-' . $itemNo
                ];

                $iCh = curl_init("https://creativabridging.com/api/index.php?table=invoices");
                curl_setopt_array($iCh, [
                    CURLOPT_POST => true,
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_TIMEOUT => 6,
                    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                    CURLOPT_POSTFIELDS => json_encode($payload)
                ]);
                curl_exec($iCh);
                curl_close($iCh);
            }
        }
    }
}

if (!function_exists('rpa_sync_payment_to_remote_student_dashboard')) {
    function rpa_sync_payment_to_remote_student_dashboard(int $rawId, string $invoiceId, float $amountPaid): void {
        if ($rawId <= 0) return;

        // 1. Update status di tabel participants (creativabridging.com)
        $pCh = curl_init("https://creativabridging.com/api/index.php?table=participants&id={$rawId}");
        curl_setopt_array($pCh, [
            CURLOPT_CUSTOMREQUEST => 'PUT',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 6,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode([
                'fee_status' => 'Lunas Cicilan',
                'payment_status' => 'partially_paid'
            ])
        ]);
        curl_exec($pCh);
        curl_close($pCh);

        // 2. Update status tiap installment invoice di tabel invoices (creativabridging.com)
        $ch = curl_init("https://creativabridging.com/api/index.php?table=invoices&participant_id={$rawId}");
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6]);
        $res = curl_exec($ch);
        curl_close($ch);
        $invoices = json_decode((string)$res, true);
        if (!is_array($invoices)) return;

        $rem = $amountPaid;
        foreach ($invoices as $inv) {
            if ($inv['status'] !== 'Lunas' && $rem > 0) {
                $invNom = (float)($inv['nominal'] ?? 0);
                if ($rem >= $invNom || abs($rem - $invNom) < 1000) {
                    $uCh = curl_init("https://creativabridging.com/api/index.php?table=invoices&id={$inv['id']}");
                    curl_setopt_array($uCh, [
                        CURLOPT_CUSTOMREQUEST => 'PUT',
                        CURLOPT_RETURNTRANSFER => true,
                        CURLOPT_TIMEOUT => 6,
                        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                        CURLOPT_POSTFIELDS => json_encode([
                            'status' => 'Lunas',
                            'tanggal_bayar' => date('Y-m-d')
                        ])
                    ]);
                    curl_exec($uCh);
                    curl_close($uCh);
                    $rem -= $invNom;
                }
            }
        }
    }
}

if (!function_exists('rpa_record_log')) {
    function rpa_record_log(mysqli $conn, string $invoiceId, string $stage, string $channel, string $status, string $recipient, $detail = [], string $errorMsg = ''): void {
        rpa_ensure_automation_logs_table($conn);
        $detailJson = is_string($detail) ? $detail : (json_encode($detail, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}');
        $stmt = $conn->prepare("INSERT INTO automation_logs (invoice_id, stage, channel, status, recipient, detail_json, error_message) VALUES (?, ?, ?, ?, ?, ?, ?)");
        if ($stmt) {
            $stmt->bind_param('sssssss', $invoiceId, $stage, $channel, $status, $recipient, $detailJson, $errorMsg);
            $stmt->execute();
            $stmt->close();
        }
    }
}

if (!function_exists('rpa_dispatch_webhook')) {
    function rpa_dispatch_webhook(string $url, array $payload, ?string $secret = null, int $timeoutSec = 4): array {
        $url = trim($url);
        if ($url === '') {
            return ['sent' => false, 'reason' => 'Webhook URL belum dikonfigurasi.'];
        }
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            return ['sent' => false, 'reason' => 'Gagal mengenkode payload JSON.'];
        }
        $secretVal = $secret ?? rpa_get_secret();

        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => $timeoutSec,
                CURLOPT_CONNECTTIMEOUT => min(3, $timeoutSec),
                CURLOPT_HTTPHEADER => [
                    'Content-Type: application/json',
                    'Accept: application/json',
                    'X-Webhook-Secret: ' . $secretVal,
                ],
                CURLOPT_POSTFIELDS => $json,
            ]);
            $resp = curl_exec($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $err = curl_error($ch);
            curl_close($ch);
            return [
                'sent' => ($err === '' && $code >= 200 && $code < 300),
                'http_code' => $code,
                'error' => $err,
                'response' => $resp,
            ];
        }

        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/json\r\nAccept: application/json\r\nX-Webhook-Secret: {$secretVal}\r\n",
                'content' => $json,
                'timeout' => $timeoutSec,
                'ignore_errors' => true,
            ],
        ]);
        $resp = @file_get_contents($url, false, $ctx);
        return [
            'sent' => ($resp !== false),
            'response' => $resp,
        ];
    }
}

if (!function_exists('rpa_get_midtrans_config')) {
    function rpa_get_midtrans_config(): array {
        $stored = function_exists('rpa_load_stored_settings') ? rpa_load_stored_settings() : [];

        $serverKey = !empty($stored['midtrans_server_key'])
            ? trim((string)$stored['midtrans_server_key'])
            : (defined('MIDTRANS_SERVER_KEY')
                ? trim((string)MIDTRANS_SERVER_KEY)
                : trim((string)(getenv('MIDTRANS_SERVER_KEY') ?: '')));

        $clientKey = !empty($stored['midtrans_client_key'])
            ? trim((string)$stored['midtrans_client_key'])
            : (defined('MIDTRANS_CLIENT_KEY')
                ? trim((string)MIDTRANS_CLIENT_KEY)
                : trim((string)(getenv('MIDTRANS_CLIENT_KEY') ?: '')));

        $merchantId = !empty($stored['midtrans_merchant_id'])
            ? trim((string)$stored['midtrans_merchant_id'])
            : (defined('MIDTRANS_MERCHANT_ID')
                ? trim((string)MIDTRANS_MERCHANT_ID)
                : trim((string)(getenv('MIDTRANS_MERCHANT_ID') ?: '')));

        $isProduction = false;
        if (isset($stored['midtrans_is_production'])) {
            $isProduction = (bool)$stored['midtrans_is_production'];
        } else {
            $isProdRaw = defined('MIDTRANS_IS_PRODUCTION')
                ? MIDTRANS_IS_PRODUCTION
                : getenv('MIDTRANS_IS_PRODUCTION');
            $isProduction = is_bool($isProdRaw)
                ? $isProdRaw
                : in_array(strtolower(trim((string)$isProdRaw)), ['1', 'true', 'yes', 'on'], true);
        }

        $isConfigured = $serverKey !== ''
            && stripos($serverKey, 'YOUR_SERVER_KEY') === false
            && stripos($serverKey, 'YOUR_KEY') === false
            && strlen($serverKey) >= 12;

        return [
            'server_key' => $serverKey,
            'client_key' => $clientKey,
            'merchant_id' => $merchantId,
            'is_production' => $isProduction,
            'is_configured' => $isConfigured,
            'snap_url' => $isProduction
                ? 'https://app.midtrans.com/snap/v1/transactions'
                : 'https://app.sandbox.midtrans.com/snap/v1/transactions',
            'status_api_base' => $isProduction
                ? 'https://api.midtrans.com/v2'
                : 'https://api.sandbox.midtrans.com/v2',
        ];
    }
}

if (!function_exists('rpa_midtrans_verify_signature')) {
    function rpa_midtrans_verify_signature(array $notif, ?string $serverKey = null): bool {
        $key = $serverKey !== null ? trim($serverKey) : rpa_get_midtrans_config()['server_key'];
        if ($key === '' || stripos($key, 'YOUR_SERVER_KEY') !== false) {
            return false;
        }
        $orderId = (string)($notif['order_id'] ?? '');
        $statusCode = (string)($notif['status_code'] ?? '');
        $grossAmount = (string)($notif['gross_amount'] ?? '');
        $signatureKey = strtolower(trim((string)($notif['signature_key'] ?? '')));
        if ($orderId === '' || $statusCode === '' || $grossAmount === '' || $signatureKey === '') {
            return false;
        }
        $expected = hash('sha512', $orderId . $statusCode . $grossAmount . $key);
        return hash_equals($expected, $signatureKey);
    }
}

if (!function_exists('rpa_compute_installments_due')) {
    function rpa_compute_installments_due(array $meta, float $totalInvoice, float $paidTotal, string $fallbackDueDate): array {
        $rawInst = (!empty($meta['installments']) && is_array($meta['installments']))
            ? $meta['installments']
            : [[
                'id' => 1,
                'keterangan' => 'FULL PAYMENT',
                'jatuhTempo' => $fallbackDueDate,
                'nominal' => $totalInvoice,
            ]];

        $remainingPaidPool = max(0.0, $paidTotal);
        $items = [];
        $nextDue = null;
        foreach ($rawInst as $idx => $inst) {
            $nom = (float)($inst['nominal'] ?? $inst['amount'] ?? 0);
            $label = strtoupper((string)($inst['keterangan'] ?? $inst['deskripsi'] ?? $inst['label'] ?? (count($rawInst) === 1 ? 'FULL PAYMENT' : 'CICILAN KE-' . ($idx + 1))));
            $due = trim((string)($inst['jatuhTempo'] ?? $inst['tanggal'] ?? $fallbackDueDate));
            $applied = min($nom, $remainingPaidPool);
            $remainingPaidPool = max(0.0, $remainingPaidPool - $applied);
            $unpaid = max(0.0, $nom - $applied);
            $entry = [
                'index' => $idx + 1,
                'label' => $label,
                'jatuhTempo' => $due,
                'nominal' => $nom,
                'terbayar' => $applied,
                'sisa' => $unpaid,
                'status' => $unpaid <= 0.01 ? 'Paid' : ($applied > 0.01 ? 'Partially Paid' : 'Unpaid'),
            ];
            if ($nextDue === null && $unpaid > 0.01) {
                $nextDue = $entry;
            }
            $items[] = $entry;
        }

        return [
            'installments' => $items,
            'next_due' => $nextDue,
        ];
    }
}

if (!function_exists('rpa_ensure_payment_external_ref_column')) {
    function rpa_ensure_payment_external_ref_column(mysqli $conn): void {
        try {
            $chk = @mysqli_query($conn, "SHOW COLUMNS FROM `billing_pembayaran` LIKE 'external_ref'");
            if ($chk && mysqli_num_rows($chk) === 0) {
                @mysqli_query($conn, "ALTER TABLE `billing_pembayaran` ADD COLUMN `external_ref` VARCHAR(128) NULL");
                @mysqli_query($conn, "ALTER TABLE `billing_pembayaran` ADD INDEX `idx_billing_pembayaran_extref` (`external_ref`)");
            }
        } catch (Throwable $error) {
            error_log('Billing external_ref schema check: ' . $error->getMessage());
        }
    }
}

if (!function_exists('rpa_get_or_create_invoice_pdf')) {
    function rpa_get_or_create_invoice_pdf(string $invoiceId, string $publicToken = '', string $invoiceUrl = '', bool $forceRegenerate = false): ?array {
        $safeId = preg_replace('/[^a-zA-Z0-9_-]/', '', $invoiceId);
        if ($safeId === '') {
            return null;
        }

        if ($publicToken === '' && $invoiceUrl !== '') {
            $qStr = (string)parse_url($invoiceUrl, PHP_URL_QUERY);
            if ($qStr !== '') {
                parse_str($qStr, $qParams);
                if (!empty($qParams['token'])) {
                    $publicToken = trim((string)$qParams['token']);
                }
            }
        }

        $pdfDir = __DIR__ . '/../uploads/invoice';
        if (!is_dir($pdfDir)) {
            @mkdir($pdfDir, 0775, true);
        }
        $pdfPath = $pdfDir . '/INVOICE-' . $safeId . '.pdf';

        if (!$forceRegenerate && is_file($pdfPath) && filesize($pdfPath) > 1024) {
            $cached = @file_get_contents($pdfPath);
            if (is_string($cached) && str_starts_with($cached, '%PDF')) {
                return ['filename' => "INVOICE-{$safeId}.pdf", 'path' => $pdfPath, 'bytes' => $cached];
            }
        }

        // Bangun URL render lokal agar cepat dan akurat (termasuk saat dijalankan di localhost/CLI)
        $renderUrl = '';
        if ($publicToken !== '') {
            $localApiFile = __DIR__ . '/../api/invoice_document.php';
            if (is_file($localApiFile)) {
                $host = strtolower(trim((string)($_SERVER['HTTP_HOST'] ?? 'localhost')));
                if ($host === '' || str_starts_with($host, 'localhost') || str_starts_with($host, '127.0.0.1') || PHP_SAPI === 'cli') {
                    $renderUrl = 'http://localhost/One-creativa/backend/api/invoice_document.php?id=' . rawurlencode($safeId) . '&token=' . rawurlencode($publicToken);
                }
            }
            if ($renderUrl === '') {
                $renderUrl = rpa_base_api_url() . '/invoice_document.php?id=' . rawurlencode($safeId) . '&token=' . rawurlencode($publicToken);
            }
        } elseif ($invoiceUrl !== '') {
            $renderUrl = preg_replace('/([&?])(print|download)=[^&]*(&|$)/', '$1', $invoiceUrl);
            $renderUrl = rtrim((string)$renderUrl, '?&');
        }

        if ($renderUrl === '') {
            return null;
        }

        $pdfBytes = null;

        // 1. Coba Playwright PDF Worker jika aktif (port 3100 atau env PLAYWRIGHT_WORKER_URL)
        $workerBase = trim((string)(getenv('PLAYWRIGHT_WORKER_URL') ?: (defined('PLAYWRIGHT_WORKER_URL') ? PLAYWRIGHT_WORKER_URL : 'http://127.0.0.1:3100')));
        if ($workerBase !== '' && function_exists('curl_init')) {
            $workerUrl = rtrim($workerBase, '/') . '/render-invoice-pdf?format=binary';
            $wCh = curl_init($workerUrl);
            curl_setopt_array($wCh, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 1,
                CURLOPT_TIMEOUT => 15,
                CURLOPT_HTTPHEADER => [
                    'Content-Type: application/json',
                    'X-Worker-Secret: ' . rpa_get_secret(),
                ],
                CURLOPT_POSTFIELDS => json_encode([
                    'invoice_id' => $safeId,
                    'invoice_url' => $renderUrl,
                ]),
            ]);
            $wResp = curl_exec($wCh);
            $wCode = (int)curl_getinfo($wCh, CURLINFO_HTTP_CODE);
            curl_close($wCh);
            if ($wCode === 200 && is_string($wResp) && strlen($wResp) > 1024 && str_starts_with($wResp, '%PDF')) {
                $pdfBytes = $wResp;
            }
        }

        // 2. Fallback: Headless Chrome / Microsoft Edge CLI (Windows / Linux)
        if ($pdfBytes === null && function_exists('proc_open')) {
            $candidates = [
                'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
                'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
                'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
                'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
                '/usr/bin/google-chrome',
                '/usr/bin/chromium',
                '/usr/bin/chromium-browser',
            ];
            $browserBin = null;
            foreach ($candidates as $cand) {
                if (is_file($cand)) {
                    $browserBin = $cand;
                    break;
                }
            }

            if ($browserBin !== null) {
                $tmpPdf = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'inv_' . $safeId . '_' . bin2hex(random_bytes(4)) . '.pdf';
                $cmd = escapeshellarg($browserBin)
                    . ' --headless=new --disable-gpu --no-sandbox --no-pdf-header-footer'
                    . ' --print-to-pdf=' . escapeshellarg($tmpPdf)
                    . ' ' . escapeshellarg($renderUrl);
                $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
                $proc = @proc_open($cmd, $descriptors, $pipes);
                if (is_resource($proc)) {
                    @fclose($pipes[0]);
                    @stream_get_contents($pipes[1]);
                    @fclose($pipes[1]);
                    @stream_get_contents($pipes[2]);
                    @fclose($pipes[2]);
                    @proc_close($proc);
                }
                if (is_file($tmpPdf) && filesize($tmpPdf) > 1024) {
                    $rawPdf = @file_get_contents($tmpPdf);
                    if (is_string($rawPdf) && str_starts_with($rawPdf, '%PDF')) {
                        $pdfBytes = $rawPdf;
                    }
                }
                if (is_file($tmpPdf)) {
                    @unlink($tmpPdf);
                }
            }
        }

        if ($pdfBytes !== null) {
            @file_put_contents($pdfPath, $pdfBytes);
            return ['filename' => "INVOICE-{$safeId}.pdf", 'path' => $pdfPath, 'bytes' => $pdfBytes];
        }

        return null;
    }
}

if (!function_exists('rpa_send_smtp_email')) {
    function rpa_send_smtp_email(string $toEmail, string $toName, string $subject, string $htmlBody, array $attachments = []): bool {
        if (empty($toEmail) || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
            return false;
        }

        $mailCfgFile = __DIR__ . '/../config/mail.local.php';
        if (!is_file($mailCfgFile)) {
            $mailCfgFile = __DIR__ . '/../config/mail.php';
        }

        $config = [
            'host' => getenv('CREATIVA_SMTP_HOST') ?: 'smtp.hostinger.com',
            'port' => (int)(getenv('CREATIVA_SMTP_PORT') ?: 465),
            'encryption' => getenv('CREATIVA_SMTP_ENCRYPTION') ?: 'ssl',
            'username' => getenv('CREATIVA_SMTP_USERNAME') ?: 'finance@creativabridging.com',
            'password' => getenv('CREATIVA_SMTP_PASSWORD') ?: 'Cr34t!v425',
            'from_email' => getenv('CREATIVA_SMTP_FROM_EMAIL') ?: 'finance@creativabridging.com',
            'from_name' => getenv('CREATIVA_SMTP_FROM_NAME') ?: 'LPK Creativa Bridging International',
        ];

        if (is_file($mailCfgFile)) {
            $loaded = require $mailCfgFile;
            if (is_array($loaded)) {
                $config = array_replace($config, $loaded);
            }
        }

        $phpMailerClass = __DIR__ . '/../vendor/phpmailer/src/PHPMailer.php';
        if (is_file($phpMailerClass) && !empty($config['host']) && !empty($config['username']) && !empty($config['password'])) {
            try {
                require_once __DIR__ . '/../vendor/phpmailer/src/Exception.php';
                require_once __DIR__ . '/../vendor/phpmailer/src/PHPMailer.php';
                require_once __DIR__ . '/../vendor/phpmailer/src/SMTP.php';

                $mail = new PHPMailer\PHPMailer\PHPMailer(true);
                $mail->isSMTP();
                $mail->Host = $config['host'];
                $mail->Port = (int)$config['port'];
                $mail->SMTPAuth = true;
                $mail->Username = $config['username'];
                $mail->Password = $config['password'];
                $mail->SMTPSecure = strtolower((string)$config['encryption']) === 'ssl' ? PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS : PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
                $mail->Timeout = 15;
                $mail->CharSet = 'UTF-8';
                $mail->setFrom($config['from_email'], $config['from_name']);
                $mail->addAddress($toEmail, $toName);
                $mail->Subject = $subject;
                $mail->isHTML(true);
                $mail->Body = $htmlBody;
                $mail->AltBody = strip_tags(str_replace(['<br>', '<p>', '</p>'], ["\n", "\n", "\n\n"], $htmlBody));

                foreach ($attachments as $att) {
                    if (!is_array($att)) continue;
                    $attName = (string)($att['filename'] ?? 'document.pdf');
                    $attMime = (string)($att['mime'] ?? 'application/pdf');
                    if (!empty($att['bytes'])) {
                        $mail->addStringAttachment((string)$att['bytes'], $attName, 'base64', $attMime);
                    } elseif (!empty($att['path']) && is_file((string)$att['path'])) {
                        $mail->addAttachment((string)$att['path'], $attName, 'base64', $attMime);
                    }
                }

                $mail->send();
                return true;
            } catch (Throwable $e) {
                error_log('RPA SMTP Email sending error: ' . $e->getMessage());
            }
        }

        // Fallback ke PHP mail() standar
        $headers = [
            'MIME-Version: 1.0',
            'Content-type: text/html; charset=UTF-8',
            'From: ' . ($config['from_name'] ?: 'LPK Creativa Bridging') . ' <' . ($config['from_email'] ?: 'finance@creativabridging.com') . '>',
            'Reply-To: ' . ($config['from_email'] ?: 'finance@creativabridging.com'),
            'X-Mailer: PHP/' . phpversion()
        ];
        return @mail($toEmail, $subject, $htmlBody, implode("\r\n", $headers));
    }
}

if (!function_exists('rpa_trigger_receipt_automation')) {
    function rpa_trigger_receipt_automation(
        mysqli $conn,
        array $invoice,
        int $paymentId,
        float $amtNumeric,
        float $paidTotalNumeric,
        float $remNumeric,
        string $status,
        string $paymentDate,
        string $method,
        string $customer
    ): array {
        $invoiceId = (string)($invoice['id'] ?? '');
        $publicToken = rpa_ensure_invoice_token($conn, $invoiceId);
        $receiptNumber = rpa_format_receipt_number($paymentId, $paymentDate);
        $urls = rpa_build_public_urls($invoiceId, $publicToken, $paymentId);
        $metaDecoded = !empty($invoice['meta_json']) ? (json_decode((string)$invoice['meta_json'], true) ?: []) : [];
        $programTitle = trim((string)($metaDecoded['program'] ?? $invoice['keterangan'] ?? 'Program Pelatihan Jepang'));
        $waPhone = rpa_format_wa_phone((string)($invoice['phone'] ?? ''));
        $emailAddr = trim((string)($invoice['email'] ?? ''));
        $terbilang = rpa_terbilang($amtNumeric);

        $fmtAmt = 'Rp ' . number_format($amtNumeric, 0, ',', '.');
        $fmtPaid = 'Rp ' . number_format($paidTotalNumeric, 0, ',', '.');
        $fmtRem = 'Rp ' . number_format($remNumeric, 0, ',', '.');
        $rawPhone = trim((string)($invoice['phone'] ?? ''));
        $receiptDownloadUrl = $urls['receipt_url'] . '&print=1';
        $studentPortalUrl = 'https://creativabridging.com/login?role=siswa';
        $waReceiptMsg =
            "Halo *{$customer}*,\n\n" .
            "Pembayaran Anda telah *TERVERIFIKASI* oleh sistem *LPK Creativa Bridging International*.\n\n" .
            "• No. Receipt: *{$receiptNumber}*\n" .
            "• No. Invoice: *{$invoiceId}*\n" .
            "• Program: *{$programTitle}*\n" .
            "• Nominal Dibayar: *{$fmtAmt}* ({$method})\n" .
            "• Total Terbayar: *{$fmtPaid}*\n" .
            "• Sisa Tagihan: *{$fmtRem}*\n" .
            "• Status Invoice: *{$status}*\n\n" .
            "🧾 *Unduh Kwitansi/Receipt Resmi (PDF):*\n{$receiptDownloadUrl}\n\n" .
            "🔑 *Akses Student Dashboard Anda:*\n" .
            "• Link Login: https://creativabridging.com/login\n" .
            "• Email: *{$emailAddr}*\n" .
            "• Password Sementara: Nomor WhatsApp Anda (*{$rawPhone}*) atau *Creativa2026!*\n\n" .
            "🌐 *Pantau Status Cicilan di Student Dashboard:*\n{$studentPortalUrl}\n\n" .
            "Terima kasih atas kepercayaannya! 🙏";

        $emailSubject = "Receipt Pembayaran Resmi #{$receiptNumber} (Invoice {$invoiceId}) - {$customer}";
        $emailHtml = "<div style='font-family:Arial,Helvetica,sans-serif;color:#111827;line-height:1.6;max-width:620px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;padding:24px;'>"
            . "<h2 style='color:#065f46;margin-top:0;'>Receipt Pembayaran Resmi — LPK Creativa Bridging International</h2>"
            . "<p>Halo <strong>" . htmlspecialchars($customer) . "</strong>,</p>"
            . "<p>Terima kasih, pembayaran Anda untuk program <strong>" . htmlspecialchars($programTitle) . "</strong> telah berhasil diverifikasi.</p>"
            . "<table cellpadding='6' cellspacing='0' style='width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;margin:14px 0;'>"
            . "<tr><td><strong>No. Receipt</strong></td><td><strong>" . htmlspecialchars($receiptNumber) . "</strong></td></tr>"
            . "<tr><td><strong>No. Invoice</strong></td><td>" . htmlspecialchars($invoiceId) . "</td></tr>"
            . "<tr><td><strong>Tanggal Bayar</strong></td><td>" . htmlspecialchars($paymentDate) . "</td></tr>"
            . "<tr><td><strong>Metode</strong></td><td>" . htmlspecialchars($method) . "</td></tr>"
            . "<tr><td><strong>Nominal Diterima</strong></td><td><strong>" . htmlspecialchars($fmtAmt) . "</strong></td></tr>"
            . "<tr><td><strong>Terbilang</strong></td><td><em>" . htmlspecialchars($terbilang) . "</em></td></tr>"
            . "<tr><td><strong>Sisa Tagihan</strong></td><td><strong>" . htmlspecialchars($fmtRem) . "</strong> (" . htmlspecialchars($status) . ")</td></tr>"
            . "</table>"
            . "<div style='background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:18px 0;text-align:left;'>"
            . "<p style='margin:0 0 8px;font-size:13px;color:#166534;font-weight:bold;'>🔑 AKSES STUDENT DASHBOARD ANDA</p>"
            . "<p style='margin:4px 0;font-size:13px;color:#14532d;'><strong>Link Login:</strong> <a href='https://creativabridging.com/login' style='color:#15803d;font-weight:bold;'>creativabridging.com/login</a></p>"
            . "<p style='margin:4px 0;font-size:13px;color:#14532d;'><strong>Email Login:</strong> " . htmlspecialchars($emailAddr) . "</p>"
            . "<p style='margin:4px 0;font-size:13px;color:#14532d;'><strong>Password Sementara:</strong> Nomor WhatsApp (" . htmlspecialchars($rawPhone ?: 'No. WA Anda') . ") atau <strong>Creativa2026!</strong></p>"
            . "<p style='margin:6px 0 0;font-size:11px;color:#16a34a;'><em>Gunakan akun ini untuk masuk ke dashboard siswa, mengecek histori termin, dan mengunduh Invoice maupun Kwitansi resmi kapan pun.</em></p>"
            . "</div>"
            . "<p style='margin:20px 0;text-align:center;'>"
            . "<a href='" . htmlspecialchars($receiptDownloadUrl) . "' target='_blank' style='background:#065f46;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin:4px 6px;box-shadow:0 2px 4px rgba(0,0,0,0.1);'>Unduh Receipt Resmi (PDF)</a>"
            . "<a href='https://creativabridging.com/login' target='_blank' style='background:#163660;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin:4px 6px;box-shadow:0 2px 4px rgba(0,0,0,0.1);'>Masuk ke Portal Siswa (Login)</a>"
            . "</p>"
            . "</div>";

        $receiptPayload = [
            'event' => 'payment_verified',
            'payment_id' => $paymentId,
            'receipt_number' => $receiptNumber,
            'invoice_id' => $invoiceId,
            'public_token' => $publicToken,
            'customer' => $customer,
            'email' => $emailAddr,
            'phone' => (string)($invoice['phone'] ?? ''),
            'whatsapp_phone' => $waPhone,
            'program' => $programTitle,
            'payment_date' => $paymentDate,
            'payment_method' => $method,
            'amount' => $amtNumeric,
            'terbilang' => $terbilang,
            'terbayar' => $paidTotalNumeric,
            'sisa' => $remNumeric,
            'status_invoice' => $status,
            'receipt_url' => $urls['receipt_url'],
            'receipt_pdf_render_url' => $urls['receipt_pdf_render_url'],
            'invoice_url' => $urls['invoice_url'],
            'status_url' => $urls['status_url'],
            'whatsapp_message' => $waReceiptMsg,
            'email_subject' => $emailSubject,
            'email_html' => $emailHtml,
        ];

        // Kirim Email Receipt resmi via Hostinger SMTP
        $receiptEmailSent = false;
        if (!empty($emailAddr) && filter_var($emailAddr, FILTER_VALIDATE_EMAIL)) {
            $receiptEmailSent = rpa_send_smtp_email($emailAddr, $customer, $emailSubject, $emailHtml);
        }

        // Kirim WhatsApp Receipt via Gateway (Fonnte / Wablas) atau Local Bot (port 3500)
        $receiptWaSent = false;
        $storedReceiptCfg = function_exists('rpa_load_stored_settings') ? rpa_load_stored_settings() : [];
        $rFonnteToken = trim((string)($storedReceiptCfg['fonnte_token'] ?? (getenv('FONNTE_TOKEN') ?: (defined('FONNTE_TOKEN') ? FONNTE_TOKEN : ''))));
        $rWablasToken = trim((string)($storedReceiptCfg['wablas_token'] ?? (getenv('WABLAS_TOKEN') ?: (defined('WABLAS_TOKEN') ? WABLAS_TOKEN : ''))));
        $rWablasDomain = trim((string)($storedReceiptCfg['wablas_domain'] ?? (getenv('WABLAS_DOMAIN') ?: (defined('WABLAS_DOMAIN') ? WABLAS_DOMAIN : 'kudus.wablas.com'))));

        if (!empty($rFonnteToken) && !empty($waPhone)) {
            $ch = curl_init("https://api.fonnte.com/send");
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_HTTPHEADER => ['Authorization: ' . $rFonnteToken],
                CURLOPT_POSTFIELDS => ['target' => $waPhone, 'message' => $waReceiptMsg],
            ]);
            $wres = curl_exec($ch);
            $wcode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            $receiptWaSent = ($wcode >= 200 && $wcode < 300);
        } elseif (!empty($rWablasToken) && !empty($waPhone)) {
            $ch = curl_init("https://{$rWablasDomain}/api/send-message");
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_HTTPHEADER => [
                    'Authorization: ' . $rWablasToken,
                    'Content-Type: application/json',
                ],
                CURLOPT_POSTFIELDS => json_encode(['phone' => $waPhone, 'message' => $waReceiptMsg]),
            ]);
            $wres = curl_exec($ch);
            $wcode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            $receiptWaSent = ($wcode >= 200 && $wcode < 300);
        } elseif (!empty($waPhone)) {
            $ch = curl_init("http://127.0.0.1:3500/send-message");
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 8,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => json_encode(['number' => $waPhone, 'message' => $waReceiptMsg]),
            ]);
            $wres = curl_exec($ch);
            $wcode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($wcode >= 200 && $wcode < 300) {
                $j = json_decode((string)$wres, true);
                if (!empty($j['success']) && !empty($j['ready'])) {
                    $receiptWaSent = true;
                }
            }
        }

        // Catat pengiriman kwitansi ke automation_logs
        rpa_record_log(
            $conn,
            $invoiceId,
            'phase2_receipt_delivery',
            'WA & Email',
            ($receiptEmailSent && $receiptWaSent) ? 'Success' : (($receiptEmailSent || $receiptWaSent) ? 'Partial' : 'Siap Kirim'),
            $waPhone ?: $emailAddr,
            [
                'receipt_number' => $receiptNumber,
                'email_sent' => $receiptEmailSent,
                'wa_sent' => $receiptWaSent,
                'status_url' => $urls['status_url'],
                'receipt_url' => $urls['receipt_url'],
                'message' => "Receipt #{$receiptNumber} dikirim. Email: " . ($receiptEmailSent ? 'Terkirim' : 'Gagal') . ", WA: " . ($receiptWaSent ? 'Terkirim' : 'Menunggu Bot/Scan')
            ],
            ''
        );

        $n8nReceiptUrl = rpa_get_receipt_webhook_url();
        $rpaDispatched = false;
        if ($n8nReceiptUrl !== '') {
            $dispatch = rpa_dispatch_webhook($n8nReceiptUrl, $receiptPayload, rpa_get_secret(), 4);
            $rpaDispatched = !empty($dispatch['sent']);
            rpa_record_log(
                $conn,
                $invoiceId,
                'phase2_receipt_trigger',
                'n8n',
                $rpaDispatched ? 'Terkirim' : 'Gagal',
                $emailAddr ?: $waPhone,
                ['receipt_number' => $receiptNumber, 'payment_id' => $paymentId, 'http_code' => $dispatch['http_code'] ?? null],
                (string)($dispatch['error'] ?? '')
            );
        }

        return [
            'receipt_number' => $receiptNumber,
            'public_token' => $publicToken,
            'urls' => $urls,
            'email_sent' => $receiptEmailSent,
            'wa_sent' => $receiptWaSent,
            'rpa_dispatched' => $rpaDispatched,
            'payload' => $receiptPayload,
        ];
    }
}

if (!function_exists('rpa_send_invoice_notifications')) {
    function rpa_send_invoice_notifications(
        mysqli $conn,
        string $invoiceId,
        string $name,
        string $email,
        string $phone,
        string $program,
        float $total,
        array $installments,
        string $dueDate,
        string $statusUrl,
        string $invoiceUrl,
        bool $sendWa = true
    ): array {
        $waPhone = rpa_format_wa_phone($phone);
        $dueDateTime = date('d F Y, H:i', strtotime($dueDate)) . ' WIB';

        $isCicilan = count($installments) > 1;

        // 1. Susun Pesan WhatsApp
        $instText = "";
        if ($isCicilan) {
            foreach ($installments as $inst) {
                $instText .= "\n  • " . ($inst['deskripsi'] ?? 'Cicilan') . ": *Rp " . number_format((float)($inst['nominal'] ?? 0), 0, ',', '.') . "*";
                if (!empty($inst['jatuhTempo'])) {
                    $instText .= " (Jatuh tempo: " . date('d/m/Y', strtotime($inst['jatuhTempo'])) . ")";
                }
            }
            $tenggatWa = "⏰ *Tenggat Waktu Pembayaran Cicilan 1:*\n👉 *2x24 Jam* (Maksimal: {$dueDateTime})";
            $rincianLabelWa = "• Rincian Cicilan:{$instText}";
            $instTableHeader = "Rincian Termin Cicilan";
            $instHeaderCol = "Termin";
            $tenggatEmail = "<p style='margin:3px 0;font-size:13px;color:#b91c1c;'><strong>Tenggat Waktu Cicilan 1:</strong> 2x24 Jam (" . htmlspecialchars($dueDateTime) . ")</p>";
        } else {
            $tglJt = !empty($installments[0]['jatuhTempo']) ? date('d/m/Y', strtotime($installments[0]['jatuhTempo'])) : date('d/m/Y', strtotime('+2 days'));
            $tenggatWa = "⏰ *Tenggat Waktu Pembayaran (Full Payment):*\n👉 *2x24 Jam* (Maksimal: {$dueDateTime})";
            $rincianLabelWa = "• Skema Pembayaran: *Full Payment (Rp " . number_format($total, 0, ',', '.') . ")* (Jatuh tempo: {$tglJt})";
            $instTableHeader = "Rincian Pembayaran";
            $instHeaderCol = "Keterangan";
            $tenggatEmail = "<p style='margin:3px 0;font-size:13px;color:#b91c1c;'><strong>Tenggat Waktu Pembayaran (Full Payment):</strong> 2x24 Jam (" . htmlspecialchars($dueDateTime) . ")</p>";
        }

        $waMsg = "Halo Sdr/i *{$name}*,\n\n"
            . "Terima kasih telah mendaftar di *LPK Creativa Bridging International*!\n"
            . "Pendaftaran Anda untuk program *{$program}* telah kami terima.\n\n"
            . "📋 *Rincian Tagihan & Pembayaran:*\n"
            . "• No. Invoice: *{$invoiceId}*\n"
            . "• Total Biaya: *Rp " . number_format($total, 0, ',', '.') . "*\n"
            . "{$rincianLabelWa}\n\n"
            . "{$tenggatWa}\n\n"
            . "💳 *Rekening Pembayaran Resmi LPK:*\n"
            . "• Bank: *BCA*\n"
            . "• No. Rekening: *1832-918-428*\n"
            . "• Atas Nama: *PT CREATIVA BRIDGING INTERN*\n\n"
            . "🔑 *Akses Student Dashboard Anda:*\n"
            . "• Link Login: https://creativabridging.com/login\n"
            . "• Email: *{$email}*\n"
            . "• Password Login: Nomor WhatsApp Anda (*{$phone}*) atau *Creativa2026!*\n\n"
            . "📄 *Unduh Lembar Invoice Resmi (PDF):*\n"
            . "{$invoiceUrl}&download=pdf\n\n"
            . "📌 *Langkah Pembayaran & Konfirmasi:*\n"
            . "1. Lakukan transfer ke rekening BCA resmi di atas.\n"
            . "2. Masuk ke link Student Dashboard di atas lalu buka tab 'Pembayaran'.\n"
            . "3. Klik 'Konfirmasi & Upload Bukti Transfer' lalu masukkan tanggal, jam, nomor transaksi (No Trx) dan upload foto bukti transfer.\n"
            . "4. Sistem RPA kami akan otomatis memverifikasi dan menerbitkan Kwitansi/Receipt Resmi ke Email & WhatsApp Anda.\n\n"
            . "Salam hangat,\n"
            . "_Tim Keuangan & Admisi LPK Creativa Bridging International_";

        // 2. Susun Email HTML
        $instRows = "";
        foreach ($installments as $idx => $inst) {
            $nom = number_format((float)($inst['nominal'] ?? 0), 0, ',', '.');
            $jt = !empty($inst['jatuhTempo']) ? date('d/m/Y', strtotime($inst['jatuhTempo'])) : '-';
            $bg = $idx === 0 ? "#eff6ff" : ($idx % 2 === 0 ? "#ffffff" : "#f8fafc");
            $highlight = $idx === 0 ? " <span style='background:#fee2e2;color:#991b1b;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:bold;'>2x24 Jam</span>" : "";
            $labelInst = $isCicilan ? ($inst['deskripsi'] ?? 'Cicilan') : ($inst['deskripsi'] ?? 'Full Payment');
            $instRows .= "<tr style='background:{$bg};border-bottom:1px solid #e2e8f0;'>"
                . "<td style='padding:10px 14px;font-weight:600;color:#1e293b;'>" . htmlspecialchars($labelInst) . "{$highlight}</td>"
                . "<td style='padding:10px 14px;color:#475569;'>" . htmlspecialchars($jt) . "</td>"
                . "<td style='padding:10px 14px;text-align:right;font-weight:bold;color:#1e293b;'>Rp {$nom}</td>"
                . "</tr>";
        }

        // Generate PDF Invoice resmi (invoice_document.php) untuk dilampirkan langsung ke email
        $invoicePdf = rpa_get_or_create_invoice_pdf($invoiceId, '', $invoiceUrl, true);
        $emailAttachments = $invoicePdf ? [$invoicePdf] : [];
        $pdfAttachmentNotice = $invoicePdf
            ? "<div style='background:#f8fafc;border:1px dashed #94a3b8;border-radius:8px;padding:12px 16px;margin:16px 0;font-size:12px;color:#334155;'>📎 <strong>Lampiran Invoice PDF Resmi:</strong> File <strong>" . htmlspecialchars($invoicePdf['filename']) . "</strong> telah dilampirkan langsung pada email ini.</div>"
            : "";

        $emailSubject = "[LPK Creativa] Invoice Tagihan Pendaftaran {$program} - {$invoiceId}";
        $emailHtml = "<!DOCTYPE html><html><head><meta charset='UTF-8'></head><body style='font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,sans-serif;background:#f1f5f9;margin:0;padding:24px;color:#1e293b;'>"
            . "<div style='max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.06);border:1px solid #e2e8f0;'>"
            . "<div style='background:#1e3a8a;color:#ffffff;padding:24px;text-align:center;'>"
            . "<h1 style='margin:0;font-size:20px;letter-spacing:0.5px;'>LPK CREATIVA BRIDGING INTERNATIONAL</h1>"
            . "<p style='margin:4px 0 0;font-size:13px;opacity:0.9;'>Invoice Tagihan Pendaftaran Siswa Baru</p>"
            . "</div>"
            . "<div style='padding:24px;'>"
            . "<p style='margin-top:0;font-size:15px;line-height:1.5;'>Halo <strong>" . htmlspecialchars($name) . "</strong>,</p>"
            . "<p style='font-size:14px;line-height:1.6;color:#475569;'>Terima kasih telah mendaftar di program <strong>" . htmlspecialchars($program) . "</strong>. Invoice pendaftaran Anda telah berhasil dibuat oleh sistem otomasi kami dengan rincian sebagai berikut:</p>"
            . "<div style='background:#f8fafc;border-left:4px solid #2563eb;padding:12px 16px;margin:16px 0;border-radius:4px;'>"
            . "<p style='margin:3px 0;font-size:13px;'><strong>No. Invoice:</strong> " . htmlspecialchars($invoiceId) . "</p>"
            . "<p style='margin:3px 0;font-size:13px;'><strong>Total Biaya:</strong> Rp " . number_format($total, 0, ',', '.') . "</p>"
            . "{$tenggatEmail}"
            . "</div>"
            . "<h3 style='font-size:14px;color:#0f172a;margin:20px 0 10px;text-transform:uppercase;letter-spacing:0.5px;'>{$instTableHeader}</h3>"
            . "<table style='width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;'>"
            . "<thead><tr style='background:#f1f5f9;color:#475569;text-align:left;border-bottom:2px solid #cbd5e1;'>"
            . "<th style='padding:8px 14px;'>{$instHeaderCol}</th><th style='padding:8px 14px;'>Jatuh Tempo</th><th style='padding:8px 14px;text-align:right;'>Nominal</th></tr></thead>"
            . "<tbody>{$instRows}</tbody></table>"
            . "<div style='background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px;margin:20px 0;text-align:center;'>"
            . "<p style='margin:0 0 6px;font-size:13px;color:#1e40af;font-weight:600;'>REKENING PEMBAYARAN RESMI LPK</p>"
            . "<p style='margin:0;font-size:18px;font-weight:bold;color:#1e3a8a;'>Bank BCA: 1832-918-428</p>"
            . "<p style='margin:4px 0 0;font-size:12px;color:#3b82f6;'>a/n PT CREATIVA BRIDGING INTERN</p>"
            . "</div>"
            . "<div style='background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0;'>"
            . "<p style='margin:0 0 8px;font-size:13px;color:#166534;font-weight:bold;'>🔑 AKSES STUDENT DASHBOARD ANDA</p>"
            . "<p style='margin:4px 0;font-size:13px;color:#14532d;'><strong>Link Login:</strong> <a href='https://creativabridging.com/login' style='color:#15803d;font-weight:bold;'>creativabridging.com/login</a></p>"
            . "<p style='margin:4px 0;font-size:13px;color:#14532d;'><strong>Email Login:</strong> " . htmlspecialchars($email) . "</p>"
            . "<p style='margin:4px 0;font-size:13px;color:#14532d;'><strong>Kata Sandi:</strong> Nomor WhatsApp (" . htmlspecialchars($phone) . ") atau <strong>Creativa2026!</strong></p>"
            . "<p style='margin:6px 0 0;font-size:11px;color:#16a34a;'><em>Gunakan akun ini untuk masuk ke portal siswa, mengecek rincian termin, dan mengunggah bukti transfer Anda.</em></p>"
            . "</div>"
            . "{$pdfAttachmentNotice}"
            . "<div style='text-align:center;margin:24px 0 12px;'>"
            . "<a href='https://creativabridging.com/login' target='_blank' style='background:#0f172a;color:#ffffff;padding:12px 24px;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px;display:inline-block;margin:6px 6px;'>🌐 Masuk ke Portal Siswa (Login)</a>"
            . "</div>"
            . "<p style='font-size:12px;color:#94a3b8;text-align:center;margin-top:20px;'>Email ini dikirim secara otomatis oleh Sistem RPA One-Creativa.</p>"
            . "</div></div></body></html>";

        // Kirim Email via SMTP Hostinger (PHPMailer) beserta lampiran PDF resmi
        $emailSent = rpa_send_smtp_email($email, $name, $emailSubject, $emailHtml, $emailAttachments);

        // Kirim WA via Wablas atau Fonnte jika token tersedia
        $storedPhase1Cfg = function_exists('rpa_load_stored_settings') ? rpa_load_stored_settings() : [];
        $envWablasToken = trim((string)($storedPhase1Cfg['wablas_token'] ?? (getenv('WABLAS_TOKEN') ?: (defined('WABLAS_TOKEN') ? WABLAS_TOKEN : ''))));
        $envWablasDomain = trim((string)($storedPhase1Cfg['wablas_domain'] ?? (getenv('WABLAS_DOMAIN') ?: (defined('WABLAS_DOMAIN') ? WABLAS_DOMAIN : 'kudus.wablas.com'))));
        $envFonnteToken = trim((string)($storedPhase1Cfg['fonnte_token'] ?? (getenv('FONNTE_TOKEN') ?: (defined('FONNTE_TOKEN') ? FONNTE_TOKEN : ''))));

        $waSent = false;
        if ($sendWa && !empty($envWablasToken) && !empty($waPhone)) {
            $ch = curl_init("https://{$envWablasDomain}/api/send-message");
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_HTTPHEADER => [
                    'Authorization: ' . $envWablasToken,
                    'Content-Type: application/json',
                ],
                CURLOPT_POSTFIELDS => json_encode(['phone' => $waPhone, 'message' => $waMsg]),
            ]);
            $wres = curl_exec($ch);
            $wcode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            $waSent = ($wcode >= 200 && $wcode < 300);
        } elseif ($sendWa && !empty($envFonnteToken) && !empty($waPhone)) {
            $ch = curl_init("https://api.fonnte.com/send");
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_HTTPHEADER => [
                    'Authorization: ' . $envFonnteToken,
                ],
                CURLOPT_POSTFIELDS => [
                    'target' => $waPhone,
                    'message' => $waMsg,
                ],
            ]);
            $wres = curl_exec($ch);
            $wcode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            $waSent = ($wcode >= 200 && $wcode < 300);
        }

        // Kirim WA via Creativa Local WhatsApp Bot (port 3500) jika aktif & terhubung
        if ($sendWa && !$waSent && !empty($waPhone)) {
            $ch = curl_init("http://127.0.0.1:3500/send-message");
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 8,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => json_encode(['number' => $waPhone, 'message' => $waMsg]),
            ]);
            $wres = curl_exec($ch);
            $wcode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($wcode >= 200 && $wcode < 300) {
                $j = json_decode((string)$wres, true);
                if (!empty($j['success']) && !empty($j['ready'])) {
                    $waSent = true;
                }
            }
        }

        // Catat Log Pengiriman & Siapkan direct WA Link
        $waLink = "https://api.whatsapp.com/send?phone=" . urlencode($waPhone) . "&text=" . urlencode($waMsg);
        $statusLog = ($emailSent && $waSent) ? 'Success' : (($emailSent || $waSent) ? 'Partial' : 'Siap Kirim');

        rpa_record_log(
            $conn,
            $invoiceId,
            'rpa_phase1_registration',
            'WA & Email',
            $statusLog,
            $waPhone ?: $email,
            [
                'email_sent' => $emailSent,
                'wa_sent' => $waSent,
                'wa_direct_link' => $waLink,
                'status_url' => $statusUrl,
                'due_date' => $dueDateTime,
                'message' => "Tagihan 2x24 jam disiapkan untuk {$name}. Email: " . ($emailSent ? 'Terkirim (SMTP)' : 'Gagal') . ", WA: " . ($waSent ? 'Terkirim (Gateway)' : 'Tautan Siap Kirim')
            ],
            ''
        );

        return [
            'email_sent' => $emailSent,
            'wa_sent' => $waSent,
            'wa_link' => $waLink,
            'wa_message' => $waMsg,
            'email_subject' => $emailSubject,
        ];
    }
}

if (!function_exists('rpa_get_next_invoice_id')) {
    /**
     * Menghasilkan ID Invoice resmi LPK secara aman dan berurutan monoton.
     * Tidak akan pernah reset ke 0001 meskipun invoice lama dihapus, dan tidak akan bentrok dengan riwayat pembayaran.
     */
    function rpa_get_next_invoice_id(mysqli $conn, string $prefix): string {
        @mysqli_query($conn, "CREATE TABLE IF NOT EXISTS `rpa_invoice_sequences` (
            `prefix` VARCHAR(32) NOT NULL PRIMARY KEY,
            `last_seq` INT NOT NULL DEFAULT 0,
            `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        // 1. Ambil sequence yang tersimpan di rpa_invoice_sequences
        $storedSeq = 0;
        $seqRes = @mysqli_query($conn, "SELECT last_seq FROM rpa_invoice_sequences WHERE prefix = '{$prefix}' LIMIT 1");
        if ($seqRes && $row = mysqli_fetch_assoc($seqRes)) {
            $storedSeq = (int)($row['last_seq'] ?? 0);
        }

        // 2. Scan nomor invoice tertinggi di billing_invoices
        $maxInv = 0;
        $q1 = @mysqli_query($conn, "SELECT id FROM billing_invoices WHERE id LIKE '{$prefix}%' ORDER BY id DESC LIMIT 50");
        if ($q1) {
            while ($r = mysqli_fetch_assoc($q1)) {
                $tail = substr((string)$r['id'], strlen($prefix));
                if (ctype_digit($tail)) {
                    $maxInv = max($maxInv, (int)$tail);
                }
            }
        }

        // 3. Scan nomor invoice tertinggi di billing_pembayaran
        $maxPay = 0;
        $q2 = @mysqli_query($conn, "SELECT noInv FROM billing_pembayaran WHERE noInv LIKE '{$prefix}%' ORDER BY id DESC LIMIT 50");
        if ($q2) {
            while ($r = mysqli_fetch_assoc($q2)) {
                $tail = substr((string)$r['noInv'], strlen($prefix));
                if (ctype_digit($tail)) {
                    $maxPay = max($maxPay, (int)$tail);
                }
            }
        }

        // 4. Scan nomor invoice tertinggi di billing_terkirim
        $maxDeliv = 0;
        $q3 = @mysqli_query($conn, "SELECT id FROM billing_terkirim WHERE id LIKE '{$prefix}%' ORDER BY id DESC LIMIT 50");
        if ($q3) {
            while ($r = mysqli_fetch_assoc($q3)) {
                $rawId = preg_replace('/-[A-Z0-9]+$/', '', (string)$r['id']);
                $tail = substr($rawId, strlen($prefix));
                if (ctype_digit($tail)) {
                    $maxDeliv = max($maxDeliv, (int)$tail);
                }
            }
        }

        // 5. Scan nomor invoice tertinggi di rpa_processed_registrations
        $maxProc = 0;
        $q4 = @mysqli_query($conn, "SELECT invoice_id FROM rpa_processed_registrations WHERE invoice_id LIKE '{$prefix}%' ORDER BY web_id DESC LIMIT 50");
        if ($q4) {
            while ($r = mysqli_fetch_assoc($q4)) {
                $tail = substr((string)$r['invoice_id'], strlen($prefix));
                if (ctype_digit($tail)) {
                    $maxProc = max($maxProc, (int)$tail);
                }
            }
        }

        $highest = max($storedSeq, $maxInv, $maxPay, $maxDeliv, $maxProc);
        $nextSeq = $highest + 1;

        // Simpan sequence baru secara atomik
        @mysqli_query($conn, "INSERT INTO rpa_invoice_sequences (prefix, last_seq, updated_at) VALUES ('{$prefix}', {$nextSeq}, NOW()) ON DUPLICATE KEY UPDATE last_seq = GREATEST(last_seq, {$nextSeq}), updated_at = NOW()");

        return $prefix . str_pad((string)$nextSeq, 4, '0', STR_PAD_LEFT);
    }
}



