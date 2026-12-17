<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/lms_classroom.php';

$actor = rs_start($conn);
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET') {
    $view = $_GET['view'] ?? '';
    if ($view === 'curriculum') {
        ed_respond(200, ['status'=>'success','data'=>lc_course($conn,$actor,ac_id($_GET['course_id'] ?? null, 'Kurikulum'))]);
    }
    $class = lc_class($conn, $actor, ac_id($_GET['class_id'] ?? null, 'Kelas'));
    if ($view === 'file' || $view === 'preview') {
        $material = lc_material($conn, $actor, (int)$class['id'], ac_id($_GET['material_id'] ?? null, 'Materi'));
        rs_file('class-materials', basename($material['file_path'] ?? ''), 'materials', $view === 'preview');
    }
    ed_respond(200, ['status'=>'success','data'=>lc_read($conn,$actor,$class)]);
}
if ($method === 'POST') {
    $payload = json_decode(file_get_contents('php://input'), true) ?? $_POST;
    if (!is_array($payload)) ac_fail('Data materi tidak valid.');
    if (in_array($payload['action'] ?? '', ['save_module','delete_module'], true)) {
        ed_respond(200, ['status'=>'success','data'=>lc_save_module($conn,$actor,ac_id($payload['course_id'] ?? null, 'Kurikulum'),$payload)]);
    }
    $class = lc_class($conn,$actor,ac_id($payload['class_id'] ?? null, 'Kelas'));
    ed_respond(200,['status'=>'success','data'=>lc_save($conn,$actor,$class,$payload)]);
}
ac_fail('Metode tidak diizinkan.',405);
