<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/relationships.php';

header('Content-Type: application/json; charset=utf-8');

$a = rs_start($conn);
$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (!$input || !isset($input['message']) || trim((string)$input['message']) === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Message is required.']);
    exit;
}

$userMessage = trim((string)$input['message']);
$chatHistory = is_array($input['history'] ?? null) ? array_slice($input['history'], -10) : [];
$level = strtoupper(trim((string)($input['level'] ?? 'N5')));
if (!in_array($level, ['N5', 'N4', 'N3', 'N2', 'N1'], true)) {
    $level = 'N5';
}
$topic = strtolower(trim((string)($input['topic'] ?? 'perkenalan')));

/**
 * Ambil konfigurasi model_engine & API key dari lms_settings atau environment.
 */
function kaiwa_load_ai_config(mysqli $conn): array {
    $geminiKey = trim((string)(getenv('CREATIVA_AI_API_KEY') ?: getenv('GEMINI_API_KEY') ?: ''));
    $openAiKey = trim((string)(getenv('OPENAI_API_KEY') ?: ''));
    $modelEngine = 'gemini-3.5-flash-lite';

    $chk = @$conn->query("SHOW TABLES LIKE 'lms_settings'");
    if ($chk && $chk->num_rows > 0) {
        $res = @$conn->query("SELECT setting_key, setting_value FROM lms_settings WHERE setting_key IN ('gemini_api_key', 'openai_api_key', 'model_engine')");
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $val = trim((string)$row['setting_value']);
                if ($row['setting_key'] === 'gemini_api_key' && $val !== '') {
                    if (str_starts_with($val, 'sk-') && $openAiKey === '') {
                        $openAiKey = $val;
                    } else {
                        $geminiKey = $val;
                    }
                }
                if ($row['setting_key'] === 'openai_api_key' && $val !== '') {
                    $openAiKey = $val;
                }
                if ($row['setting_key'] === 'model_engine' && $val !== '') {
                    $modelEngine = $val;
                }
            }
        }
    }

    $isOpenAi = str_starts_with(strtolower($modelEngine), 'gpt-');
    $activeKey = $isOpenAi ? $openAiKey : $geminiKey;

    return [
        'api_key' => $activeKey,
        'gemini_key' => $geminiKey,
        'openai_key' => $openAiKey,
        'model_engine' => $modelEngine,
    ];
}

/**
 * Deskripsi konteks roleplay & batasan tata bahasa per topik + level JLPT.
 */
