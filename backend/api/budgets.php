<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private, max-age=0');
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../services/budget_workflow.php';
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
$requestId=bin2hex(random_bytes(8));header('X-Request-ID: '.$requestId);
try {
    $actor = session_actor($conn);
    if (!$actor) budget_fail('Sesi login perlu diperbarui. Silakan masuk kembali untuk mengakses RAB.', 401);
    budget_require_access($actor, $conn);
    budget_ensure_ready($conn);
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!$csrf || !hash_equals($_SESSION['csrf_token'] ?? '', $csrf)) budget_fail('Sesi tidak valid. Muat ulang halaman.', 403);
        // Release the session lock; database row locks protect concurrent approvals.
        session_write_close();
        $multipart = stripos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data') === 0;
        if ($multipart && !isset($_POST['payload'])) budget_fail('Unggahan terlalu besar atau tidak valid. Maksimal ukuran file terlampaui.', 413);
        $data = json_decode($multipart ? $_POST['payload'] : file_get_contents('php://input'), true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($data)) budget_fail('Data pengajuan tidak valid.');
        if (($data['action'] ?? '') === 'realize_direct') {
            $result = budget_realize_direct($conn, $actor, $data, $_FILES['proof'] ?? $_FILES['attachment'] ?? null);
            echo json_encode(['status' => 'success', 'data' => $result], JSON_UNESCAPED_UNICODE);
        } else {
            $request = budget_mutate($conn, $actor, $data, $_FILES['attachments'] ?? $_FILES['attachment'] ?? null);
            echo json_encode(['status' => 'success', 'data' => $request], JSON_UNESCAPED_UNICODE);
        }
    } elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $permissions = budget_permissions($actor, $conn);
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        $csrf = $_SESSION['csrf_token'];
        session_write_close();
        if (isset($_GET['image'])) {
            budget_serve_attachment($conn, (int)($_GET['id'] ?? 0), (string)$_GET['image']);
            exit;
        }
        $departments = ac_table($conn, 'departments') ? ac_rows($conn, 'SELECT id, name FROM departments ORDER BY name') : [];
        if (isset($_GET['id'])) {
            $data = budget_read($conn, (int)$_GET['id']);
        } else {
            $data = budget_list($conn, $_GET);
        }
        echo json_encode([
            'status' => 'success',
            'data' => $data,
            'departments' => $departments,
            'permissions' => $permissions,
            'csrf_token' => $csrf,
        ], JSON_UNESCAPED_UNICODE);
    } else budget_fail('Method not allowed', 405);
} catch (BudgetWorkflowException|AccountingException $error) {
    http_response_code($error->getCode());
    echo json_encode(['status' => 'error', 'message' => $error->getMessage(), 'request_id'=>$requestId]);
} catch (JsonException $error) {
    http_response_code(400); echo json_encode(['status' => 'error', 'message' => 'Format data pengajuan tidak valid.']);
} catch (Throwable $error) {
    error_log('Budget workflow '.$requestId.': ' . $error->getMessage());
    http_response_code(500); echo json_encode(['status' => 'error', 'message' => 'RAB gagal diproses. Data tidak diubah. Hubungi administrator dengan ID permintaan.', 'request_id'=>$requestId]);
}
