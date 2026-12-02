import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import Layout from '../../components/Layout';
import {
  ChevronRight,
  Volume2,
  Square,
  Mic,
  MicOff,
  History,
  Settings,
  Lightbulb,
  CheckCircle2,
  Copy,
  User,
  Home,
  GraduationCap,
  Gamepad2,
  Utensils,
  Briefcase,
  ShoppingBag,
  Plane,
  Send,
  Sparkles,
  Loader2,
  Save
} from 'lucide-react';
import Swal from 'sweetalert2';
import bannerImg from '../../assets/fuji_pagoda_banner.jpg';
import aiSenseiImg from '../../assets/ai_sensei_kaiwa.jpg';
import animeGirlPointingImg from '../../assets/anime_girl_pointing.jpg';

const LEVEL_META = {
  N5: { label: 'Pemula', desc: 'Kosakata dasar, pola ~desu / ~masu' },
  N4: { label: 'Dasar Lanjut', desc: 'Pola percakapan ~te kudasai, ~tai desu' },
  N3: { label: 'Menengah', desc: 'Ungkapan situasional sehari-hari & kerja' },
  N2: { label: 'Menengah Atas', desc: 'Bahasa sopan formal & keigo bisnis' },
  N1: { label: 'Mahir / Profesional', desc: 'Nuansa fasih tingkat native & profesional' }
};