function kaiwa_build_system_prompt(string $level, string $topic): string {
    $levelRules = [
        'N5' => 'Gunakan kosakata dasar JLPT N5, partikel dasar (wa, ga, o, ni, de, e, to), bentuk sopan (~desu / ~masu). Gunakan Hiragana/Katakana + Kanji sangat dasar. Panjang balasan maksimal 1-2 kalimat pendek.',
        'N4' => 'Gunakan kosakata JLPT N4 (~te kudasai, ~tai desu, ~ta koto ga arimasu, bentuk lampau/rencana). Panjang balasan 2 kalimat jelas dan natural.',
        'N3' => 'Gunakan tata bahasa menengah JLPT N3 dengan variasi ungkapan situasional sehari-hari maupun kerja.',
        'N2' => 'Gunakan bahasa Jepang tingkat lanjut JLPT N2, termasuk bentuk sopan bisnis/keigo bila topiknya kerja atau formal.',
        'N1' => 'Gunakan bahasa Jepang fasih tingkat N1 sesuai konteks profesional/akademik.'
    ];

    $topicRoles = [
        'perkenalan' => 'Topik: Perkenalan Diri (Jikoshoukai). Kamu adalah Akira-sensei yang berkenalan dengan siswa: tanya nama, asal daerah, pekerjaan/status, atau tujuan ke Jepang.',
        'sehari_hari' => 'Topik: Kehidupan Sehari-hari (Nichijou Seikatsu). Bahas jam bangun, sarapan, kegiatan harian, atau jadwal pulang.',
        'sekolah' => 'Topik: Di Sekolah / LPK. Kamu adalah Sensei di kelas bahasa Jepang yang membahas pelajaran, tugas, kanji, atau jadwal belajar.',
        'hobi' => 'Topik: Hobi & Minat (Shumi). Bahas hobi siswa (musik, olahraga, film, membaca, memasak) dan alasan menyukainya.',
        'restoran' => 'Topik: Di Restoran (Resutoran). Kamu berperan sebagai pelayan/kasir restoran di Jepang yang ramah melayani pesanan makanan/minuman dan pembayaran.',
        'kerja' => 'Topik: Di Tempat Kerja / Pabrik / Kaigo (Shigoto). Kamu adalah rekan kerja senior (senpai) atau pewawancara kerja Jepang yang berlatih percakapan kerja (aisatsu, hou-ren-so, instruksi kerja).',
        'belanja' => 'Topik: Berbelanja di Toko/Konbini (Kaimono). Kamu adalah staf toko yang membantu menanyakan ukuran, warna, harga, dan metode pembayaran.',
        'perjalanan' => 'Topik: Perjalanan & Transportasi (Ryokou). Bahas cara naik kereta/bus, arah jalan, stasiun, atau destinasi wisata di Jepang.'
    ];

    $levelGuide = $levelRules[$level] ?? $levelRules['N5'];
    $topicGuide = $topicRoles[$topic] ?? $topicRoles['perkenalan'];

    return "Kamu adalah Akira-sensei, tutor percakapan bahasa Jepang (Kaiwa) untuk siswa Indonesia di LPK Creativa.\n"
        . "{$topicGuide}\n"
        . "Aturan Level ({$level}): {$levelGuide}\n\n"
        . "Instruksi Penting:\n"
        . "1. Input siswa bisa berasal dari Speech-to-Text (ja-JP), ketikan Hiragana/Kanji, Romaji, atau campuran bahasa Indonesia. Pahami maksud kontekstualnya dengan cerdas dan jangan merespons di luar konteks ucapan siswa.\n"
        . "2. Balas secara alami sesuai peran topik, lalu SELALU tutup balasan dengan 1 pertanyaan lanjutan yang singkat dan relevan agar percakapan berlanjut.\n"
        . "3. Jika ada kesalahan partikel, konjugasi, atau pilihan kata dari siswa, tulis koreksi singkat yang ramah dalam bahasa Indonesia pada field 'correction' (isi string kosong jika sudah tepat).\n"
        . "4. Berikan nilai objektif 4 pilar (skala 1.0 sampai 5.0) untuk ucapan siswa ini.\n"
        . "5. Kembalikan HANYA JSON sesuai skema tanpa markdown.";
}

/**
 * Fallback kontekstual cerdas berbasis topik, riwayat, & niat kalimat
 * (digunakan bila API key belum diatur atau gateway AI eksternal sedang gangguan).
 */
