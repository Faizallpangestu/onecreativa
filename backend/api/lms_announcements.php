<?php
header('Content-Type: application/json; charset=utf-8');
if($_SERVER['REQUEST_METHOD']==='OPTIONS'){http_response_code(204);exit;}
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../services/relationships.php';
require_once __DIR__.'/../services/lms_notifications.php';

if($_SERVER['REQUEST_METHOD']==='GET'){
 $actor=ed_start($conn);
 if(!ac_table($conn,'lms_announcements'))ed_respond(200,['status'=>'success','data'=>[]]);
 if(($_GET['view']??'')==='file'){
  $row=ac_one($conn,'SELECT image_path FROM lms_announcements WHERE id=?',[ac_id($_GET['id']??null,'Pengumuman')]);
  if(!$row)ac_fail('Pengumuman tidak ditemukan.',404);
  rs_file('announcements',basename($row['image_path']??''),'announcements');
 }
 $rows=ac_rows($conn,'SELECT id,title,content,type,created_at,updated_at,image_path FROM lms_announcements ORDER BY created_at DESC,id DESC');
 ed_respond(200,['status'=>'success','data'=>$rows,'can_manage'=>rs_admin($actor)]);
}

$actor=rs_start($conn);
if(!ac_table($conn,'lms_announcements'))ac_fail('Pengumuman belum dikonfigurasi.',503);
if(!rs_admin($actor))ac_fail('Pengumuman dikelola administrator.',403);
if($_SERVER['REQUEST_METHOD']!=='POST')ac_fail('Metode tidak diizinkan.',405);
$input=json_decode(file_get_contents('php://input'),true)??$_POST;
if(!is_array($input))ac_fail('Data pengumuman tidak valid.');
if(($input['action']??'')==='delete')ac_fail('Pengumuman dipertahankan untuk histori.',409);
$result=ac_atomic($conn,function()use($conn,$actor,$input){
 $id=empty($input['id'])?null:ac_id($input['id'],'Pengumuman');
 $old=$id?ac_one($conn,'SELECT * FROM lms_announcements WHERE id=? FOR UPDATE',[$id]):null;
 if($id&&!$old)ac_fail('Pengumuman tidak ditemukan.',404);
 $title=ac_text($input['title']??'','Judul',255);
 $content=ac_text($input['content']??'','Isi',10000);
 $type=$input['type']??'info';
 if(!in_array($type,['Penting','Akademik','Kegiatan','Jadwal','Beasiswa','Lainnya'],true))ac_fail('Kategori pengumuman tidak valid.');
 $image=rs_upload('image','announcements',['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'])??($old['image_path']??null);
 if($id){
  ac_query($conn,'UPDATE lms_announcements SET title=?,content=?,type=?,image_path=? WHERE id=?',[$title,$content,$type,$image,$id]);
 }else{
  ac_query($conn,'INSERT INTO lms_announcements(title,content,type,image_path) VALUES(?,?,?,?)',[$title,$content,$type,$image]);
  $id=(int)$conn->insert_id;
  ln_notify_all_lms($conn,'announcement:'.$id,'Pengumuman LMS',$title,$content,'/lms/pengumuman?announcement='.$id,'announcement',$id);
 }
 rs_audit($conn,$actor,'lms_announcement',(string)$id,$old?'updated':'published');
 return ['id'=>$id,'title'=>$title,'type'=>$type];
});
ed_respond(200,['status'=>'success','data'=>$result]);
