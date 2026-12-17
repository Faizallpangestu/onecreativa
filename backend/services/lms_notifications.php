<?php
require_once __DIR__.'/relationships.php';

function ln_notify_user(mysqli $db,int $recipient,string $eventKey,string $category,string $title,string $message,string $url,?string $relatedType=null,?int $relatedId=null):void{
 if($recipient<1||!ac_table($db,'lms_notifications'))return;
 ac_query($db,'INSERT IGNORE INTO lms_notifications(recipient_user_id,event_key,category,title,message,target_url,related_type,related_id) VALUES(?,?,?,?,?,?,?,?)',[$recipient,mb_substr($eventKey,0,160,'UTF-8'),mb_substr($category,0,40,'UTF-8'),mb_substr($title,0,255,'UTF-8'),mb_substr($message,0,1000,'UTF-8'),mb_substr($url,0,500,'UTF-8'),$relatedType,$relatedId]);
}

function ln_lms_admin_ids(mysqli $db):array{
 return array_map('intval',array_column(ac_rows($db,"SELECT DISTINCT u.id FROM users u JOIN roles r ON r.id=u.role_id WHERE u.is_active=1 AND r.name IN ('admin','super_admin','admin_lms','lms_admin','lpk','akademik','admin_akademik')"),'id'));
}

function ln_notify_class(mysqli $db,int $classId,string $eventKey,string $category,string $title,string $message,string $url,?int $excludeUserId=null,?string $relatedType=null,?int $relatedId=null):void{
 if(!ac_table($db,'lms_notifications'))return;
 $recipients=ln_lms_admin_ids($db);
 $senseis=ac_rows($db,"SELECT DISTINCT u.id FROM lms_teaching_assignments ta JOIN lms_classes c ON c.id=ta.class_id JOIN users u ON u.id=ta.sensei_user_id JOIN roles r ON r.id=u.role_id WHERE ta.class_id=? AND ta.is_active=1 AND ta.starts_on<=CURDATE() AND (ta.ends_on IS NULL OR ta.ends_on>=CURDATE()) AND c.status='active' AND u.is_active=1 AND r.name IN ('sensei','sensei_intensif')",[$classId]);
 $recipients=array_unique([...$recipients,...array_map('intval',array_column($senseis,'id'))]);
 foreach($recipients as $recipient){if($excludeUserId!==null&&$recipient===$excludeUserId)continue;ln_notify_user($db,$recipient,$eventKey,$category,$title,$message,$url,$relatedType,$relatedId);}
}

function ln_notify_all_lms(mysqli $db,string $eventKey,string $category,string $title,string $message,string $url,?string $relatedType=null,?int $relatedId=null):void{
 if(!ac_table($db,'lms_notifications'))return;
 $recipients=ac_rows($db,"SELECT DISTINCT u.id FROM users u JOIN roles r ON r.id=u.role_id WHERE u.is_active=1 AND r.name IN ('admin','super_admin','admin_lms','lms_admin','lpk','akademik','admin_akademik','sensei','sensei_intensif','peserta_intensif','siswa')");
 foreach($recipients as $row)ln_notify_user($db,(int)$row['id'],$eventKey,$category,$title,$message,$url,$relatedType,$relatedId);
}