function kaiwa_contextual_fallback(string $userMessage, string $level, string $topic, array $history): array {
    $lower = mb_strtolower($userMessage, 'UTF-8');
    $romajiStudent = preg_match('/^[a-zA-Z0-9\s\.,\?!\'"-]+$/', $userMessage) ? $userMessage : '（Nihongo / Suara siswa）';
    $idStudent = 'Ucapan siswa: "' . $userMessage . '"';
    $correction = '';

    $lastSenseiJp = '';
    for ($i = count($history) - 1; $i >= 0; $i--) {
        if (($history[$i]['sender'] ?? '') === 'sensei' || ($history[$i]['role'] ?? '') === 'model') {
            $lastSenseiJp = (string)($history[$i]['jp'] ?? $history[$i]['text'] ?? '');
            break;
        }
    }

    // 1. Cek jika siswa bertanya balik / minta penjelasan / tidak paham
    if (preg_match('/wakarimasen|wakaranai|わからない|わかりません|apa arti|maksudnya|gimana|tidak mengerti/i', $lower)) {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => 'Maaf, saya belum mengerti.',
            'japanese' => 'だいじょうぶですよ！ゆっくり いいますね。もういちど れんしゅうしましょうか？',
            'romaji' => 'Daijoubu desu yo! Yukkuri iimasu ne. Mou ichido renshuu shimashou ka?',
            'indonesian' => 'Tidak apa-apa! Saya ucapkan pelan-pelan ya. Mau kita latihan sekali lagi?',
            'correction' => 'Kamu bisa memakai ungkapan "Mou ichido onegaishimasu" untuk meminta lawan bicara mengulang.',
            'scores' => ['grammar' => 4.0, 'vocabulary' => 4.0, 'fluency' => 3.8, 'naturalness' => 4.2],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // 2. Cek respons terhadap perkenalan nama / asal
    if (preg_match('/desu|です|namae|watashi|boku|わたし|私|hajimemashite|はじめまして/i', $lower) && ($topic === 'perkenalan' || preg_match('/namae|watashi|hajimemashite|はじめまして/i', $lower))) {
        if (preg_match('/kara kimashita|からきました|shusshin|出身|jakarta|bandung|cianjur|indonesia|インドネシア/i', $lower)) {
            return [
                'student_romaji' => $romajiStudent,
                'student_indonesian' => 'Menyebutkan asal daerah/negara.',
                'japanese' => 'そうですか！いい ところですね。いま、どこに すんでいますか？',
                'romaji' => 'Sou desu ka! Ii tokoro desu ne. Ima, doko ni sunde imasu ka?',
                'indonesian' => 'Oh begitu! Tempat yang bagus ya. Sekarang kamu tinggal di mana?',
                'correction' => '',
                'scores' => ['grammar' => 4.5, 'vocabulary' => 4.4, 'fluency' => 4.3, 'naturalness' => 4.5],
                'engine_mode' => 'contextual_fallback',
            ];
        }
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => 'Memperkenalkan diri.',
            'japanese' => 'はじめまして！おげんきですか。どこから きましたか？',
            'romaji' => 'Hajimemashite! Ogenki desu ka. Doko kara kimashita ka?',
            'indonesian' => 'Salam kenal! Apa kabar? Kamu berasal dari mana?',
            'correction' => '',
            'scores' => ['grammar' => 4.5, 'vocabulary' => 4.3, 'fluency' => 4.4, 'naturalness' => 4.5],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // 3. Cek topik Restoran
    if ($topic === 'restoran' || preg_match('/kudasai|onegaishimasu|tabetai|nomitai|menyuu|menu|ramen|mizu|oishii|ikura|kaikei|ください|おねがい|おいしい|みず|ラーメン/i', $lower)) {
        if (preg_match('/okaikei|kaikei|おかいけい|会計|ikura|いくら/i', $lower)) {
            return [
                'student_romaji' => $romajiStudent,
                'student_indonesian' => 'Menanyakan tagihan atau harga.',
                'japanese' => 'ぜんぶで せんえん です。おしはらいは げんきん ですか、カードですか？',
                'romaji' => 'Zenbu de sen-en desu. Oshiharai wa genkin desu ka, kaado desu ka?',
                'indonesian' => 'Semuanya 1.000 yen. Pembayarannya pakai tunai atau kartu?',
                'correction' => '',
                'scores' => ['grammar' => 4.4, 'vocabulary' => 4.5, 'fluency' => 4.3, 'naturalness' => 4.5],
                'engine_mode' => 'contextual_fallback',
            ];
        }
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => 'Memesan atau bertanya tentang makanan/minuman.',
            'japanese' => 'かしこまりました！おのみものは なにに しますか？',
            'romaji' => 'Kashikomarimashita! Onomimono wa nani ni shimasu ka?',
            'indonesian' => 'Baik, dimengerti! Untuk minumannya mau pesan apa?',
            'correction' => '',
            'scores' => ['grammar' => 4.4, 'vocabulary' => 4.3, 'fluency' => 4.2, 'naturalness' => 4.4],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // 4. Cek topik Kerja / Mensetsu
    if ($topic === 'kerja' || preg_match('/shigoto|kaisha|kaigo|koujou|ganbarimasu|yoroshiku|仕事|会社|工場|介護|がんばり/i', $lower)) {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => 'Berbicara mengenai pekerjaan / wawancara kerja.',
            'japanese' => 'いいですね！しごとの けいけんは ありますか？なにか とくいな ことを おしえてください。',
            'romaji' => 'Ii desu ne! Shigoto no keiken wa arimasu ka? Nanika tokui na koto o oshiete kudasai.',
            'indonesian' => 'Bagus ya! Apakah kamu punya pengalaman kerja? Tolong ceritakan keahlianmu.',
            'correction' => '',
            'scores' => ['grammar' => 4.4, 'vocabulary' => 4.3, 'fluency' => 4.2, 'naturalness' => 4.4],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // 5. Cek topik Belanja
    if ($topic === 'belanja' || preg_match('/ikura|yasui|takai|kaimasu|kore|sore|are|いくら|やすい|たかい|かい/i', $lower)) {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => 'Bertanya harga atau memilih barang belanja.',
            'japanese' => 'こちらは にせんえん です。ほかの いろも みてみますか？',
            'romaji' => 'Kochira wa nisen-en desu. Hoka no iro mo mitemimasu ka?',
            'indonesian' => 'Yang ini harganya 2.000 yen. Mau coba lihat warna yang lain juga?',
            'correction' => '',
            'scores' => ['grammar' => 4.3, 'vocabulary' => 4.4, 'fluency' => 4.2, 'naturalness' => 4.4],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // 6. Cek topik Perjalanan
    if ($topic === 'perjalanan' || preg_match('/eki|densha|basu|doko|ikimasu|eh|tokyo|kyoto|駅|電車|どこ|いき/i', $lower)) {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => 'Menanyakan arah, stasiun, atau perjalanan.',
            'japanese' => 'えきは まっすぐ いって、みぎに ありますよ。なんじの でんしゃに のりますか？',
            'romaji' => 'Eki wa massugu itte, migi ni arimasu yo. Nanji no densha ni norimasu ka?',
            'indonesian' => 'Stasiunnya jalan lurus lalu belok kanan ya. Kamu naik kereta jam berapa?',
            'correction' => '',
            'scores' => ['grammar' => 4.4, 'vocabulary' => 4.3, 'fluency' => 4.2, 'naturalness' => 4.4],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // 7. Cek topik Sehari-hari / Sekolah / Hobi
    if ($topic === 'sehari_hari') {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => $idStudent,
            'japanese' => 'なるほど、そうなんですね！まいにち なんじごろ おきますか？',
            'romaji' => 'Naruhodo, sou nan desu ne! Mainichi nanjigoro okimasu ka?',
            'indonesian' => 'Oh begitu ya! Setiap hari kamu bangun jam berapa?',
            'correction' => '',
            'scores' => ['grammar' => 4.3, 'vocabulary' => 4.2, 'fluency' => 4.2, 'naturalness' => 4.3],
            'engine_mode' => 'contextual_fallback',
        ];
    }
    if ($topic === 'hobi') {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => $idStudent,
            'japanese' => 'すてきな しゅみですね！いつから はじめましたか？',
            'romaji' => 'Suteki na shumi desu ne! Itsu kara hajimemashita ka?',
            'indonesian' => 'Hobi yang bagus ya! Sejak kapan kamu memulainya?',
            'correction' => '',
            'scores' => ['grammar' => 4.3, 'vocabulary' => 4.3, 'fluency' => 4.2, 'naturalness' => 4.4],
            'engine_mode' => 'contextual_fallback',
        ];
    }
    if ($topic === 'sekolah') {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => $idStudent,
            'japanese' => 'よく がんばっていますね！きょうの じゅぎょうで むずかしかった ことは ありますか？',
            'romaji' => 'Yoku ganbatte imasu ne! Kyou no jugyou de muzukashikatta koto wa arimasu ka?',
            'indonesian' => 'Kamu sudah berusaha dengan baik! Apakah ada hal yang sulit di pelajaran hari ini?',
            'correction' => '',
            'scores' => ['grammar' => 4.3, 'vocabulary' => 4.2, 'fluency' => 4.2, 'naturalness' => 4.3],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // 8. Salam umum murni (hanya jika pesan pendek)
    if (mb_strlen($lower, 'UTF-8') <= 25 && preg_match('/^(ohayou|konnichiwa|konbanwa|おはよう|こんにちは|こんばんは)/i', $lower)) {
        return [
            'student_romaji' => $romajiStudent,
            'student_indonesian' => 'Memberikan salam kepada Sensei.',
            'japanese' => 'こんにちは！きょうも いっしょに にほんごを れんしゅうしましょう。きょうは どんな はなしを しますか？',
            'romaji' => 'Konnichiwa! Kyou mo issho ni nihongo o renshuu shimashou. Kyou wa donna hanashi o shimasu ka?',
            'indonesian' => 'Halo! Hari ini mari berlatih bahasa Jepang bersama lagi. Hari ini mau mengobrol tentang apa?',
            'correction' => '',
            'scores' => ['grammar' => 4.5, 'vocabulary' => 4.3, 'fluency' => 4.5, 'naturalness' => 4.6],
            'engine_mode' => 'contextual_fallback',
        ];
    }

    // Default kontekstual jika tidak cocok kategori spesifik
    $followUp = $lastSenseiJp !== ''
        ? 'くわしく おしえて いただけますか？'
        : 'もうすこし おはなしを きかせて ください。';
    $followUpRomaji = $lastSenseiJp !== ''
        ? 'Kuwashiku oshiete itadakemasu ka?'
        : 'Mousukoshi ohanashi o kikasete kudasai.';
    $followUpId = $lastSenseiJp !== ''
        ? 'Boleh ceritakan lebih detail dalam bahasa Jepang?'
        : 'Ceritakan sedikit lagi dalam bahasa Jepang ya.';

    return [
        'student_romaji' => $romajiStudent,
        'student_indonesian' => $idStudent,
        'japanese' => "なるほど！{$followUp}",
        'romaji' => "Naruhodo! {$followUpRomaji}",
        'indonesian' => "Oh, begitu! {$followUpId}",
        'correction' => $correction,
        'scores' => ['grammar' => 4.2, 'vocabulary' => 4.1, 'fluency' => 4.1, 'naturalness' => 4.2],
        'engine_mode' => 'contextual_fallback',
    ];
}

$cfg = kaiwa_load_ai_config($conn);
$apiKey = $cfg['api_key'];
$modelEngine = $cfg['model_engine'];

// Jika API Key belum diisi, langsung gunakan engine kontekstual yang sadar topik/level
if ($apiKey === '') {
    $fallback = kaiwa_contextual_fallback($userMessage, $level, $topic, $chatHistory);
    $fallback['notice'] = 'API Key LLM belum diisi di Pengaturan Kaiwa (/lms/ai-settings). Saat ini berjalan di Mode Kontekstual Lokal.';
    echo json_encode($fallback, JSON_UNESCAPED_UNICODE);
    exit;
}

$systemPrompt = kaiwa_build_system_prompt($level, $topic);

// Cek apakah menggunakan OpenAI (gpt-*) atau Google Gemini
$isOpenAi = str_starts_with(strtolower($modelEngine), 'gpt-') || str_starts_with($apiKey, 'sk-');

if ($isOpenAi) {
    $openAiModel = str_starts_with(strtolower($modelEngine), 'gpt-') ? $modelEngine : 'gpt-4o-mini';
    $messagesPayload = [
        ['role' => 'system', 'content' => $systemPrompt . "\n\nSchema JSON wajib: {\"student_romaji\":\"string\",\"student_indonesian\":\"string\",\"japanese\":\"string\",\"romaji\":\"string\",\"indonesian\":\"string\",\"correction\":\"string\",\"scores\":{\"grammar\":4.5,\"vocabulary\":4.5,\"fluency\":4.5,\"naturalness\":4.5}}"]
    ];
    foreach ($chatHistory as $msg) {
        $role = (($msg['sender'] ?? $msg['role'] ?? '') === 'student' || ($msg['role'] ?? '') === 'user') ? 'user' : 'assistant';
        $txt = trim((string)($msg['jp'] ?? $msg['text'] ?? ''));
        if ($txt !== '') {
            $messagesPayload[] = ['role' => $role, 'content' => $txt];
        }
    }
    $messagesPayload[] = ['role' => 'user', 'content' => $userMessage];

    $ch = curl_init('https://api.openai.com/v1/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $apiKey,
        ],
        CURLOPT_POSTFIELDS => json_encode([
            'model' => $openAiModel,
            'temperature' => 0.5,
            'response_format' => ['type' => 'json_object'],
            'messages' => $messagesPayload,
        ]),
    ]);
    $response = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpCode >= 200 && $httpCode < 300) {
        $data = json_decode((string)$response, true);
        $rawText = (string)($data['choices'][0]['message']['content'] ?? '');
        $parsed = json_decode($rawText, true);
        if (is_array($parsed) && !empty($parsed['japanese'])) {
            $parsed['engine_mode'] = 'ai_live';
            $parsed['model_used'] = $openAiModel;
            echo json_encode($parsed, JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
} else {
    // Gunakan model Gemini yang valid dan aktif beserta failover otomatis jika 404/503
    $requestedModel = strtolower(trim($modelEngine));
    if (in_array($requestedModel, ['', 'gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash'], true)) {
        $requestedModel = 'gemini-3.5-flash-lite';
    }
    $candidateModels = array_values(array_unique([$requestedModel, 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest']));

    $contents = [];
    foreach ($chatHistory as $msg) {
        $role = (($msg['sender'] ?? $msg['role'] ?? '') === 'student' || ($msg['role'] ?? '') === 'user') ? 'user' : 'model';
        $txt = trim((string)($msg['jp'] ?? $msg['text'] ?? ''));
        if ($txt !== '') {
            $contents[] = [
                'role' => $role,
                'parts' => [['text' => $txt]]
            ];
        }
    }
    $contents[] = [
        'role' => 'user',
        'parts' => [['text' => $userMessage]]
    ];

    $payload = [
        'system_instruction' => [
            'parts' => [['text' => $systemPrompt]]
        ],
        'contents' => $contents,
        'generationConfig' => [
            'temperature' => 0.5,
            'maxOutputTokens' => 700,
            'responseMimeType' => 'application/json',
            'responseSchema' => [
                'type' => 'OBJECT',
                'properties' => [
                    'student_romaji' => ['type' => 'STRING'],
                    'student_indonesian' => ['type' => 'STRING'],
                    'japanese' => ['type' => 'STRING'],
                    'romaji' => ['type' => 'STRING'],
                    'indonesian' => ['type' => 'STRING'],
                    'correction' => ['type' => 'STRING'],
                    'scores' => [
                        'type' => 'OBJECT',
                        'properties' => [
                            'grammar' => ['type' => 'NUMBER'],
                            'vocabulary' => ['type' => 'NUMBER'],
                            'fluency' => ['type' => 'NUMBER'],
                            'naturalness' => ['type' => 'NUMBER'],
                        ],
                        'required' => ['grammar', 'vocabulary', 'fluency', 'naturalness']
                    ]
                ],
                'required' => ['student_romaji', 'student_indonesian', 'japanese', 'romaji', 'indonesian', 'correction', 'scores']
            ]
        ]
    ];

    $httpCode = 0;
    foreach ($candidateModels as $geminiModel) {
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$geminiModel}:generateContent?key=" . urlencode($apiKey);
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode($payload),
        ]);
        $response = curl_exec($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode >= 200 && $httpCode < 300) {
            $data = json_decode((string)$response, true);
            $replyText = (string)($data['candidates'][0]['content']['parts'][0]['text'] ?? '');
            $cleanJson = trim(str_replace(['```json', '```'], '', $replyText));
            $parsed = json_decode($cleanJson, true);
            if (is_array($parsed) && !empty($parsed['japanese'])) {
                $parsed['engine_mode'] = 'ai_live';
                $parsed['model_used'] = $geminiModel;
                echo json_encode($parsed, JSON_UNESCAPED_UNICODE);
                exit;
            }
        }
    }
}

// Fallback kontekstual cerdas bila API eksternal timeout / quota habis / key invalid
$fallback = kaiwa_contextual_fallback($userMessage, $level, $topic, $chatHistory);
$fallback['notice'] = 'Gateway AI eksternal tidak merespons (HTTP ' . ($httpCode ?? 0) . '). Menggunakan Mode Kontekstual.';
echo json_encode($fallback, JSON_UNESCAPED_UNICODE);
