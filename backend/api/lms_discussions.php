<?php
header('Content-Type: application/json; charset=utf-8');
if($_SERVER['REQUEST_METHOD']==='OPTIONS'){http_response_code(204);exit;}
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../services/relationships.php';
require_once __DIR__.'/../services/lms_notifications.php';
$actor=rs_start($conn);
if(!rs_teacher($actor)&&!rs_learner($actor))ac_fail('Forum LMS tidak tersedia untuk role ini.',403);
foreach(['lms_discussion_topics','lms_discussion_replies'] as $table)if(!ac_table($conn,$table))ac_fail('Forum belum dikonfigurasi. Jalankan migrasi komunikasi LMS.',503);
$actorId=(int)$actor['id'];
$classScope=rs_class_filter($actor,'c');
$senseiJoin=ac_table($conn,'lms_sensei')?' LEFT JOIN lms_sensei s ON s.user_id=u.id ':'';
$senseiName=ac_table($conn,'lms_sensei')?"NULLIF(s.name_romaji,'')":'NULL';
$authorName="COALESCE(NULLIF(p.nama_lengkap,''),{$senseiName},NULLIF(e.full_name,''),u.email)";
$method=$_SERVER['REQUEST_METHOD'];

if($method==='GET'){
 $classes=ac_rows($conn,"SELECT c.id,c.name,c.level FROM lms_classes c WHERE c.status='active' AND {$classScope} ORDER BY c.name");
 $topicClassStatus=rs_admin($actor)?"c.status IN ('active','closed')":"c.status='active'";
 $scope=$topicClassStatus.' AND '.$classScope;
 $classFilter=empty($_GET['class_id'])?'':' AND c.id='.ac_id($_GET['class_id'],'Kelas');
 $topics=ac_rows($conn,"SELECT t.id,t.class_id,c.name AS class_name,c.level,c.status AS class_status,t.author_user_id,{$authorName} AS author_name,r.name AS author_role,t.title,t.content,t.status,t.created_at,t.updated_at,
    (SELECT COUNT(*) FROM lms_discussion_replies dr WHERE dr.topic_id=t.id) AS reply_count,
    (SELECT MAX(dr.created_at) FROM lms_discussion_replies dr WHERE dr.topic_id=t.id) AS last_reply_at
    FROM lms_discussion_topics t JOIN lms_classes c ON c.id=t.class_id
    JOIN users u ON u.id=t.author_user_id JOIN roles r ON r.id=u.role_id
    LEFT JOIN peserta_intensif p ON p.user_id=u.id LEFT JOIN employees e ON e.user_id=u.id {$senseiJoin}
    WHERE {$scope}{$classFilter} ORDER BY t.updated_at DESC,t.id DESC LIMIT 200");
 $topicId=empty($_GET['topic_id'])?null:ac_id($_GET['topic_id'],'Topik');
 $detail=null;$replies=[];
 if($topicId){
  $detail=ac_one($conn,"SELECT t.id,t.class_id,c.name AS class_name,c.level,c.status AS class_status,t.author_user_id,{$authorName} AS author_name,r.name AS author_role,t.title,t.content,t.status,t.created_at,t.updated_at
    FROM lms_discussion_topics t JOIN lms_classes c ON c.id=t.class_id JOIN users u ON u.id=t.author_user_id JOIN roles r ON r.id=u.role_id
    LEFT JOIN peserta_intensif p ON p.user_id=u.id LEFT JOIN employees e ON e.user_id=u.id {$senseiJoin}
    WHERE t.id=? AND {$topicClassStatus} AND {$classScope}",[$topicId]);
  if(!$detail)ac_fail('Topik tidak ditemukan atau berada di luar kelas yang dapat diakses.',404);
  $replies=ac_rows($conn,"SELECT d.id,d.author_user_id,{$authorName} AS author_name,r.name AS author_role,d.content,d.created_at
    FROM lms_discussion_replies d JOIN users u ON u.id=d.author_user_id JOIN roles r ON r.id=u.role_id
    LEFT JOIN peserta_intensif p ON p.user_id=u.id LEFT JOIN employees e ON e.user_id=u.id {$senseiJoin}
    WHERE d.topic_id=? ORDER BY d.created_at,d.id",[$topicId]);
 }
 ed_respond(200,['status'=>'success','data'=>['classes'=>$classes,'topics'=>$topics,'topic'=>$detail,'replies'=>$replies,'actor'=>['id'=>$actorId,'role'=>$actor['role'],'is_teacher'=>rs_teacher($actor)]]]);
}

if($method!=='POST')ac_fail('Metode tidak diizinkan.',405);
$input=json_decode(file_get_contents('php://input'),true);
if(!is_array($input))ac_fail('Data forum tidak valid.');
$action=$input['action']??'';
if($action==='create_topic'){
 $classId=ac_id($input['class_id']??null,'Kelas');
 $class=ac_one($conn,"SELECT c.id,c.name FROM lms_classes c WHERE c.id=? AND c.status='active' AND {$classScope}",[$classId]);
 if(!$class)ac_fail('Pilih kelas aktif yang dapat Anda akses.',403);
 $title=ac_text($input['title']??'','Judul diskusi',180);
 $content=ac_text($input['content']??'','Isi diskusi',10000);
 $result=ac_atomic($conn,function()use($conn,$actor,$actorId,$classId,$class,$title,$content){
  ac_query($conn,'INSERT INTO lms_discussion_topics(class_id,author_user_id,title,content) VALUES(?,?,?,?)',[$classId,$actorId,$title,$content]);
  $id=(int)$conn->insert_id;
  ln_notify_class($conn,$classId,'forum-topic:'.$id,'Forum Diskusi','Diskusi baru di '.$class['name'],$title,'/lms/diskusi?topic='.$id,$actorId,'discussion_topic',$id);
  return ['id'=>$id];
 });
 ed_respond(201,['status'=>'success','data'=>$result]);
}

if($action==='reply'){
 $topicId=ac_id($input['topic_id']??null,'Topik');
 $content=ac_text($input['content']??'','Tanggapan',10000);
 $result=ac_atomic($conn,function()use($conn,$actor,$actorId,$topicId,$content,$classScope){
  $topic=ac_one($conn,"SELECT t.id,t.class_id,t.author_user_id,t.title,c.name AS class_name FROM lms_discussion_topics t JOIN lms_classes c ON c.id=t.class_id WHERE t.id=? AND t.status='open' AND c.status='active' AND {$classScope} FOR UPDATE",[$topicId]);
  if(!$topic)ac_fail('Diskusi ditutup atau tidak dapat diakses.',409);
  ac_query($conn,'INSERT INTO lms_discussion_replies(topic_id,author_user_id,content) VALUES(?,?,?)',[$topicId,$actorId,$content]);
  $replyId=(int)$conn->insert_id;
  ac_query($conn,'UPDATE lms_discussion_topics SET updated_at=NOW() WHERE id=?',[$topicId]);
  $eventKey='forum-reply:'.$replyId;
  $message=mb_substr($content,0,180);
  $participants=ac_rows($conn,'SELECT author_user_id AS user_id FROM lms_discussion_topics WHERE id=? UNION SELECT author_user_id AS user_id FROM lms_discussion_replies WHERE topic_id=?',[$topicId,$topicId]);
  foreach($participants as $participant){$recipient=(int)$participant['user_id'];if($recipient!==$actorId)ln_notify_user($conn,$recipient,$eventKey,'Forum Diskusi','Tanggapan baru: '.$topic['title'],$message,'/lms/diskusi?topic='.$topicId,'discussion_topic',$topicId);}
  ln_notify_class($conn,(int)$topic['class_id'],$eventKey,'Forum Diskusi','Tanggapan baru: '.$topic['title'],$message,'/lms/diskusi?topic='.$topicId,$actorId,'discussion_topic',$topicId);
  return ['id'=>$replyId];
 });
 ed_respond(201,['status'=>'success','data'=>$result]);
}

if($action==='close_topic'){
 $topicId=ac_id($input['topic_id']??null,'Topik');
 $topic=ac_one($conn,"SELECT t.id,t.author_user_id FROM lms_discussion_topics t JOIN lms_classes c ON c.id=t.class_id WHERE t.id=? AND c.status='active' AND {$classScope}",[$topicId]);
 if(!$topic)ac_fail('Topik tidak ditemukan.',404);
 if(!rs_teacher($actor)&&(int)$topic['author_user_id']!==$actorId)ac_fail('Hanya pembuat diskusi atau pengajar yang dapat menutup topik.',403);
 ac_query($conn,"UPDATE lms_discussion_topics SET status='closed',updated_at=NOW() WHERE id=?",[$topicId]);
 ed_respond(200,['status'=>'success','data'=>['id'=>$topicId,'status'=>'closed']]);
}

ac_fail('Aksi forum tidak dikenal.',400);
