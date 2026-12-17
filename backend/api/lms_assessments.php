<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/lms_classroom.php';
require_once __DIR__ . '/../services/lms_notifications.php';

$actor = rs_start($conn);
$method = $_SERVER['REQUEST_METHOD'];
$learner = rs_learner($actor);
$actorId = (int)$actor['id'];

function la_ensure_media_columns(mysqli $db): void
{
    foreach (['audio_url', 'image_url'] as $col) {
        if (!ac_one($db, "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='lms_quiz_questions' AND COLUMN_NAME=?", [$col])) {
            try {
                $db->query("ALTER TABLE lms_quiz_questions ADD COLUMN `$col` VARCHAR(500) NULL");
            } catch (Throwable $ignored) {}
        }
    }
}

la_ensure_media_columns($conn);

function la_validate_media_url(string $url, string $kind): ?string
{
    $url = trim($url);
    if ($url === '') return null;
    if (strlen($url) > 500) {
        ac_fail(($kind === 'image' ? 'Tautan gambar' : 'Tautan audio') . ' maksimal 500 karakter.');
    }
    if ($kind === 'image') {
        $localImg = preg_match('~^(?:/api/lms_assessments\.php\?view=media&type=image&file=|/(?:backend/)?uploads/quiz_images/)img_[a-f0-9]{32}\.(jpg|jpeg|png|webp|gif)$~i', $url);
        if ($localImg) return $url;
        $parsed = filter_var($url, FILTER_VALIDATE_URL) ? parse_url($url) : false;
        if (!$parsed || ($parsed['scheme'] ?? '') !== 'https' || empty($parsed['host']) || isset($parsed['user']) || isset($parsed['pass'])) {
            ac_fail('Tautan gambar harus berupa file unggahan atau URL HTTPS yang valid.');
        }
        return $url;
    }
    $localAudio = preg_match('~^(?:/api/lms_assessments\.php\?view=media&type=audio&file=|/(?:backend/)?uploads/quiz_audio/)audio_[a-f0-9]{32}\.(mp3|wav|ogg|m4a|aac|webm)$~i', $url);
    if ($localAudio) return $url;
    $parsedAudio = filter_var($url, FILTER_VALIDATE_URL) ? parse_url($url) : false;
    if (!$parsedAudio || ($parsedAudio['scheme'] ?? '') !== 'https' || empty($parsedAudio['host']) || isset($parsedAudio['user']) || isset($parsedAudio['pass'])) {
        ac_fail('Tautan audio harus menggunakan file unggahan atau URL HTTPS yang valid.');
    }
    return $url;
}

if ($method === 'GET' && ($_GET['view'] ?? '') === 'media') {
    $type = strtolower(trim((string)($_GET['type'] ?? '')));
    $file = basename(trim((string)($_GET['file'] ?? '')));
    if (!in_array($type, ['image', 'audio'], true)) ac_fail('Jenis media tidak valid.', 400);
    $pattern = $type === 'image'
        ? '/^img_[a-f0-9]{32}\.(jpg|jpeg|png|webp|gif)$/i'
        : '/^audio_[a-f0-9]{32}\.(mp3|wav|ogg|m4a|aac|webm)$/i';
    if (!preg_match($pattern, $file)) ac_fail('Media tidak ditemukan.', 404);
    $folder = $type === 'image' ? 'quiz_images' : 'quiz_audio';
    $path = __DIR__ . '/../uploads/' . $folder . '/' . $file;
    if (!is_file($path) || is_link($path)) ac_fail('File media tidak ditemukan.', 404);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($path);
    $allowedMimes = $type === 'image'
        ? ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
        : ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/webm'];
    if (!in_array($mime, $allowedMimes, true)) ac_fail('Format media tidak valid.', 409);
    header('Content-Type: ' . $mime);
    header('Content-Disposition: inline; filename="' . $file . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=86400');
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}

if ($method === 'POST' && ($_POST['action'] ?? '') === 'upload_audio') {
    if (!rs_teacher($actor)) ac_fail('Hanya admin atau pengajar yang dapat menambahkan audio.', 403);
    $classId = ac_id($_POST['class_id'] ?? null, 'Kelas');
    lc_class($conn, $actor, $classId);
    $file = $_FILES['audio'] ?? null;
    if (!$file || $file['error'] !== UPLOAD_ERR_OK || $file['size'] > 20 * 1024 * 1024 || !is_uploaded_file($file['tmp_name'])) ac_fail('Pilih file audio berukuran maksimal 20 MB.');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    $extensions = ['audio/mpeg'=>'mp3','audio/mp3'=>'mp3','audio/wav'=>'wav','audio/x-wav'=>'wav','audio/ogg'=>'ogg','audio/mp4'=>'m4a','audio/aac'=>'aac','audio/webm'=>'webm'];
    if (!isset($extensions[$mime])) ac_fail('Format audio tidak didukung. Gunakan MP3, WAV, OGG, M4A, AAC, atau WebM.');
    $directory = __DIR__ . '/../uploads/quiz_audio';
    if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) ac_fail('Folder penyimpanan audio belum tersedia.', 503);
    $filename = 'audio_' . bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
    if (!move_uploaded_file($file['tmp_name'], $directory . '/' . $filename)) ac_fail('Audio gagal disimpan.', 503);
    ed_respond(200, ['status' => 'success', 'data' => ['audio_url' => '/api/lms_assessments.php?view=media&type=audio&file=' . $filename]]);
}

