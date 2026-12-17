<?php
require_once __DIR__ . '/relationships.php';

function lc_class(mysqli $db, array $actor, int $id): array
{
    $class = ac_one($db, "SELECT c.id,c.name,c.batch,c.level,c.status,c.course_id,co.title AS course_title,
        (SELECT COALESCE(s.name_romaji,e.full_name,u.email) FROM lms_teaching_assignments ta
         JOIN users u ON u.id=ta.sensei_user_id LEFT JOIN lms_sensei s ON s.user_id=u.id LEFT JOIN employees e ON e.user_id=u.id
         WHERE ta.class_id=c.id AND ta.is_active=1 AND ta.starts_on<=CURDATE()
           AND (ta.ends_on IS NULL OR ta.ends_on>=CURDATE()) ORDER BY ta.id DESC,s.id LIMIT 1) AS teacher_name
        FROM lms_classes c LEFT JOIN lms_courses co ON co.id=c.course_id
        WHERE c.id=? AND " . rs_class_filter($actor), [$id]);
    if (!$class) {
        ac_fail('Kelas ini tidak tersedia untuk akun Anda.', 403);
    }
    return $class;
}

function lc_material(mysqli $db, array $actor, int $classId, int $id, bool $forUpdate = false): array
{
    $row = ac_one($db, 'SELECT * FROM lms_materials WHERE id=? AND class_id=? AND deleted_at IS NULL' . ($forUpdate ? ' FOR UPDATE' : ''), [$id, $classId]);
    if (!$row || (rs_learner($actor) && !$row['is_visible'])) {
        ac_fail('Materi belum tersedia.', 404);
    }
    return $row;
}

function lc_curriculum(mysqli $db, int $courseId): array
{
    $modules = $courseId ? ac_rows($db, 'SELECT id,module_code,title,description,sort_order FROM lms_modules WHERE course_id=? ORDER BY sort_order,id', [$courseId]) : [];
    $lessons = $courseId ? ac_rows($db, 'SELECT l.id,l.module_id,l.title FROM lms_lessons l JOIN lms_modules m ON m.id=l.module_id
        WHERE m.course_id=? ORDER BY m.sort_order,l.sort_order,l.id', [$courseId]) : [];
    return ['modules'=>$modules, 'lessons'=>$lessons];
}

function lc_course(mysqli $db, array $actor, int $courseId): array
{
    $course = ac_one($db, 'SELECT id,title FROM lms_courses WHERE id=?', [$courseId]);
    if (!$course) ac_fail('Kurikulum tidak ditemukan.', 404);
    if (!rs_admin($actor) && !ac_one($db, 'SELECT c.id FROM lms_classes c WHERE c.course_id=? AND ' . rs_class_filter($actor), [$courseId])) {
        ac_fail('Kurikulum ini tidak tersedia untuk akun Anda.', 403);
    }
    return ['course'=>$course, ...lc_curriculum($db,$courseId), 'can_manage_curriculum'=>rs_admin($actor)];
}

function lc_save_module(mysqli $db, array $actor, int $courseId, array $payload): array
{
    if (!rs_admin($actor)) ac_fail('Bab kurikulum dikelola oleh Admin LMS.', 403);
    return ac_atomic($db, function () use ($db, $actor, $courseId, $payload) {
        if (!ac_one($db, 'SELECT id FROM lms_courses WHERE id=? FOR UPDATE', [$courseId])) {
            ac_fail('Kurikulum tidak ditemukan.', 404);
        }
        $id = empty($payload['id']) ? null : ac_id($payload['id'], 'Bab');
        $existing = $id ? ac_one($db, 'SELECT id,sort_order FROM lms_modules WHERE id=? AND course_id=? FOR UPDATE', [$id,$courseId]) : null;
        if ($id && !$existing) ac_fail('Bab tidak ditemukan pada kurikulum ini.', 404);
        if (($payload['action'] ?? '') === 'delete_module') {
            if (!$existing) ac_fail('Pilih bab yang akan dihapus.');
            if (ac_one($db, 'SELECT id FROM lms_lessons WHERE module_id=? LIMIT 1', [$id]) ||
                ac_one($db, 'SELECT id FROM lms_materials WHERE module_id=? AND deleted_at IS NULL LIMIT 1', [$id])) {
                ac_fail('Bab masih dipakai oleh materi atau topik. Pindahkan isinya sebelum menghapus bab.', 409);
            }
            ac_query($db, 'DELETE FROM lms_modules WHERE id=?', [$id]);
            rs_audit($db,$actor,'lms_module',$id,'deleted',['course_id'=>$courseId]);
            return ['id'=>$id];
        }

        $title = ac_text($payload['title'] ?? '', 'Judul bab', 200);
        $description = ac_text($payload['description'] ?? '', 'Keterangan bab', 4000, false);
        $sort = isset($payload['sort_order']) ? ac_id($payload['sort_order'], 'Urutan bab') :
            ($existing ? (int)$existing['sort_order'] : (int)ac_one($db, 'SELECT COALESCE(MAX(sort_order),0) AS last_sort FROM lms_modules WHERE course_id=?', [$courseId])['last_sort'] + 1);
        if ($sort > 2147483647) ac_fail('Urutan bab tidak valid.');
        $code = ac_text($payload['module_code'] ?? '', 'Kode bab', 50, false);
        $code = $code ?: 'BAB-' . str_pad((string)$sort, 2, '0', STR_PAD_LEFT);
        $values = [$code,$title,$description,$sort];
        if ($id) {
            ac_query($db, 'UPDATE lms_modules SET module_code=?,title=?,description=?,sort_order=? WHERE id=?', [...$values,$id]);
        } else {
            ac_query($db, 'INSERT INTO lms_modules(module_code,title,description,sort_order,course_id) VALUES(?,?,?,?,?)', [...$values,$courseId]);
            $id = $db->insert_id;
        }
        rs_audit($db,$actor,'lms_module',$id,'saved',['course_id'=>$courseId]);
        return ['id'=>$id];
    });
}

function lc_read(mysqli $db, array $actor, array $class): array
{
    $visible = rs_learner($actor) ? ' AND m.is_visible=1' : '';
    $materials = ac_rows($db, "SELECT m.id,m.title,m.description,m.module_id,m.lesson_id,m.chapter_bab,m.file_name,m.source_url,m.is_visible,
        p.completed_at, (m.file_path IS NOT NULL AND m.file_path<>?) AS has_file,
        CASE WHEN LOWER(m.file_path) REGEXP '[.](pdf|png|jpg|jpeg|webp|doc|docx)$' THEN LOWER(SUBSTRING_INDEX(m.file_path,'.',-1)) END AS file_extension,
        LEFT(SHA2(m.file_path,256),16) AS file_revision FROM lms_materials m
        LEFT JOIN lms_material_progress p ON p.material_id=m.id AND p.user_id=?
        WHERE m.class_id=? AND m.deleted_at IS NULL" . $visible . ' ORDER BY m.id', ['', (int)$actor['id'], (int)$class['id']]);
    return ['class'=>$class, ...lc_curriculum($db,(int)$class['course_id']), 'materials'=>$materials,
        'can_manage'=>rs_teacher($actor) && $class['status'] !== 'closed',
        'can_manage_curriculum'=>rs_admin($actor), 'can_complete'=>rs_learner($actor)];
}

function lc_save(mysqli $db, array $actor, array $class, array $payload): array
{
    $classId = (int)$class['id'];
    if (($payload['action'] ?? '') === 'complete') {
        if (!rs_learner($actor)) {
            ac_fail('Progres materi dicatat pada akun siswa.', 403);
        }
        $id = ac_id($payload['material_id'] ?? null, 'Materi');
        return ac_atomic($db, function () use ($db, $actor, $classId, $id, $payload) {
            lc_material($db, $actor, $classId, $id, true);
            if (filter_var($payload['completed'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                ac_query($db, 'INSERT INTO lms_material_progress (material_id,user_id) VALUES (?,?) ON DUPLICATE KEY UPDATE completed_at=completed_at', [$id,(int)$actor['id']]);
            } else {
                ac_query($db, 'DELETE FROM lms_material_progress WHERE material_id=? AND user_id=?', [$id,(int)$actor['id']]);
            }
            return ['id'=>$id];
        });
    }

    if (!rs_teacher($actor) || $class['status'] === 'closed') {
        ac_fail('Perubahan materi memerlukan kelas yang dikelola pengajar atau admin.', 403);
    }

    return ac_atomic($db, function () use ($db, $actor, $class, $classId, $payload) {
        $currentClass = ac_one($db, 'SELECT course_id,status FROM lms_classes WHERE id=? FOR UPDATE', [$classId]);
        if (!$currentClass || $currentClass['status'] === 'closed') ac_fail('Kelas ini tidak dapat diubah.', 403);
        $action = $payload['action'] ?? '';
        if ($action === 'delete') {
            $id = ac_id($payload['id'] ?? null, 'Materi');
            $material = ac_one($db, 'SELECT deleted_at FROM lms_materials WHERE id=? AND class_id=? FOR UPDATE', [$id, $classId]);
            if (!$material) ac_fail('Materi belum tersedia.', 404);
            if ($material['deleted_at'] === null) {
                ac_query($db, 'UPDATE lms_materials SET deleted_at=NOW(), is_visible=0 WHERE id=? AND class_id=?', [$id, $classId]);
                rs_audit($db, $actor, 'class_material', $id, 'deleted', ['class_id'=>$classId]);
            }
            return ['id'=>$id];
        }
        $id = empty($payload['id']) ? null : ac_id($payload['id'], 'Materi');
        $existing = $id ? lc_material($db, $actor, $classId, $id, true) : null;
        if ($action === 'visibility' && $existing) {
            $visible = (int)filter_var($payload['visible'] ?? false, FILTER_VALIDATE_BOOLEAN);
            ac_query($db, 'UPDATE lms_materials SET is_visible=? WHERE id=?', [$visible, $id]);
            rs_audit($db, $actor, 'class_material', $id, $visible ? 'published' : 'hidden', ['class_id'=>$classId]);
            return ['id'=>$id];
        }
        if ($action !== 'save') {
            ac_fail('Aksi materi tidak dikenali.');
        }
        $title = ac_text($payload['title'] ?? '', 'Judul materi', 255);
        $description = ac_text($payload['description'] ?? '', 'Keterangan', 4000, false);
        $moduleId = ($payload['module_id'] ?? '') === '' ? null : ac_id($payload['module_id'], 'Bab');
        $chapter = ac_text($payload['chapter_bab'] ?? $existing['chapter_bab'] ?? '', 'Nama bab', 100, false);
        if ($moduleId !== null) {
            $module = ac_one($db, 'SELECT module_code,title FROM lms_modules WHERE id=? AND course_id=? FOR UPDATE', [$moduleId, (int)$currentClass['course_id']]);
            if (!$module) ac_fail('Pilih bab dari kurikulum kelas ini.');
            $chapter = $module['module_code'] ?: mb_substr($module['title'], 0, 100);
        }
        $lessonId = empty($payload['lesson_id']) ? null : ac_id($payload['lesson_id'], 'Topik');
        if ($lessonId && !ac_one($db,'SELECT id FROM lms_lessons WHERE id=? AND module_id=?',[$lessonId,$moduleId])) {
            ac_fail('Topik tidak termasuk dalam bab yang dipilih.');
        }
        $url = trim((string)($payload['source_url'] ?? ''));
        if ($url !== '' && (strlen($url)>1000 || !filter_var($url,FILTER_VALIDATE_URL) || !in_array(strtolower((string)parse_url($url,PHP_URL_SCHEME)),['https','http'],true))) {
            ac_fail('Masukkan tautan materi yang valid.');
        }
        $file = rs_upload('attachment', 'class-materials', [
            'application/pdf'=>'pdf','image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp',
            'application/msword'=>'doc','application/vnd.openxmlformats-officedocument.wordprocessingml.document'=>'docx'
        ]);
        $filePath = $file ?: ($existing['file_path'] ?? null);
        $fileName = $file ? mb_substr(basename($_FILES['attachment']['name']),0,255) : ($existing['file_name'] ?? null);
        if ($url === '' && !$filePath && (!$existing || !empty($existing['source_url']))) {
            ac_fail('Tambahkan berkas atau tautan materi.');
        }
        $values = [$title,$description,$moduleId,$lessonId,$chapter ?: null,$url ?: null,$filePath,$fileName];
        if ($id) {
            ac_query($db,'UPDATE lms_materials SET title=?,description=?,module_id=?,lesson_id=?,chapter_bab=?,source_url=?,file_path=?,file_name=? WHERE id=?',[...$values,$id]);
        } else {
            ac_query($db,'INSERT INTO lms_materials(title,description,module_id,lesson_id,chapter_bab,source_url,file_path,file_name,class_id,sensei_id,level,is_visible) VALUES(?,?,?,?,?,?,?,?,?,?,?,0)',[...$values,$classId,(int)$actor['id'],$class['level']]);
            $id = $db->insert_id;
        }
        rs_audit($db,$actor,'class_material',$id,'saved',['class_id'=>$classId]);
        return ['id'=>$id];
    });
}