const LEVEL_TOPIC_STARTERS = {
  perkenalan: {
    N5: {
      jp: 'はじめまして！私はアキラ先生です。今日、何の日本語を勉強したいですか？お名前も教えてくださいね。',
      romaji: 'Hajimemashite! Watashi wa Akira-sensei desu. Kyou, nan no Nihongo o benkyou shitai desu ka? Onamae mo oshiete kudasai ne.',
      translation: '[N5] Salam kenal! Saya Akira-sensei. Hari ini mau belajar bahasa Jepang tentang apa? Boleh beri tahu namamu juga ya.'
    },
    N4: {
      jp: 'はじめまして、アキラ先生と申します。今日はどんなことを練習したいですか？お名前とご出身も教えてくださいね。',
      romaji: 'Hajimemashite, Akira-sensei to moushimasu. Kyou wa donna koto o renshuu shitai desu ka? Onamae to goshusshin mo oshiete kudasai ne.',
      translation: '[N4] Salam kenal, saya dipanggil Akira-sensei. Hari ini ingin latihan apa? Boleh beri tahu nama dan daerah asalmu juga ya.'
    },
    N3: {
      jp: 'こんにちは、アキラです。今日はN3レベルで会話しましょう！まずは自己紹介と、日本について興味があることを教えてください。',
      romaji: 'Konnichiwa, Akira desu. Kyou wa N3 reberu de kaiwa shimashou! Mazu wa jikoshoukai to, Nihon ni tsuite kyoumi ga aru koto o oshiete kudasai.',
      translation: '[N3] Halo, saya Akira. Hari ini mari mengobrol di level N3! Pertama, ceritakan perkenalan diri dan hal tentang Jepang yang menarik minatmu.'
    },
    N2: {
      jp: 'お会いできて嬉しいです、アキラと申します。本日はN2レベルで自然な敬語や表現を練習しましょう。ご経歴や目標をお聞かせいただけますか？',
      romaji: 'Oaishite ureshii desu, Akira to moushimasu. Honjitsu wa N2 reberu de shizen na keigo ya hyougen o renshuu shimashou. Gokeireki ya mokuhyou o okikase itadakemasu ka?',
      translation: '[N2] Senang bertemu Anda, saya Akira. Hari ini mari berlatih keigo dan ungkapan alami level N2. Bolehkah Anda ceritakan latar belakang dan target Anda?'
    },
    N1: {
      jp: '本日はよろしくお願いいたします。担当のアキラと申します。N1レベルではより高度な語彙や丁寧表現を磨いてまいります。差し支えなければ、これまでのご経験と今後の展望をお聞かせ願えますか。',
      romaji: 'Honjitsu wa yoroshiku onegai itashimasu. Tantou no Akira to moushimasu. N1 reberu de wa yori koudo na goi ya teinei hyougen o migaite mairimasu. Sashitsukae nakereba, kore made no gokeiken to kongo no tenbou o okikase negaemasu ka.',
      translation: '[N1] Mohon kerja samanya hari ini, saya Akira selaku pengajar. Di level N1 kita akan mengasah kosakata tingkat lanjut dan keigo halus. Jika berkenan, bolehkah Anda ceritakan pengalaman serta rencana ke depan Anda?'
    }
  },
  sehari_hari: {
    N5: { jp: '毎日の生活について話しましょう！朝、何時に起きますか？', romaji: 'Mainichi no seikatsu ni tsuite hanashimashou! Asa, nanji ni okimasu ka?', translation: '[N5] Mari bicara tentang keseharian! Pagi hari kamu bangun jam berapa?' },
    N4: { jp: '普段の生活について教えてください。朝起きてから、いつも何をしますか？', romaji: 'Fudan no seikatsu ni tsuite oshiete kudasai. Asa okite kara, itsumo nani o shimasu ka?', translation: '[N4] Ceritakan tentang keseharianmu. Setelah bangun pagi, biasanya kamu melakukan apa?' },
    N3: { jp: '最近、毎日の生活リズムはどうですか？仕事や勉強と休みのバランスは取れていますか？', romaji: 'Saikin, mainichi no seikatsu rizumu wa dou desu ka? Shigoto ya benkyou to yasumi no baransu wa torete imasu ka?', translation: '[N3] Akhir-akhir ini bagaimana ritme keseharianmu? Apakah jadwal kerja/belajar dan istirahatmu seimbang?' },
    N2: { jp: '日常生活における時間の使い方について伺います。忙しい日々の中で工夫していることはありますか？', romaji: 'Nichijou seikatsu ni okeru jikan no tsukaikata ni tsuite ukagaimasu. Isogashii hibi no naka de kufuu shite iru koto wa arimasu ka?', translation: '[N2] Saya ingin menanyakan cara Anda mengatur waktu sehari-hari. Adakah kiat yang Anda terapkan di tengah kesibukan?' },
    N1: { jp: '日々の習慣やライフスタイルを見直す上で、最も重視されていることは何でしょうか。具体的にお聞かせください。', romaji: 'Hibi no shuukan ya raifusutairu o minaosu ue de, mottomo juushi sarete iru koto wa nan deshou ka. Gutaiteki ni okikase kudasai.', translation: '[N1] Dalam mengevaluasi kebiasaan harian dan gaya hidup, aspek apa yang paling Anda prioritaskan? Mohon ceritakan secara konkret.' }
  },
  sekolah: {
    N5: { jp: '日本語の授業はどうですか？今、どんな勉強をしていますか？', romaji: 'Nihongo no jugyou wa dou desu ka? Ima, donna benkyou o shite imasu ka?', translation: '[N5] Bagaimana pelajaran bahasa Jepangnya? Sekarang sedang belajar apa?' },
    N4: { jp: 'クラスでの勉強は楽しいですか？漢字と会話と、どちらが難しいと思いますか？', romaji: 'Kurasu de no benkyou wa tanoshii desu ka? Kanji to kaiwa to, dochira ga muzukashii to omoimasu ka?', translation: '[N4] Apakah belajar di kelas menyenangkan? Menurutmu kanji atau percakapan yang lebih sulit?' },
    N3: { jp: '日本語の学習を進めてみて、一番上達したと感じるのはどんな点ですか？', romaji: 'Nihongo no gakushuu o susumete mite, ichiban joutatsu shita to kanjiru no wa donna ten desu ka?', translation: '[N3] Setelah belajar bahasa Jepang sejauh ini, di bagian mana kamu merasa paling berkembang?' },
    N2: { jp: 'これまでの学習過程を振り返って、効果的だった勉強法や克服したい課題はありますか？', romaji: 'Kore made no gakushuu katei o furikaette, koukateki datta benkyouhou ya kokufuku shitai kadai wa arimasu ka?', translation: '[N2] Jika meninjau proses belajarmu sejauh ini, metode belajar apa yang paling efektif dan kendala apa yang ingin kamu atasi?' },
    N1: { jp: '高度な日本語力を習得するにあたり、文化的な背景や文脈の理解についてどのようにお考えですか。', romaji: 'Koudo na Nihongoryoku o shuutoku suru ni atari, bunkateki na haikei ya bunmyaku no rikai ni tsuite dono you ni okangae desu ka.', translation: '[N1] Dalam menguasai kemampuan bahasa Jepang tingkat lanjut, bagaimana pandangan Anda mengenai pemahaman latar budaya dan konteks?' }
  },
  hobi: {
    N5: { jp: 'あなたの趣味は何ですか？休みの日は何をしますか？', romaji: 'Anata no shumi wa nan desu ka? Yasumi no hi wa nani o shimasu ka?', translation: '[N5] Apa hobimu? Di hari libur biasanya melakukan apa?' },
    N4: { jp: '休日の過ごし方について話しましょう！どんな趣味があって、いつ始めましたか？', romaji: 'Kyuujitsu no sugoshikata ni tsuite hanashimashou! Donna shumi ga atte, itsu hajimemashita ka?', translation: '[N4] Mari bahas cara mengisi hari libur! Apa hobimu dan sejak kapan kamu memulainya?' },
    N3: { jp: '気分転換したいとき、よく何をしますか？おすすめの趣味や楽しみ方があれば教えてください。', romaji: 'Kibun tenkan shitai toki, yoku nani o shimasu ka? Osusume no shumi ya tanoshimikata ga areba oshiete kudasai.', translation: '[N3] Saat ingin menyegarkan pikiran, apa yang sering kamu lakukan? Ceritakan jika ada hobi atau cara bersantai favorit.' },
    N2: { jp: 'ご自身の趣味を通じて得られた発見や、仕事・学業への良い影響などはありますか？', romaji: 'Gojishin no shumi o tsuujite erareta hakken ya, shigoto・gakugyou e no yoi eikyou nado wa arimasu ka?', translation: '[N2] Melalui hobi Anda, apakah ada wawasan baru atau dampak positif bagi pekerjaan maupun studi?' },
    N1: { jp: '余暇の充実が個人の創造性や生産性に与える影響について、ご自身の経験を踏まえてお話しいただけますか。', romaji: 'Yoka no juujitsu ga kojin no souzousei ya seisansei ni ataeru eikyou ni tsuite, gojishin no keiken o fumaete ohanashi itadakemasu ka.', translation: '[N1] Berdasarkan pengalaman Anda, bisakah Anda ceritakan bagaimana pemanfaatan waktu luang memengaruhi kreativitas dan produktivitas seseorang?' }
  },
  restoran: {
    N5: { jp: 'いらっしゃいませ！何名様ですか？ご注文はお決まりですか？', romaji: 'Irasshaimase! Nanmeisama desu ka? Gochuumon wa okimari desu ka?', translation: '[N5] Selamat datang! Untuk berapa orang? Sudah menentukan pesanan?' },
    N4: { jp: 'いらっしゃいませ！こちらのお席へどうぞ。今日のおすすめは定食ですが、何になさいますか？', romaji: 'Irasshaimase! Kochira no oseki e douzo. Kyou no osusume wa teishoku desu ga, nani ni nasaimasu ka?', translation: '[N4] Selamat datang! Silakan duduk di meja ini. Menu rekomendasi hari ini adalah teishoku, mau pesan apa?' },
    N3: { jp: 'いらっしゃいませ。お席にご案内いたしますね。アレルギーや苦手な食材はございますか？', romaji: 'Irasshaimase. Oseki ni goannai itashimasu ne. Arerugii ya nigate na shokuzai wa gozaimasu ka?', translation: '[N3] Selamat datang, mari saya antar ke meja Anda. Apakah Anda memiliki alergi atau bahan makanan yang tidak disukai?' },
    N2: { jp: 'いらっしゃいませ、ご予約のお客様でしょうか。お食事の前に、お飲み物から先にお伺いいたしましょうか？', romaji: 'Irasshaimase, goyoyaku no okyakusama deshou ka. Oshokuji no mae ni, onomimono kara saki ni oukagai itashimashou ka?', translation: '[N2] Selamat datang, apakah Anda sudah melakukan reservasi? Sebelum makan, boleh saya catat pesanan minumannya terlebih dahulu?' },
    N1: { jp: '本日はご来店いただき誠にありがとうございます。お好みに合わせてコース内容をご案内いたしますので、お召し上がりになれない食材等ございましたらお申し付けくださいませ。', romaji: 'Honjitsu wa goraiten itadaki makoto ni arigatou gozaimasu. Okonomi ni awasete koosu naiyou o goannai itashimasu node, omeshiagari ni narenai shokuzai tou gozaimashitara omoushitsuke kudasaimase.', translation: '[N1] Terima kasih banyak atas kunjungan Anda hari ini. Kami akan menyesuaikan menu set sesuai selera Anda; silakan sampaikan apabila ada pantangan makanan.' }
  },
  kerja: {
    N5: { jp: 'お疲れ様です！仕事には慣れましたか？今日はどんな作業がありますか？', romaji: 'Otsukaresama desu! Shigoto ni wa naremashita ka? Kyou wa donna sagyou ga arimasu ka?', translation: '[N5] Terima kasih atas kerja kerasnya! Sudah terbiasa dengan pekerjaannya? Hari ini ada pekerjaan apa?' },
    N4: { jp: 'おはようございます！今日の仕事の前に入念に準備しましょう。分からないことがあったらすぐ聞いてくださいね。', romaji: 'Ohayou gozaimasu! Kyou no shigoto no mae ni nyuunen ni junbi shimashou. Wakaranai koto ga attara sugu kiite kudasai ne.', translation: '[N4] Selamat pagi! Mari bersiap dengan cermat sebelum mulai kerja hari ini. Kalau ada yang belum paham, langsung tanyakan ya.' },
    N3: { jp: 'お疲れ様です。現場での作業スピードが上がってきましたね。今の業務で気をつけているポイントは何ですか？', romaji: 'Otsukaresama desu. Genba de no sagyou supiido ga agatte kimashita ne. Ima no gyoumu de ki o tsukete iru pointo wa nan desu ka?', translation: '[N3] Kerja bagus! Kecepatan kerjamu di lapangan makin baik ya. Poin apa yang paling kamu perhatikan dalam pekerjaan saat ini?' },
    N2: { jp: 'お疲れ様です。午後のミーティングに向けて進捗をご報告いただけますか？また、課題があれば共有してください。', romaji: 'Otsukaresama desu. Gogo no miitingu ni mukete shinchoku o gohoukoku itadakemasu ka? Mata, kadai ga areba kyouyuu shite kudasai.', translation: '[N2] Terima kasih atas kerja kerasnya. Bisakah Anda laporkan progres untuk rapat siang nanti? Jika ada kendala, mohon sampaikan juga.' },
    N1: { jp: 'いつもお疲れ様です。品質向上と業務効率化の両立を図るにあたり、現場目線での改善提案がございましたらぜひお聞かせください。', romaji: 'Itsumo otsukaresama desu. Hinshitsu koujou to gyoumu kouritsuka no ryouritsu o hakaru ni atari, genba mesen de no kaizen teian ga gozaimashitara zehi okikase kudasai.', translation: '[N1] Terima kasih atas dedikasi Anda. Dalam menyeimbangkan peningkatan kualitas dan efisiensi kerja, silakan sampaikan usulan perbaikan dari sudut pandang lapangan.' }
  },
  belanja: {
    N5: { jp: 'いらっしゃいませ！何かお探しですか？', romaji: 'Irasshaimase! Nanika osagashi desu ka?', translation: '[N5] Selamat datang di toko! Sedang mencari sesuatu?' },
    N4: { jp: 'いらっしゃいませ！今日はこちらの商品が安くなっていますよ。どんなものをお探しですか？', romaji: 'Irasshaimase! Kyou wa kochira no shouhin ga yasuku natte imasu yo. Donna mono o osagashi desu ka?', translation: '[N4] Selamat datang! Hari ini produk ini sedang diskon. Kamu sedang mencari barang seperti apa?' },
    N3: { jp: 'いらっしゃいませ。サイズや色違いもございますので、ご希望があればお気軽にお声がけくださいね。', romaji: 'Irasshaimase. Saizu ya irochigai mo gozaimasu node, gokibou ga areba okigaru ni okoegake kudasai ne.', translation: '[N3] Selamat datang. Tersedia juga ukuran dan warna lain, silakan beri tahu jika ada yang sesuai keinginan Anda.' },
    N2: { jp: 'いらっしゃいませ。よろしければご予算や用途に合わせていくつかご提案いたしましょうか？', romaji: 'Irasshaimase. Yoroshikereba goyosan ya youto ni awasete ikutsuka goteian itashimashou ka?', translation: '[N2] Selamat datang. Jika berkenan, boleh saya rekomendasikan beberapa pilihan sesuai anggaran dan kebutuhan Anda?' },
    N1: { jp: 'いらっしゃいませ。ただいま期間限定の特別企画を実施いたしております。贈り物用などのご要望がございましたら、詳しくお伺いいたします。', romaji: 'Irasshaimase. Tadaima kikan gentei no tokubetsu kikaku o jisshi itashite orimasu. Okurimonoyou nado no goyoubou ga gozaimashitara, kuwashiku oukagai itashimasu.', translation: '[N1] Selamat datang. Saat ini kami mengadakan program spesial terbatas. Apabila ada kebutuhan khusus seperti hadiah, dengan senang hati saya bantu lebih lanjut.' }
  },
  perjalanan: {
    N5: { jp: '旅行ですね！どこへ行きたいですか？電車で行きますか？', romaji: 'Ryokou desu ne! Doko e ikitai desu ka? Densha de ikimasu ka?', translation: '[N5] Mau berwisata ya! Ingin pergi ke mana? Apakah naik kereta?' },
    N4: { jp: '日本の旅行は楽しみですね！どの街へ行って、どんなことをしてみたいですか？', romaji: 'Nihon no ryokou wa tanoshimi desu ne! Dono machi e itte, donna koto o shite mitai desu ka?', translation: '[N4] Liburan ke Jepang pasti seru! Ingin pergi ke kota mana dan mencoba aktivitas apa?' },
    N3: { jp: '週末の小旅行を計画しているんですね。アクセス方法や乗り換えについて確認しましょうか？', romaji: 'Shuumatsu no shouryokou o keikaku shite iru n desu ne. Akusesu houhou ya norikae ni tsuite kakunin shimashou ka?', translation: '[N3] Sedang merencanakan perjalanan singkat akhir pekan ya. Mau kita cek rute akses dan transit keretanya?' },
    N2: { jp: 'ご旅行のご予定ですね。混雑を避けつつ観光名所を効率よく回るルートを一緒に考えてみましょうか？', romaji: 'Goryokou no goyotei desu ne. Konzatsu o saketsutsu kankou meisho o kouritsu yoku mawaru ruuto o issho ni kangaete mimashou ka?', translation: '[N2] Sedang merencanakan perjalanan ya. Bagaimana jika kita susun rute wisata yang efisien sambil menghindari keramaian?' },
    N1: { jp: 'ご出張またはご旅行の計画でしょうか。地域特有の交通事情や四季折々の見どころを踏まえ、最適な行程をご案内いたします。', romaji: 'Goshucchou matawa goryokou no keikaku deshou ka. Chiiki tokuyuu no koutsuu jijou ya shiki oriori no midokoro o fumae, saiteki na koutei o goannai itashimasu.', translation: '[N1] Apakah untuk perjalanan dinas atau wisata? Berdasarkan kondisi transportasi lokal dan daya tarik musiman, mari kita rancang rencana perjalanan yang optimal.' }
  }
};

