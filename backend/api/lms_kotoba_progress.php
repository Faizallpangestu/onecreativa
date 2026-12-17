<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/relationships.php';

$actor = rs_start($conn);
$userId = (int)$actor['id'];
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET') {
    $row = ac_one($conn,'SELECT favorites,mastered FROM lms_kotoba_progress WHERE user_id=?',[$userId]);
    ed_respond(200,['status'=>'success','data'=>[
        'favorites'=>json_decode($row['favorites'] ?? '[]',true) ?: [],
        'mastered'=>json_decode($row['mastered'] ?? '[]',true) ?: [],
    ]]);
}
if ($method !== 'POST') ac_fail('Metode tidak diizinkan.',405);
$input = json_decode(file_get_contents('php://input'),true);
if (!is_array($input)) ac_fail('Data kata tidak valid.');
$bucket = $input['bucket'] ?? '';
if (!in_array($bucket,['favorites','mastered'],true)) ac_fail('Jenis daftar tidak valid.');
$key = ac_text((string)($input['key'] ?? ''),'Kata',250);
$value = filter_var($input['value'] ?? false,FILTER_VALIDATE_BOOLEAN);
$result = ac_atomic($conn,function () use ($conn,$userId,$bucket,$key,$value) {
    ac_query($conn,"INSERT IGNORE INTO lms_kotoba_progress(user_id,favorites,mastered) VALUES(?,'[]','[]')",[$userId]);
    $row = ac_one($conn,'SELECT favorites,mastered FROM lms_kotoba_progress WHERE user_id=? FOR UPDATE',[$userId]);
    $lists = [
        'favorites'=>json_decode($row['favorites'],true) ?: [],
        'mastered'=>json_decode($row['mastered'],true) ?: [],
    ];
    $items = array_values(array_filter($lists[$bucket],fn($item)=>$item!==$key));
    if ($value) {
        if (count($items)>=5000) ac_fail('Daftar sudah penuh.');
        $items[] = $key;
    }
    ac_query($conn,"UPDATE lms_kotoba_progress SET {$bucket}=? WHERE user_id=?",[json_encode($items,JSON_THROW_ON_ERROR),$userId]);
    $lists[$bucket]=$items;
    return $lists;
});
ed_respond(200,['status'=>'success','data'=>$result]);