if ($method === 'POST' && ($_POST['action'] ?? '') === 'upload_image') {
    if (!rs_teacher($actor)) ac_fail('Hanya admin atau pengajar yang dapat menambahkan gambar soal.', 403);
    $classId = ac_id($_POST['class_id'] ?? null, 'Kelas');
    lc_class($conn, $actor, $classId);
    $file = $_FILES['image'] ?? null;
    if (!$file || $file['error'] !== UPLOAD_ERR_OK || $file['size'] < 1 || $file['size'] > 5 * 1024 * 1024 || !is_uploaded_file($file['tmp_name'])) {
        ac_fail('Pilih file gambar JPG, PNG, WebP, atau GIF maksimal 5 MB.');
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
    $imgInfo = @getimagesize($file['tmp_name']);
    if (!isset($extensions[$mime]) || !$imgInfo || ($imgInfo['mime'] ?? '') !== $mime) {
        ac_fail('Format gambar tidak didukung. Gunakan file JPG, PNG, WebP, atau GIF yang valid.');
    }
    $directory = __DIR__ . '/../uploads/quiz_images';
    if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) ac_fail('Folder penyimpanan gambar belum tersedia.', 503);
    $filename = 'img_' . bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
    if (!move_uploaded_file($file['tmp_name'], $directory . '/' . $filename)) ac_fail('Gambar soal gagal disimpan.', 503);
    ed_respond(200, ['status' => 'success', 'data' => ['image_url' => '/api/lms_assessments.php?view=media&type=image&file=' . $filename]]);
}

function la_quiz(mysqli $db, array $actor, int $quizId, bool $lock = false): array
{
    $quiz = ac_one($db, 'SELECT * FROM lms_quizzes WHERE id=?' . ($lock ? ' FOR UPDATE' : ''), [$quizId]);
    if (!$quiz || !$quiz['class_id']) ac_fail('Evaluasi tidak ditemukan.', 404);
    $quiz['class'] = lc_class($db, $actor, (int)$quiz['class_id']);
    if (rs_learner($actor) && $quiz['status'] !== 'published') ac_fail('Evaluasi belum tersedia.', 403);
    return $quiz;
}

function la_question_rows(mysqli $db, int $quizId, bool $withAnswers): array
{
    $fields = 'id,question,passage,audio_url,image_url,options,category';
    if ($withAnswers) $fields .= ',correct_key,explanation';
    $rows = ac_rows($db, "SELECT {$fields} FROM lms_quiz_questions WHERE quiz_id=? ORDER BY sort_order,id", [$quizId]);
    foreach ($rows as &$row) {
        $row['options'] = json_decode($row['options'], true) ?: [];
    }
    return $rows;
}

