<?php
header('Content-Type: application/json; charset=utf-8');
if($_SERVER['REQUEST_METHOD']==='OPTIONS'){http_response_code(204);exit;}
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../services/relationships.php';
$actor=rs_start($conn);
if(!rs_teacher($actor)&&!rs_learner($actor))ac_fail('Notifikasi LMS tidak tersedia untuk role ini.',403);
if(!ac_table($conn,'lms_notifications'))ac_fail('Notifikasi belum dikonfigurasi. Jalankan migrasi komunikasi LMS.',503);
$userId=(int)$actor['id'];

if($_SERVER['REQUEST_METHOD']==='GET'){
 $limit=max(1,min(50,(int)($_GET['limit']??30)));
 $rows=ac_rows($conn,'SELECT id,category,title,message,target_url,related_type,related_id,created_at,read_at FROM lms_notifications WHERE recipient_user_id=? ORDER BY created_at DESC,id DESC LIMIT '.$limit,[$userId]);
 $unread=(int)(ac_one($conn,'SELECT COUNT(*) AS amount FROM lms_notifications WHERE recipient_user_id=? AND read_at IS NULL',[$userId])['amount']??0);
 ed_respond(200,['status'=>'success','data'=>['notifications'=>$rows,'unread_count'=>$unread]]);
}

if($_SERVER['REQUEST_METHOD']!=='POST')ac_fail('Metode tidak diizinkan.',405);
$input=json_decode(file_get_contents('php://input'),true);
if(!is_array($input))ac_fail('Data notifikasi tidak valid.');
$action=$input['action']??'';
if($action==='mark_all_read'){
 ac_query($conn,'UPDATE lms_notifications SET read_at=NOW() WHERE recipient_user_id=? AND read_at IS NULL',[$userId]);
 ed_respond(200,['status'=>'success','data'=>['unread_count'=>0]]);
}
if($action==='mark_read'){
 $id=ac_id($input['id']??null,'Notifikasi');
 ac_query($conn,'UPDATE lms_notifications SET read_at=COALESCE(read_at,NOW()) WHERE id=? AND recipient_user_id=?',[$id,$userId]);
 ed_respond(200,['status'=>'success','data'=>['id'=>$id]]);
}
ac_fail('Aksi notifikasi tidak dikenal.',400);
