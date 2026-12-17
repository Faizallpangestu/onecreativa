<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../services/relationships.php';

$result = rs_sync_completed_batches($conn);
echo json_encode(['status'=>'success','closed'=>$result], JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR).PHP_EOL;