function la_attempt(mysqli $db, int $quizId, int $actorId): ?array
{
    return ac_one($db, 'SELECT id,status,total_score,submitted_at,TIMESTAMPDIFF(SECOND,started_at,NOW()) AS elapsed
        FROM lms_quiz_attempts WHERE quiz_id=? AND student_id=? ORDER BY id DESC LIMIT 1', [$quizId, $actorId]);
}

function la_class_roster(mysqli $db, array $class): array
{
    $classId = (int)$class['id'];
    $batch = trim((string)($class['batch'] ?? ''));
    return ac_rows(
        $db,
        "SELECT DISTINCT p.id, p.user_id, p.nama_lengkap AS student_name
         FROM peserta_intensif p
         JOIN users u ON u.id = p.user_id
         JOIN roles r ON r.id = u.role_id
         WHERE r.name IN ('peserta_intensif', 'siswa') AND u.is_active = 1
           AND (
             EXISTS (SELECT 1 FROM lms_class_enrollments ce WHERE ce.class_id = ? AND ce.student_id = p.id AND ce.status = 'active')
             OR (? <> '' AND LOWER(TRIM(p.batch)) = LOWER(TRIM(?)))
           )
         ORDER BY p.nama_lengkap",
        [$classId, $batch, $batch]
    );
}

if ($method === 'GET') {
    if (($_GET['view'] ?? '') === 'calendar') {
        $rows = ac_rows($conn, "SELECT q.id,q.title,q.class_id,c.name AS class_name,q.assessment_kind,q.scheduled_date
            FROM lms_quizzes q JOIN lms_classes c ON c.id=q.class_id WHERE q.status='published' AND q.scheduled_date IS NOT NULL AND "
            . rs_class_filter($actor) . ' ORDER BY q.scheduled_date,q.id');
        ed_respond(200, ['status' => 'success', 'data' => $rows]);
    }
    if (($_GET['view'] ?? '') === 'results') {
        if (!$learner) ac_fail('Hasil pribadi tersedia untuk akun siswa.', 403);
        $rows = ac_rows($conn, "SELECT a.id,q.title,c.name AS class_name,q.assessment_kind,a.total_score,a.submitted_at,q.passing_score
            FROM lms_quiz_attempts a JOIN lms_quizzes q ON q.id=a.quiz_id LEFT JOIN lms_classes c ON c.id=q.class_id
            WHERE a.student_id=? AND a.status IN ('graded','submitted') ORDER BY a.submitted_at DESC", [$actorId]);
        ed_respond(200, ['status' => 'success', 'data' => $rows]);
    }
    if (isset($_GET['id'])) {
        $quizId = ac_id($_GET['id'], 'Evaluasi');
        $quiz = la_quiz($conn, $actor, $quizId);
        $attempt = $learner ? la_attempt($conn, $quizId, $actorId) : null;
        $isCompletedAttempt = $attempt && in_array($attempt['status'], ['graded', 'submitted'], true);
        $quiz['attempt'] = $attempt;
        $showAnswers = !$learner || $isCompletedAttempt;
        $questions = (!$learner || $attempt) ? la_question_rows($conn, $quizId, $showAnswers) : [];
        if ($isCompletedAttempt && $questions) {
            $answerRows = ac_rows($conn, 'SELECT question_id,selected_key,is_correct FROM lms_quiz_answers WHERE attempt_id=?', [(int)$attempt['id']]);
            $answerMap = [];
            foreach ($answerRows as $ar) {
                $answerMap[(int)$ar['question_id']] = [
                    'selected_key' => $ar['selected_key'],
                    'is_correct' => (bool)$ar['is_correct'],
                ];
            }
            foreach ($questions as &$q) {
                $qid = (int)$q['id'];
                $q['student_selected_key'] = $answerMap[$qid]['selected_key'] ?? null;
                $q['is_correct'] = $answerMap[$qid]['is_correct'] ?? false;
            }
            unset($q);
        }
        $quiz['questions'] = $questions;
        $quiz['results'] = $learner ? [] : ac_rows($conn, "SELECT id,student_id,student_name,total_score,status,submitted_at FROM lms_quiz_attempts
            WHERE quiz_id=? AND status IN ('graded','submitted') ORDER BY submitted_at DESC,id DESC", [$quizId]);
        if (!$learner) {
            $roster = la_class_roster($conn, $quiz['class']);
            $completedIds = array_flip(array_map(static fn($r) => (int)$r['student_id'], $quiz['results']));
            $quiz['pending_students'] = array_values(array_filter($roster, static fn($s) => !isset($completedIds[(int)$s['user_id']])));
            $quiz['total_students'] = count($roster);
            $quiz['completed_count'] = count($quiz['results']);
        }
        ed_respond(200, ['status' => 'success', 'data' => $quiz]);
    }
    $kind = $_GET['kind'] ?? 'quiz';
    if (!in_array($kind, ['quiz', 'ukom'], true)) ac_fail('Jenis evaluasi tidak valid.');
    $classId = ac_id($_GET['class_id'] ?? null, 'Kelas');
    $class = lc_class($conn, $actor, $classId);
    $rosterCount = $learner ? null : count(la_class_roster($conn, $class));
    $visible = $learner ? " AND q.status='published'" : '';
    $rows = ac_rows($conn, "SELECT q.id,q.title,q.status,q.total_questions,q.duration_minutes,q.scheduled_date,q.passing_score,
        (SELECT a.status FROM lms_quiz_attempts a WHERE a.quiz_id=q.id AND a.student_id=? ORDER BY a.id DESC LIMIT 1) AS attempt_status,
        (SELECT a.total_score FROM lms_quiz_attempts a WHERE a.quiz_id=q.id AND a.student_id=? AND a.status IN ('graded','submitted') ORDER BY a.id DESC LIMIT 1) AS score,
        (SELECT a.submitted_at FROM lms_quiz_attempts a WHERE a.quiz_id=q.id AND a.student_id=? AND a.status IN ('graded','submitted') ORDER BY a.id DESC LIMIT 1) AS submitted_at,
        (SELECT COUNT(DISTINCT a.student_id) FROM lms_quiz_attempts a WHERE a.quiz_id=q.id AND a.status IN ('graded','submitted')) AS completed_count
        FROM lms_quizzes q WHERE q.class_id=? AND q.assessment_kind=? {$visible} ORDER BY q.id DESC", [$actorId, $actorId, $actorId, $classId, $kind]);
    foreach ($rows as &$row) {
        $row['is_completed'] = in_array($row['attempt_status'] ?? '', ['graded', 'submitted'], true);
        if (!$learner) {
            $row['total_students'] = $rosterCount;
        }
    }
    unset($row);
    ed_respond(200, ['status' => 'success', 'data' => $rows]);
}

if ($method !== 'POST') ac_fail('Metode tidak diizinkan.', 405);
$payload = json_decode(file_get_contents('php://input'), true);
if (!is_array($payload)) ac_fail('Data evaluasi tidak valid.');
$action = $payload['action'] ?? '';
$data = ac_atomic($conn, function () use ($conn, $actor, $actorId, $learner, $payload, $action) {
    if ($action === 'create') {
        if (!rs_teacher($actor)) ac_fail('Hanya admin atau pengajar yang dapat membuat evaluasi.', 403);
        $classId = ac_id($payload['class_id'] ?? null, 'Kelas');
        $class = lc_class($conn, $actor, $classId);
        if ($class['status'] === 'closed') ac_fail('Kelas sudah ditutup.', 409);
        $title = ac_text($payload['title'] ?? '', 'Judul', 255);
        $kind = $payload['kind'] ?? '';
        $duration = filter_var($payload['duration'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 240]]);
        $passing = filter_var($payload['passing_score'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 100]]);
        $questions = $payload['questions'] ?? null;
        if (!in_array($kind, ['quiz', 'ukom'], true) || $duration === false || $passing === false || !is_array($questions) || count($questions) < 1 || count($questions) > 100) {
            ac_fail('Periksa jenis, durasi, nilai kelulusan, dan jumlah soal.');
        }
        $date = empty($payload['date']) ? null : ac_date($payload['date']);
        $cleanQuestions = [];
        foreach ($questions as $item) {
            if (!is_array($item) || !is_array($item['options'] ?? null) || count($item['options']) !== 4) ac_fail('Setiap soal memerlukan empat pilihan jawaban.');
            $question = ac_text($item['question'] ?? '', 'Soal', 4000);
            $correct = $item['correct'] ?? '';
            if (!in_array($correct, ['A', 'B', 'C', 'D'], true)) ac_fail('Pilih jawaban benar untuk setiap soal.');
            $audioUrl = la_validate_media_url((string)($item['audio_url'] ?? ''), 'audio');
            $imageUrl = la_validate_media_url((string)($item['image_url'] ?? ''), 'image');
            $options = [];
            foreach (array_values($item['options']) as $index => $option) $options[] = ['key' => chr(65 + $index), 'text' => ac_text($option, 'Pilihan jawaban', 1000)];
            $passage = ac_text($item['passage'] ?? '', 'Bacaan', 8000, false);
            $cleanQuestions[] = [$question, json_encode($options, JSON_THROW_ON_ERROR), $correct, $passage ?: null, $audioUrl, $imageUrl];
        }
        ac_query($conn, "INSERT INTO lms_quizzes(class_id,class_name,title,level,total_questions,duration_minutes,scheduled_date,created_by,assessment_kind,passing_score,status)
            VALUES (?,?,?,?,?,?,?,?,?,?,'draft')", [$classId, $class['name'], $title, $class['level'], count($cleanQuestions), $duration, $date, $actorId, $kind, $passing]);
        $quizId = $conn->insert_id;
        foreach ($cleanQuestions as $index => $question) {
            ac_query($conn, 'INSERT INTO lms_quiz_questions(quiz_id,question,options,correct_key,passage,audio_url,image_url,sort_order) VALUES(?,?,?,?,?,?,?,?)', [$quizId, ...$question, $index + 1]);
        }
        rs_audit($conn, $actor, 'assessment', $quizId, 'draft_created', ['class_id' => $classId, 'kind' => $kind]);
        return ['id' => $quizId];
    }

    if ($action === 'update') {
        if (!rs_teacher($actor)) ac_fail('Hanya admin atau pengajar yang dapat mengedit evaluasi.', 403);
        $quizId = ac_id($payload['id'] ?? null, 'Evaluasi');
        $quiz = la_quiz($conn, $actor, $quizId, true);
        if ($quiz['class']['status'] === 'closed') ac_fail('Kelas sudah ditutup.', 409);
        $hasAttempts = ac_one($conn, 'SELECT id FROM lms_quiz_attempts WHERE quiz_id=? LIMIT 1', [$quizId]);
        if ($hasAttempts) {
            ac_fail('Evaluasi yang sudah dikerjakan siswa tidak dapat diubah soalnya agar nilai tetap konsisten.', 409);
        }
        $title = ac_text($payload['title'] ?? '', 'Judul', 255);
        $duration = filter_var($payload['duration'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 240]]);
        $passing = filter_var($payload['passing_score'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 100]]);
        $questions = $payload['questions'] ?? null;
        if ($duration === false || $passing === false || !is_array($questions) || count($questions) < 1 || count($questions) > 100) {
            ac_fail('Periksa durasi, nilai kelulusan, dan jumlah soal.');
        }
        $date = empty($payload['date']) ? null : ac_date($payload['date']);
        $cleanQuestions = [];
        foreach ($questions as $item) {
            if (!is_array($item) || !is_array($item['options'] ?? null) || count($item['options']) !== 4) ac_fail('Setiap soal memerlukan empat pilihan jawaban.');
            $question = ac_text($item['question'] ?? '', 'Soal', 4000);
            $correct = $item['correct'] ?? '';
            if (!in_array($correct, ['A', 'B', 'C', 'D'], true)) ac_fail('Pilih jawaban benar untuk setiap soal.');
            $audioUrl = la_validate_media_url((string)($item['audio_url'] ?? ''), 'audio');
            $imageUrl = la_validate_media_url((string)($item['image_url'] ?? ''), 'image');
            $options = [];
            foreach (array_values($item['options']) as $index => $option) {
                $text = is_array($option) ? ($option['text'] ?? '') : $option;
                $options[] = ['key' => chr(65 + $index), 'text' => ac_text($text, 'Pilihan jawaban', 1000)];
            }
            $passage = ac_text($item['passage'] ?? '', 'Bacaan', 8000, false);
            $cleanQuestions[] = [$question, json_encode($options, JSON_THROW_ON_ERROR), $correct, $passage ?: null, $audioUrl, $imageUrl];
        }
        ac_query($conn, 'UPDATE lms_quizzes SET title=?, total_questions=?, duration_minutes=?, scheduled_date=?, passing_score=? WHERE id=?',
            [$title, count($cleanQuestions), $duration, $date, $passing, $quizId]);
        ac_query($conn, 'DELETE FROM lms_quiz_questions WHERE quiz_id=?', [$quizId]);
        foreach ($cleanQuestions as $index => $question) {
            ac_query($conn, 'INSERT INTO lms_quiz_questions(quiz_id,question,options,correct_key,passage,audio_url,image_url,sort_order) VALUES(?,?,?,?,?,?,?,?)', [$quizId, ...$question, $index + 1]);
        }
        rs_audit($conn, $actor, 'assessment', $quizId, 'updated', ['class_id' => (int)$quiz['class_id']]);
        return ['id' => $quizId];
    }

    if ($action === 'update_question') {
        if (!rs_teacher($actor)) ac_fail('Hanya admin atau pengajar yang dapat memperbarui soal.', 403);
        $questionId = ac_id($payload['question_id'] ?? null, 'Soal');
        $ownerQuiz = ac_one($conn, 'SELECT i.quiz_id,q.status,q.class_id FROM lms_quiz_questions i JOIN lms_quizzes q ON q.id=i.quiz_id WHERE i.id=? FOR UPDATE', [$questionId]);
        if (!$ownerQuiz) ac_fail('Soal tidak ditemukan.', 404);
        la_quiz($conn, $actor, (int)$ownerQuiz['quiz_id'], true);
        if ($ownerQuiz['status'] === 'published') ac_fail('Soal yang sudah terbit dikunci agar hasil siswa tetap konsisten.', 409);
        $questionText = ac_text($payload['question'] ?? '', 'Pertanyaan', 4000);
        $passage = ac_text($payload['passage'] ?? '', 'Bacaan', 8000, false);
        $correct = $payload['correct_key'] ?? '';
        if (!in_array($correct, ['A', 'B', 'C', 'D'], true)) ac_fail('Pilih jawaban benar.');
        $audioUrl = la_validate_media_url((string)($payload['audio_url'] ?? ''), 'audio');
        $imageUrl = la_validate_media_url((string)($payload['image_url'] ?? ''), 'image');
        $rawOptions = $payload['options'] ?? null;
        if (!is_array($rawOptions) || count($rawOptions) !== 4) ac_fail('Setiap soal memerlukan empat pilihan jawaban.');
        $cleanOptions = [];
        foreach (array_values($rawOptions) as $idx => $opt) {
            $k = is_array($opt) ? ($opt['key'] ?? chr(65 + $idx)) : chr(65 + $idx);
            $t = is_array($opt) ? ($opt['text'] ?? '') : $opt;
            $cleanOptions[] = ['key' => $k, 'text' => ac_text($t, 'Pilihan jawaban', 1000)];
        }
        ac_query(
            $conn,
            'UPDATE lms_quiz_questions SET question=?, passage=?, audio_url=?, image_url=?, options=?, correct_key=? WHERE id=?',
            [$questionText, $passage ?: null, $audioUrl, $imageUrl, json_encode($cleanOptions, JSON_THROW_ON_ERROR), $correct, $questionId]
        );
        rs_audit($conn, $actor, 'assessment_question', $questionId, 'updated', ['quiz_id' => (int)$ownerQuiz['quiz_id']]);
        return ['id' => $questionId];
    }

    $quizId = ac_id($payload['id'] ?? null, 'Evaluasi');
    $quiz = la_quiz($conn, $actor, $quizId, true);
    if ($action === 'publish') {
        if (!rs_teacher($actor) || $quiz['class']['status'] === 'closed') ac_fail('Evaluasi hanya dapat diterbitkan oleh pengajar atau admin kelas.', 403);
        if (!la_question_rows($conn, $quizId, false)) ac_fail('Evaluasi belum memiliki soal.');
        ac_query($conn, "UPDATE lms_quizzes SET status='published',published_at=COALESCE(published_at,NOW()) WHERE id=?", [$quizId]);
        rs_audit($conn, $actor, 'assessment', $quizId, 'published', ['class_id' => (int)$quiz['class_id']]);
        return ['id' => $quizId];
    }

    if ($action === 'unpublish') {
        if (!rs_teacher($actor) || $quiz['class']['status'] === 'closed') ac_fail('Evaluasi hanya dapat diubah ke draf oleh pengajar atau admin kelas.', 403);
        ac_query($conn, "UPDATE lms_quizzes SET status='draft' WHERE id=?", [$quizId]);
        rs_audit($conn, $actor, 'assessment', $quizId, 'unpublished', ['class_id' => (int)$quiz['class_id']]);
        return ['id' => $quizId];
    }

    if ($action === 'delete') {
        if (!rs_teacher($actor)) ac_fail('Hanya admin atau pengajar yang dapat menghapus evaluasi.', 403);
        $hasAttempts = ac_one($conn, "SELECT id FROM lms_quiz_attempts WHERE quiz_id=? LIMIT 1", [$quizId]);
        if ($hasAttempts) {
            ac_fail('Evaluasi yang sudah pernah dikerjakan siswa tidak dapat dihapus untuk menjaga histori nilai.', 409);
        }
        ac_query($conn, 'DELETE FROM lms_quiz_questions WHERE quiz_id=?', [$quizId]);
        ac_query($conn, 'DELETE FROM lms_quizzes WHERE id=?', [$quizId]);
        rs_audit($conn, $actor, 'assessment', $quizId, 'deleted', ['class_id' => (int)$quiz['class_id']]);
        return ['id' => $quizId, 'deleted' => true];
    }

    if (!$learner || !in_array($action, ['start', 'submit'], true)) ac_fail('Aksi ini tersedia untuk akun siswa.', 403);
    $student = rs_student($conn, $actor);
    $today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->format('Y-m-d');
    if ($quiz['scheduled_date'] && $quiz['scheduled_date'] > $today) ac_fail('Evaluasi belum dibuka.', 409);
    $attempt = la_attempt($conn, $quizId, $actorId);
    if ($action === 'start') {
        if ($attempt) return ['id' => (int)$attempt['id'], 'status' => $attempt['status']];
        ac_query($conn, "INSERT INTO lms_quiz_attempts(quiz_id,student_id,student_name,status) VALUES(?,?,?,'in_progress')", [$quizId, $actorId, $student['nama_lengkap']]);
        return ['id' => $conn->insert_id, 'status' => 'in_progress'];
    }
    if (!$attempt) ac_fail('Mulai evaluasi sebelum mengirim jawaban.', 409);
    if ($attempt['status'] !== 'in_progress') return ['id' => (int)$attempt['id'], 'score' => (float)$attempt['total_score']];
    $answers = $payload['answers'] ?? [];
    if (!is_array($answers)) ac_fail('Jawaban tidak valid.');
    if ((int)$attempt['elapsed'] > (int)$quiz['duration_minutes'] * 60 + 20) $answers = [];
    $questions = la_question_rows($conn, $quizId, true);
    if (!$questions) ac_fail('Evaluasi belum memiliki soal.', 409);
    $correctCount = 0;
    $attemptId = (int)$attempt['id'];
    foreach ($questions as $question) {
        $selected = $answers[$question['id']] ?? null;
        $key = in_array($selected, array_column($question['options'], 'key'), true) ? $selected : null;
        $correct = (int)($key !== null && $key === $question['correct_key']);
        $correctCount += $correct;
        ac_query($conn, 'INSERT INTO lms_quiz_answers(attempt_id,question_id,selected_key,correct_key,is_correct) VALUES(?,?,?,?,?)',
            [$attemptId, (int)$question['id'], $key, $question['correct_key'], $correct]);
    }
    $score = round(100 * $correctCount / count($questions), 2);
    ac_query($conn, "UPDATE lms_quiz_attempts SET total_score=?,time_spent_seconds=?,status='graded',submitted_at=NOW() WHERE id=?",
        [$score, max(0, (int)$attempt['elapsed']), $attemptId]);
    $label = $quiz['assessment_kind'] === 'ukom' ? 'UKOM' : 'Kuis';
    ln_notify_class($conn, (int)$quiz['class_id'], 'assessment-attempt:' . $attemptId, 'Hasil ' . $label, $student['nama_lengkap'] . ' menyelesaikan ' . $label, $quiz['title'] . ' · Nilai ' . $score, ($quiz['assessment_kind'] === 'ukom' ? '/lms/ukom' : '/lms/quiz') . '?class_id=' . (int)$quiz['class_id'], $actorId, 'quiz_attempt', $attemptId);
    ln_notify_user($conn, $actorId, 'assessment-result:' . $attemptId, 'Hasil ' . $label, $label . ' selesai', 'Nilai Anda untuk ' . $quiz['title'] . ' adalah ' . $score . '.', '/lms/nilai-siswa', 'quiz_attempt', $attemptId);
    return ['id' => $attemptId, 'score' => $score];
});
ed_respond(200, ['status' => 'success', 'data' => $data]);
