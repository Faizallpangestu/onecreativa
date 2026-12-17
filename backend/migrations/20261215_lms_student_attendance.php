<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../services/student_attendance.php';

lmsa_ensure_schema($conn);
echo "Tabel barcode kartu dan absensi harian siswa siap.\n";