const getSenseiStarter = (level, topicId) => {
  const topicGroup = LEVEL_TOPIC_STARTERS[topicId] || LEVEL_TOPIC_STARTERS.perkenalan;
  return topicGroup[level] || topicGroup.N5;
};

const INITIAL_GREETING = {
  id: 1,
  sender: 'sensei',
  ...getSenseiStarter('N5', 'perkenalan')
};

export default function LmsLatihanKaiwa() {
  const [selectedLevel, setSelectedLevel] = useState('N5');
  const [selectedTopic, setSelectedTopic] = useState('perkenalan');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [engineMode, setEngineMode] = useState('ready'); // 'ready' | 'ai_live' | 'contextual_fallback'
  const [sessionScores, setSessionScores] = useState([]);
  const [savedSessionsCount, setSavedSessionsCount] = useState(0);

  // AI Settings State
  const [showRomaji, setShowRomaji] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [speechRate, setSpeechRate] = useState(0.9);

  // Topics Definition
  const topics = [
    { id: 'perkenalan', name: 'Perkenalan Diri', icon: User, color: 'text-rose-500 bg-rose-50' },
    { id: 'sehari_hari', name: 'Kehidupan Sehari-hari', icon: Home, color: 'text-emerald-500 bg-emerald-50' },
    { id: 'sekolah', name: 'Di Sekolah', icon: GraduationCap, color: 'text-rose-600 bg-rose-50' },
    { id: 'hobi', name: 'Hobi', icon: Gamepad2, color: 'text-blue-500 bg-blue-50' },
    { id: 'restoran', name: 'Di Restoran', icon: Utensils, color: 'text-rose-500 bg-rose-50' },
    { id: 'kerja', name: 'Di Tempat Kerja', icon: Briefcase, color: 'text-amber-600 bg-amber-50' },
    { id: 'belanja', name: 'Berbelanja', icon: ShoppingBag, color: 'text-purple-500 bg-purple-50' },
    { id: 'perjalanan', name: 'Perjalanan', icon: Plane, color: 'text-sky-500 bg-sky-50' },
  ];

  // Topic-specific vocabulary & example
  const topicDetails = {
    perkenalan: {
      vocab: [
        { jp: '自己紹介', romaji: 'jikoshoukai', id: 'perkenalan diri' },
        { jp: '名前', romaji: 'namae', id: 'nama' },
        { jp: '出身', romaji: 'shusshin', id: 'asal' },
        { jp: '学生', romaji: 'gakusei', id: 'pelajar / mahasiswa' },
        { jp: '仕事', romaji: 'shigoto', id: 'pekerjaan' },
      ],
      example: {
        jp: 'はじめまして。私はリナです。',
        romaji: 'Hajimemashite. Watashi wa Rina desu.',
        id: 'Senang bertemu dengan Anda. Saya Rina.'
      }
    },
    sehari_hari: {
      vocab: [
        { jp: '朝ごはん', romaji: 'asagohan', id: 'sarapan' },
        { jp: '起きます', romaji: 'okimasu', id: 'bangun tidur' },
        { jp: '毎日', romaji: 'mainichi', id: 'setiap hari' },
        { jp: '学校', romaji: 'gakkou', id: 'sekolah' },
        { jp: '寝ます', romaji: 'nemasu', id: 'tidur' },
      ],
      example: {
        jp: '毎朝 6時に 起きます。',
        romaji: 'Maiasa rokuji ni okimasu.',
        id: 'Setiap pagi saya bangun jam 6.'
      }
    },
    restoran: {
      vocab: [
        { jp: '注文', romaji: 'chuumon', id: 'pesanan' },
        { jp: 'メニュー', romaji: 'menyuu', id: 'menu' },
        { jp: '美味しい', romaji: 'oishii', id: 'enak / lezat' },
        { jp: '水', romaji: 'mizu', id: 'air putih' },
        { jp: 'お会計', romaji: 'okaikei', id: 'tagihan bayar' },
      ],
      example: {
        jp: 'すみません、これを お願いします。',
        romaji: 'Sumimasen, kore o onegaishimasu.',
        id: 'Permisi, saya pesan yang ini tolong.'
      }
    },
    hobi: {
      vocab: [
        { jp: '趣味', romaji: 'shumi', id: 'hobi' },
        { jp: '音楽', romaji: 'ongaku', id: 'musik' },
        { jp: '映画', romaji: 'eiga', id: 'film' },
        { jp: '読書', romaji: 'dokusho', id: 'membaca buku' },
        { jp: '旅行', romaji: 'ryokou', id: 'wisata / traveling' },
      ],
      example: {
        jp: '私の 趣味は 音楽を 聴くことです。',
        romaji: 'Watashi no shumi wa ongaku o kiku koto desu.',
        id: 'Hobi saya adalah mendengarkan musik.'
      }
    },
    sekolah: {
      vocab: [
        { jp: '先生', romaji: 'sensei', id: 'guru / pengajar' },
        { jp: '授業', romaji: 'jugyou', id: 'pelajaran / kelas' },
        { jp: '宿題', romaji: 'shukudai', id: 'pekerjaan rumah (PR)' },
        { jp: '漢字', romaji: 'kanji', id: 'huruf kanji' },
        { jp: '質問', romaji: 'shitsumon', id: 'pertanyaan' },
      ],
      example: {
        jp: 'すみません、この漢字の読み方を教えてください。',
        romaji: 'Sumimasen, kono kanji no yomikata o oshiete kudasai.',
        id: 'Permisi, tolong ajari saya cara membaca kanji ini.'
      }
    },
    kerja: {
      vocab: [
        { jp: '仕事', romaji: 'shigoto', id: 'pekerjaan' },
        { jp: '工場', romaji: 'koujou', id: 'pabrik' },
        { jp: '報告', romaji: 'houkoku', id: 'laporan' },
        { jp: '確認', romaji: 'kakunin', id: 'konfirmasi / cek ulang' },
        { jp: 'お疲れ様です', romaji: 'otsukaresama desu', id: 'terima kasih atas kerja kerasnya' },
      ],
      example: {
        jp: 'おはようございます。今日も一日よろしくお願いします。',
        romaji: 'Ohayou gozaimasu. Kyou mo ichinichi yoroshiku onegaishimasu.',
        id: 'Selamat pagi. Mohon kerja samanya hari ini.'
      }
    },
    belanja: {
      vocab: [
        { jp: 'いくら', romaji: 'ikura', id: 'berapa harganya' },
        { jp: '安い', romaji: 'yasui', id: 'murah' },
        { jp: '高い', romaji: 'takai', id: 'mahal' },
        { jp: 'サイズ', romaji: 'saizu', id: 'ukuran' },
        { jp: '袋', romaji: 'fukuro', id: 'kantong plastik' },
      ],
      example: {
        jp: 'すみません、これはいくらですか。',
        romaji: 'Sumimasen, kore wa ikura desu ka.',
        id: 'Permisi, ini harganya berapa?'
      }
    },
    perjalanan: {
      vocab: [
        { jp: '駅', romaji: 'eki', id: 'stasiun' },
        { jp: '電車', romaji: 'densha', id: 'kereta listrik' },
        { jp: '切符', romaji: 'kippu', id: 'tiket' },
        { jp: '右', romaji: 'migi', id: 'kanan' },
        { jp: '左', romaji: 'hidari', id: 'kiri' },
      ],
      example: {
        jp: 'すみません、東京駅はどこですか。',
        romaji: 'Sumimasen, Toukyou eki wa doko desu ka.',
        id: 'Permisi, Stasiun Tokyo ada di mana?'
      }
    }
  };

  const currentTopicData = topicDetails[selectedTopic] || topicDetails.perkenalan;

  // Chat conversation messages (Sensei langsung menyapa & memperkenalkan diri saat halaman dibuka)
  const [messages, setMessages] = useState([INITIAL_GREETING]);

  const recognitionRef = useRef(null);
  const chatScrollRef = useRef(null);
  const responseHandlerRef = useRef(null);
  const hasGreetedRef = useRef(false);
  const speechRateRef = useRef(speechRate);

  useEffect(() => {
    speechRateRef.current = speechRate;
  }, [speechRate]);

  // Muat jumlah sesi & TTS speed dari server saat mount
  useEffect(() => {
    fetch('/api/lms_academic.php?action=kaiwa_sessions')
      .then(r => r.json())
      .then(j => {
        if (j?.status === 'success' && Array.isArray(j.data)) {
          setSavedSessionsCount(j.data.length);
        }
      })
      .catch(err => { void err; });

    axios.get('/api/lms_academic.php?action=settings')
      .then(res => {
        const j = res.data;
        if (j?.status === 'success' && j.data?.tts_speed) {
          const parsedRate = parseFloat(j.data.tts_speed);
          if (!Number.isNaN(parsedRate) && parsedRate >= 0.5 && parsedRate <= 1.5) {
            setSpeechRate(parsedRate);
          }
        }
      })
      .catch(err => { void err; });
  }, []);

  // Setup Web Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'ja-JP';

      recognitionRef.current.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        responseHandlerRef.current?.(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Text-To-Speech (TTS)
  const speakJapanese = (text, { silent = false, rateOverride = null } = {}) => {
    if (!('speechSynthesis' in window)) {
      if (!silent) {
        Swal.fire('Fitur Audio', 'Browser Anda belum mendukung Speech Synthesis.', 'info');
      }
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = rateOverride ?? speechRateRef.current;

    // Choose Japanese voice if present
    const voices = window.speechSynthesis.getVoices();
    const jpVoice = voices.find(v => v.lang === 'ja-JP' || v.lang.includes('ja'));
    if (jpVoice) utterance.voice = jpVoice;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  // Sensei langsung membacakan sapaan perkenalan diri saat halaman Kaiwa dibuka
  useEffect(() => {
    if (hasGreetedRef.current || !('speechSynthesis' in window)) return;

    const triggerGreeting = () => {
      if (hasGreetedRef.current) return;
      hasGreetedRef.current = true;
      speakJapanese(INITIAL_GREETING.jp, { silent: true });
    };

    const voices = window.speechSynthesis.getVoices();
    let timer = null;
    if (voices.length > 0) {
      timer = setTimeout(triggerGreeting, 350);
    } else {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        triggerGreeting();
      };
      // Fallback jika onvoiceschanged tidak terpicu di beberapa browser
      timer = setTimeout(triggerGreeting, 800);
    }

    return () => {
      if (timer) clearTimeout(timer);
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  const stopAllAudio = () => {
    window.speechSynthesis.cancel();
    if (recognitionRef.current) recognitionRef.current.stop();
    setIsSpeaking(false);
    setIsListening(false);
  };

  // Toggle Voice Recording
  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      window.speechSynthesis.cancel();
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch {
        // Fallback demo input if microphone permission is not granted
        Swal.fire({
          title: 'Mulai Berbicara (Demo Mic)',
          text: 'Ucapkan kalimat bahasa Jepang atau masukkan teks:',
          input: 'text',
          inputValue: 'はじめまして、私はインドネシアから来ました。',
          showCancelButton: true,
          confirmButtonText: 'Kirim Jawaban',
          confirmButtonColor: '#f43f5e'
        }).then((res) => {
          if (res.isConfirmed && res.value) {
            handleStudentResponse(res.value);
          }
        });
      }
    }
  };

  // Student response handler (Real Backend API + Structured Context)
  const handleStudentResponse = async (text) => {
    const cleanText = text.trim();
    if (!cleanText || isSending) return;

    const studentMsgId = Date.now();
    const newStudentMsg = {
      id: studentMsgId,
      sender: 'student',
      jp: cleanText,
      romaji: 'Menganalisis ucapan...',
      translation: ''
    };

    const historySnapshot = messages.slice(-10).map(m => ({
      sender: m.sender,
      jp: m.jp
    }));

    setMessages(prev => [...prev, newStudentMsg]);
    setIsSending(true);

    try {
      const res = await axios.post('/api/lms_kaiwa.php', {
        message: cleanText,
        level: selectedLevel,
        topic: selectedTopic,
        history: historySnapshot
      });
      const data = res.data || {};
      if (data.engine_mode) {
        setEngineMode(data.engine_mode);
      }

      // Perbarui pesan siswa dengan romaji & terjemahan asli dari mesin AI
      setMessages(prev => prev.map(m => (
        m.id === studentMsgId
          ? {
            ...m,
            romaji: data.student_romaji || cleanText,
            translation: data.student_indonesian || ''
          }
          : m
      )));

      if (data.scores) {
        setSessionScores(prev => [...prev, data.scores]);
      }

      const senseiReply = {
        id: Date.now() + 1,
        sender: 'sensei',
        jp: data.japanese || 'Sumimasen, mou ichido onegaishimasu.',
        romaji: data.romaji || 'Sumimasen, mou ichido onegaishimasu.',
        translation: data.indonesian || 'Maaf, tolong ucapkan sekali lagi.',
        correction: data.correction || ''
      };

      setMessages(prev => [...prev, senseiReply]);
      speakJapanese(senseiReply.jp);
    } catch (err) {
      setMessages(prev => prev.map(m => (
        m.id === studentMsgId ? { ...m, romaji: cleanText, translation: 'Gagal terhubung ke server AI' } : m
      )));
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'error',
        title: err.response?.data?.message || err.response?.data?.error || 'Gagal menghubungi server Kaiwa AI',
        showConfirmButton: false,
        timer: 2600
      });
    } finally {
      setIsSending(false);
    }
  };

  responseHandlerRef.current = handleStudentResponse;

  const avgSessionPillar = sessionScores.length > 0
    ? {
      grammar: +(sessionScores.reduce((a, s) => a + (Number(s.grammar) || 4), 0) / sessionScores.length).toFixed(1),
      vocabulary: +(sessionScores.reduce((a, s) => a + (Number(s.vocabulary) || 4), 0) / sessionScores.length).toFixed(1),
      fluency: +(sessionScores.reduce((a, s) => a + (Number(s.fluency) || 4), 0) / sessionScores.length).toFixed(1),
      naturalness: +(sessionScores.reduce((a, s) => a + (Number(s.naturalness) || 4), 0) / sessionScores.length).toFixed(1),
    }
    : null;

  const handleSaveSessionToDb = async () => {
    if (sessionScores.length === 0) {
      Swal.fire('Belum Ada Percakapan Baru', 'Lakukan minimal 1 balasan percakapan dulu sebelum menyimpan sesi ke database.', 'info');
      return;
    }
    try {
      const userObj = JSON.parse(localStorage.getItem('user') || '{}');
      const topicIdx = topics.findIndex(t => t.id === selectedTopic);
      const scores = avgSessionPillar || { grammar: 4.2, vocabulary: 4.2, fluency: 4.2, naturalness: 4.2 };
      const res = await fetch('/api/lms_academic.php?action=save_kaiwa_session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: Number(userObj.id) || 1,
          scenario_id: topicIdx >= 0 ? topicIdx + 1 : 1,
          mode: 'voice',
          transcript: messages,
          score_grammar: scores.grammar,
          score_vocabulary: scores.vocabulary,
          score_fluency: scores.fluency,
          score_naturalness: scores.naturalness,
          feedback_summary: `Sesi topik ${selectedTopic} (${selectedLevel}) dengan ${sessionScores.length} giliran evaluasi.`
        })
      });
      const json = await res.json();
      if (json.status === 'success') {
        setSavedSessionsCount(c => c + 1);
        Swal.fire({
          title: 'Sesi Kaiwa Tersimpan!',
          text: `Skor rata-rata: ${json.scores?.overall ?? '-'} / 5.0 telah masuk ke Analitik & Dashboard LMS.`,
          icon: 'success',
          confirmButtonColor: '#f43f5e'
        });
      }
    } catch (err) {
      void err;
      Swal.fire('Gagal Menyimpan', 'Tidak dapat terhubung ke server.', 'error');
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: 'Tersalin ke clipboard!',
      showConfirmButton: false,
      timer: 1500
    });
  };

  const handleLevelChange = (lvl) => {
    setSelectedLevel(lvl);
    const starter = getSenseiStarter(lvl, selectedTopic);
    setMessages([{ id: Date.now(), sender: 'sensei', ...starter }]);
    setSessionScores([]);
    speakJapanese(starter.jp);
  };

  const handleTopicChange = (topic) => {
    setSelectedTopic(topic.id);
    const starter = getSenseiStarter(selectedLevel, topic.id);
    setMessages([{ id: Date.now(), sender: 'sensei', ...starter }]);
    setSessionScores([]);
    speakJapanese(starter.jp);
  };

  return (
    <Layout>
      <div className="min-h-screen bg-[#f8fafc] pb-16 font-sans">

        {/* ============================================================ */}
        {/* HEADER HERO BANNER (1:1 WITH MOCKUP) */}
        {/* ============================================================ */}
        <div className="relative bg-gradient-to-r from-blue-50/90 via-rose-50/50 to-white border-b border-slate-200/80 px-4 md:px-8 py-5 overflow-hidden">
          <div
            className="absolute top-0 right-0 w-[550px] h-full opacity-20 pointer-events-none bg-right bg-cover"
            style={{
              backgroundImage: `url(${bannerImg})`,
              maskImage: 'linear-gradient(to left, rgba(0,0,0,0.9) 30%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,0.9) 30%, transparent 100%)'
            }}
          />

          <div className="relative z-10 max-w-[1550px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              {/* Breadcrumb */}
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-1.5">
                <span>Dashboard</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                <span className="text-rose-500 font-semibold">Kaiwa dengan AI</span>
              </div>

              {/* Title & Subtitle */}
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
                Kaiwa dengan AI
              </h1>
              <p className="text-xs md:text-sm text-slate-500 mt-0.5">
                Latih kemampuan berbicara bahasa Jepang dengan AI Tutor secara interaktif.
              </p>
            </div>

            {/* Right: Anime Schoolgirl + Speech Bubble Badge */}
            <div className="hidden lg:flex items-center gap-3">
              <div className="bg-white/95 border border-pink-200 rounded-2xl px-4 py-2.5 shadow-sm relative">
                <div className="text-xs font-black text-slate-800 leading-tight">
                  話して、<br />
                  <span className="text-rose-500">もっと上手になろう！</span>
                </div>
                {/* Speech Bubble Arrow */}
                <div className="absolute right-[-7px] top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-t border-r border-pink-200 rotate-45"></div>
              </div>

              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-white shadow-md bg-pink-100 flex-shrink-0">
                <img
                  src={animeGirlPointingImg}
                  alt="Anime Student Cheering"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* LEVEL TABS & QUICK CONTROLS BAR */}
        {/* ============================================================ */}
        <div className="max-w-[1550px] mx-auto px-4 md:px-8 mt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">

            {/* Level Selector Pills */}
            <div className="flex items-center gap-2 overflow-x-auto">
              {['N5', 'N4', 'N3', 'N2', 'N1'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleLevelChange(lvl)}
                  title={LEVEL_META[lvl]?.desc}
                  className={`px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${selectedLevel === lvl
                    ? 'bg-rose-500 text-white shadow-sm font-black'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            {/* Right Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveSessionToDb}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all cursor-pointer shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Nilai Sesi ({sessionScores.length})</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await fetch('/api/lms_academic.php?action=kaiwa_sessions');
                    const json = await res.json();
                    const rows = json?.status === 'success' && Array.isArray(json.data) ? json.data : [];
                    const html = rows.length > 0
                      ? `<div class="text-left text-xs space-y-2 mt-3 max-h-72 overflow-y-auto">${rows.slice(0, 8).map(r => `
                          <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <div class="flex justify-between font-bold text-slate-800">
                              <span>${r.scenario_title || 'Sesi Latihan Kaiwa'}</span>
                              <span class="text-rose-600">${r.score_overall || '-'} / 5.0</span>
                            </div>
                            <p class="text-slate-500 mt-1">${r.ai_feedback_summary || ''}</p>
                          </div>`).join('')}</div>`
                      : `<p class="text-xs text-slate-500 mt-2">Belum ada sesi Kaiwa yang tersimpan di database. Mulai percakapan lalu klik "Simpan Nilai Sesi".</p>`;
                    Swal.fire({
                      title: 'Riwayat Percakapan Kaiwa',
                      html,
                      icon: 'info',
                      confirmButtonText: 'Tutup',
                      confirmButtonColor: '#f43f5e'
                    });
                  } catch (err) {
                    void err;
                    Swal.fire('Gagal Memuat', 'Tidak dapat mengambil riwayat sesi.', 'error');
                  }
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-all cursor-pointer"
              >
                <History className="w-4 h-4 text-slate-500" />
                <span>Riwayat Percakapan</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  Swal.fire({
                    title: 'Pengaturan AI Tutor',
                    html: `
                      <div class="text-left text-xs space-y-3 mt-3">
                        <label class="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" id="swal-romaji" ${showRomaji ? 'checked' : ''} class="rounded" />
                          <span>Tampilkan Romaji (Pelafalan Latin)</span>
                        </label>
                        <label class="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" id="swal-trans" ${showTranslation ? 'checked' : ''} class="rounded" />
                          <span>Tampilkan Terjemahan Bahasa Indonesia</span>
                        </label>
                        <div>
                          <label class="block font-bold mb-1">Kecepatan Suara Sensei:</label>
                          <select id="swal-rate" class="w-full p-2 border rounded-xl">
                            <option value="0.8" ${speechRate === 0.8 ? 'selected' : ''}>0.8x (Lambat / Belajar)</option>
                            <option value="0.9" ${speechRate === 0.9 ? 'selected' : ''}>0.9x (Standar Edukasi)</option>
                            <option value="1.0" ${speechRate >= 1.0 ? 'selected' : ''}>1.0x (Kecepatan Asli Penutur)</option>
                          </select>
                        </div>
                      </div>
                    `,
                    showCancelButton: true,
                    confirmButtonText: 'Simpan',
                    confirmButtonColor: '#f43f5e'
                  }).then((res) => {
                    if (res.isConfirmed) {
                      const nextRomaji = Boolean(document.getElementById('swal-romaji')?.checked);
                      const nextTrans = Boolean(document.getElementById('swal-trans')?.checked);
                      const rate = parseFloat(document.getElementById('swal-rate')?.value || '0.9');
                      setShowRomaji(nextRomaji);
                      setShowTranslation(nextTrans);
                      setSpeechRate(rate);
                      Swal.fire('Tersimpan', 'Pengaturan tampilan & suara AI diperbarui', 'success');
                    }
                  });
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-all cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-500" />
                <span>Pengaturan AI</span>
              </button>
            </div>

          </div>
        </div>

        {/* ============================================================ */}
        {/* MAIN BODY: 2-COLUMN WORKSPACE */}
        {/* ============================================================ */}
        <div className="max-w-[1550px] mx-auto px-4 md:px-8 mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

            {/* ---------------- LEFT/CENTER: AI SENSEI & CHAT AREA (8 COLS) ---------------- */}
            <div className="lg:col-span-8 xl:col-span-8 space-y-6">

              {/* Main Chat Workspace Card */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col md:flex-row">

                {/* AI Sensei Portrait Panel (Left) */}
                <div className="md:w-72 lg:w-80 relative flex-shrink-0 bg-slate-900 overflow-hidden min-h-[380px] md:min-h-[580px]">
                  <img
                    src={aiSenseiImg}
                    alt="AI Sensei Japanese Tutor"
                    className="w-full h-full object-cover object-top"
                  />
                  {/* Subtle Gradient Shadow */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>

                  {/* Floating AI Sensei Status Card */}
                  <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-white/60 shadow-lg">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <span className="font-extrabold text-xs text-slate-900">AI Sensei</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        {isSpeaking ? 'Berbicara...' : engineMode === 'ai_live' ? 'LLM Live' : engineMode === 'contextual_fallback' ? 'Kontekstual' : 'Online'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug font-medium">
                      Level {selectedLevel} • Topik: {topics.find(t => t.id === selectedTopic)?.name || 'Perkenalan'}
                    </p>
                  </div>
                </div>

                {/* Chat & Voice Controls Panel (Right) */}
                <div className="flex-1 flex flex-col justify-between bg-slate-50/40 p-5 md:p-6 border-t md:border-t-0 md:border-l border-slate-100">

                  {/* Chat Messages Log */}
                  <div ref={chatScrollRef} className="space-y-4 max-h-[460px] overflow-y-auto pr-2">
                    {messages.map((msg) => {
                      const isSensei = msg.sender === 'sensei';

                      return (
                        <div
                          key={msg.id}
                          className={`flex items-start gap-3 ${isSensei ? 'justify-start' : 'justify-end'}`}
                        >
                          {/* Sensei Avatar */}
                          {isSensei && (
                            <div className="w-8 h-8 rounded-full overflow-hidden border border-slate-200 flex-shrink-0 bg-white shadow-2xs">
                              <img src={aiSenseiImg} alt="Sensei" className="w-full h-full object-cover" />
                            </div>
                          )}

                          {/* Message Bubble */}
                          <div
                            className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 shadow-2xs relative ${isSensei
                              ? 'bg-white border border-slate-200/90 text-slate-800'
                              : 'bg-blue-50 border border-blue-200 text-slate-900 ml-auto'
                              }`}
                          >
                            {/* Japanese Main Text */}
                            <div className="text-sm md:text-base font-bold text-slate-900 leading-relaxed font-sans">
                              {msg.jp}
                            </div>

                            {/* Romaji Subtitle */}
                            {showRomaji && msg.romaji && (
                              <div className="text-xs text-blue-600 font-medium mt-1 font-mono">
                                {msg.romaji}
                              </div>
                            )}

                            {/* Indonesian Subtitle */}
                            {showTranslation && msg.translation && (
                              <div className="text-xs text-slate-500 mt-1">
                                {msg.translation}
                              </div>
                            )}

                            {/* Koreksi Grammar dari Sensei */}
                            {isSensei && msg.correction && (
                              <div className="mt-2 p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-medium">
                                <span className="font-bold">Catatan Sensei:</span> {msg.correction}
                              </div>
                            )}

                            {/* Audio Speaker Icon Button */}
                            <button
                              onClick={() => speakJapanese(msg.jp)}
                              className="absolute top-3.5 right-3 p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                              title="Dengarkan pelafalan"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Student Avatar */}
                          {!isSensei && (
                            <div className="w-8 h-8 rounded-full overflow-hidden border border-blue-200 flex-shrink-0 bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600 shadow-2xs">
                              RA
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {isSending && (
                      <div className="flex items-center gap-2.5 text-xs text-slate-500 pl-10">
                        <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                        <span>AI Sensei sedang menyusun balasan ({selectedLevel})...</span>
                      </div>
                    )}
                  </div>

                  {/* Centered Voice Controls & Microphone */}
                  <div className="pt-6 border-t border-slate-200/80 mt-6 flex flex-col items-center">
                    <div className="flex items-center justify-center gap-6">

                      {/* Dengarkan Button */}
                      <button
                        onClick={() => {
                          const lastSenseiMsg = [...messages].reverse().find(m => m.sender === 'sensei');
                          if (lastSenseiMsg) speakJapanese(lastSenseiMsg.jp);
                        }}
                        className="flex flex-col items-center gap-1 group cursor-pointer"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all shadow-xs">
                          <Volume2 className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 group-hover:text-blue-600">
                          Dengarkan
                        </span>
                      </button>

                      {/* Main Mic Button (Glowing Pink Pulse) */}
                      <div className="flex flex-col items-center gap-2">
                        <button
                          onClick={toggleListening}
                          className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg active:scale-95 ${isListening
                            ? 'bg-rose-600 text-white ring-4 ring-rose-300 animate-pulse shadow-rose-500/40'
                            : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/30'
                            }`}
                        >
                          {isListening ? (
                            <MicOff className="w-7 h-7 stroke-[2.5]" />
                          ) : (
                            <Mic className="w-7 h-7 stroke-[2.5]" />
                          )}
                        </button>
                        <span className="text-[11px] font-bold text-slate-500">
                          {isListening ? 'Sedang mendengarkan...' : 'Klik untuk mulai berbicara'}
                        </span>
                      </div>

                      {/* Hentikan Button */}
                      <button
                        onClick={stopAllAudio}
                        className="flex flex-col items-center gap-1 group cursor-pointer"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center group-hover:bg-rose-600 group-hover:text-white transition-all shadow-xs">
                          <Square className="w-4 h-4 fill-current" />
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 group-hover:text-rose-600">
                          Hentikan
                        </span>
                      </button>

                    </div>

                    {/* Optional Fallback Text Input */}
                    <div className="w-full mt-4 flex items-center gap-2">
                      <input
                        type="text"
                        disabled={isSending}
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && textInput.trim() && !isSending) {
                            handleStudentResponse(textInput);
                            setTextInput('');
                          }
                        }}
                        placeholder="Atau ketik kalimat bahasa Jepang / Romaji di sini..."
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 outline-none focus:border-rose-400 shadow-2xs disabled:opacity-60"
                      />
                      <button
                        type="button"
                        disabled={isSending || !textInput.trim()}
                        onClick={() => {
                          if (textInput.trim() && !isSending) {
                            handleStudentResponse(textInput);
                            setTextInput('');
                          }
                        }}
                        className="p-2.5 bg-rose-500 hover:bg-rose-600 disabled:bg-slate-300 text-white rounded-xl shadow-xs transition-all cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>

                  </div>

                </div>

              </div>

              {/* Tips Latihan Kaiwa Card */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
                <h4 className="text-sm font-extrabold text-slate-800 mb-3 flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 fill-amber-400" />
                  <span>Tips Latihan Kaiwa</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <span>Gunakan kalimat sederhana terlebih dahulu.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <span>Jangan takut salah, AI akan membantu.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <span>Coba berbicara dengan suara yang jelas.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <span>Latih secara rutin untuk hasil maksimal.</span>
                  </div>
                </div>
              </div>

            </div>

            {/* ---------------- RIGHT SIDEBAR (4 COLS) ---------------- */}
            <div className="lg:col-span-4 xl:col-span-4 space-y-6">

              {/* Card 1: Pilih Topik Percakapan */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Pilih Topik Percakapan
                  </h3>
                  <button
                    onClick={() => Swal.fire('Semua Topik Kaiwa', 'Tersedia 20+ topik percakapan situasional', 'info')}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    Lihat Semua &gt;
                  </button>
                </div>

                {/* 8 Topic Tiles (4 cols x 2 rows) */}
                <div className="grid grid-cols-4 gap-2.5">
                  {topics.map((t) => {
                    const isSelected = selectedTopic === t.id;
                    const IconComp = t.icon;

                    return (
                      <button
                        key={t.id}
                        onClick={() => handleTopicChange(t)}
                        className={`p-2.5 rounded-2xl flex flex-col items-center text-center transition-all cursor-pointer ${isSelected
                          ? 'bg-rose-50/80 border-2 border-rose-500 shadow-xs'
                          : 'bg-slate-50/80 border border-slate-200/80 hover:bg-slate-100'
                          }`}
                      >
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-1.5 ${t.color}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-bold text-slate-700 leading-tight">
                          {t.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Card 2: Level dan Progres */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Level dan Progres
                  </h3>
                  <button
                    onClick={() => Swal.fire('Progres Kaiwa', `Target: Menyelesaikan 20 topik level ${selectedLevel} (${LEVEL_META[selectedLevel]?.desc || ''})`, 'info')}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    Lihat Detail &gt;
                  </button>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  {/* Level Box */}
                  <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center font-black text-base flex-shrink-0 shadow-sm">
                    {selectedLevel}
                  </div>

                  {/* Progress details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1.5">
                      <span>{LEVEL_META[selectedLevel]?.label || 'Pemula'}</span>
                      <span className="text-rose-600">{Math.min(100, Math.round((savedSessionsCount / 20) * 100))}%</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-pink-500 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.round((savedSessionsCount / 20) * 100))}%` }}
                      />
                    </div>

                    <div className="text-[11px] font-medium text-slate-400 mt-1">
                      Tersimpan <b className="text-slate-700">{savedSessionsCount}</b> sesi percakapan
                      {avgSessionPillar && (
                        <span className="block text-emerald-600 font-semibold mt-0.5">
                          Skor sesi ini: Grammar {avgSessionPillar.grammar} • Kosakata {avgSessionPillar.vocabulary} • Kelancaran {avgSessionPillar.fluency}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Kosakata Terkait */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Kosakata Terkait
                  </h3>
                  <button
                    onClick={() => Swal.fire('Bank Kosakata Kaiwa', 'Kumpulan kosakata esensial untuk percakapan', 'info')}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    Lihat Semua &gt;
                  </button>
                </div>

                <div className="space-y-2">
                  {currentTopicData.vocab.map((v, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-slate-50/70 border border-slate-200/70 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <button
                          onClick={() => speakJapanese(v.jp)}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                          title="Dengarkan kata"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-bold text-slate-900 text-sm">{v.jp}</span>
                        <span className="text-[11px] text-slate-400 font-mono">({v.romaji})</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-slate-600 truncate">{v.id}</span>
                        <button
                          onClick={() => handleCopy(v.jp)}
                          className="p-1 text-slate-400 hover:text-slate-600 rounded"
                          title="Salin kata"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 4: Contoh Kalimat */}
              <div className="bg-gradient-to-r from-pink-50/80 to-rose-50/50 rounded-3xl border border-pink-100 p-5 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <span className="text-rose-500">📕</span>
                    <span>Contoh Kalimat</span>
                  </h3>
                  <button
                    onClick={() => Swal.fire('Contoh Kalimat', currentTopicData.example.jp, 'info')}
                    className="text-[11px] font-bold text-rose-600 hover:text-rose-700"
                  >
                    Lihat Lainnya &gt;
                  </button>
                </div>

                <div className="p-3 bg-white/90 rounded-2xl border border-pink-200/70 flex items-start gap-3">
                  <button
                    onClick={() => speakJapanese(currentTopicData.example.jp)}
                    className="p-1.5 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 mt-0.5"
                    title="Dengarkan kalimat"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <div>
                    <div className="text-xs font-bold text-slate-900 leading-relaxed font-sans">
                      {currentTopicData.example.jp}
                    </div>
                    <div className="text-[11px] text-blue-600 font-mono mt-0.5">
                      {currentTopicData.example.romaji}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {currentTopicData.example.id}
                    </div>
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>

      </div>
    </Layout>
  );
}
