import type { Locale } from "../copy.ts";

/**
 * 튜터 만들기의 화면 글 — 앱 언어 열넷(rooms/copy.ts처럼 기능의 글을 한 표에). 한 줄이 글 하나, 차례는 ORDER.
 * 버튼과 이름은 명사로(hub/app/DESIGN.md "버튼").
 */
const ORDER = ["ko", "en", "es", "ja", "zh", "vi", "fr", "it", "pt", "ru", "id", "ar", "th", "hi"] as const satisfies readonly Locale[];
type Row = readonly [string, string, string, string, string, string, string, string, string, string, string, string, string, string];

const TEXT = {
  add: ["튜터 추가", "Add tutor", "Añadir tutor", "チューターを追加", "添加导师", "Thêm gia sư", "Ajouter un tuteur", "Aggiungi tutor", "Adicionar tutor", "Добавить собеседника", "Tambah tutor", "إضافة معلّم", "เพิ่มติวเตอร์", "ट्यूटर जोड़ें"],
  type: ["상대 유형", "Type of person", "Tipo de persona", "相手のタイプ", "对方类型", "Kiểu người", "Type de personne", "Tipo di persona", "Tipo de pessoa", "Тип собеседника", "Tipe orang", "نوع الشخص", "ประเภทคู่สนทนา", "व्यक्ति का प्रकार"],
  job: ["내 직업", "My job", "Mi trabajo", "自分の職業", "我的职业", "Nghề của tôi", "Mon métier", "Il mio lavoro", "Meu trabalho", "Моя профессия", "Pekerjaan saya", "مهنتي", "อาชีพของฉัน", "मेरा पेशा"],
  applyJob: ["지원 직무", "Job applied for", "Puesto solicitado", "応募する職種", "应聘职位", "Vị trí ứng tuyển", "Poste visé", "Posizione richiesta", "Vaga pretendida", "Желаемая должность", "Posisi yang dilamar", "الوظيفة المطلوبة", "ตำแหน่งที่สมัคร", "आवेदित पद"],
  jobSearch: ["직업 검색", "Job search", "Buscar trabajo", "職業を検索", "搜索职业", "Tìm nghề", "Recherche de métier", "Cerca lavoro", "Buscar trabalho", "Поиск профессии", "Cari pekerjaan", "بحث عن مهنة", "ค้นหาอาชีพ", "पेशा खोज"],
  who: ["상대", "Person", "Persona", "相手", "对方", "Người đối thoại", "Personne", "Persona", "Pessoa", "Собеседник", "Lawan bicara", "الشخص", "คู่สนทนา", "व्यक्ति"],
  me: ["나", "Me", "Yo", "自分", "我", "Tôi", "Moi", "Io", "Eu", "Я", "Saya", "أنا", "ฉัน", "मैं"],
  traits: ["성격", "Personality", "Personalidad", "性格", "性格", "Tính cách", "Personnalité", "Carattere", "Personalidade", "Характер", "Kepribadian", "الشخصية", "นิสัย", "स्वभाव"],
  manner: ["말투", "Way of speaking", "Forma de hablar", "話し方", "说话方式", "Cách nói chuyện", "Façon de parler", "Modo di parlare", "Jeito de falar", "Манера речи", "Gaya bicara", "أسلوب الكلام", "วิธีพูด", "बोलने का ढंग"],
  voice: ["목소리", "Voice", "Voz", "声", "声音", "Giọng nói", "Voix", "Voce", "Voz", "Голос", "Suara", "الصوت", "เสียง", "आवाज़"],
  mood: ["분위기", "Mood", "Ánimo", "雰囲気", "语气", "Tâm trạng", "Humeur", "Umore", "Clima", "Настроение", "Suasana hati", "المزاج", "อารมณ์", "मिज़ाज"],
  preview: ["미리 듣기", "Preview", "Muestra", "試聴", "试听", "Nghe thử", "Extrait", "Anteprima", "Prévia", "Прослушать", "Pratinjau", "معاينة", "ฟังตัวอย่าง", "नमूना"],
  name: ["이름", "Name", "Nombre", "名前", "名字", "Tên", "Nom", "Nome", "Nome", "Имя", "Nama", "الاسم", "ชื่อ", "नाम"],
  about: ["배경", "Background", "Historia", "背景", "背景", "Tiểu sử", "Parcours", "Storia", "História", "О себе", "Latar belakang", "نبذة", "ภูมิหลัง", "पृष्ठभूमि"],
  random: ["나머지 랜덤 선택", "Random for the rest", "El resto al azar", "残りはランダム", "其余随机", "Ngẫu nhiên phần còn lại", "Le reste au hasard", "Il resto a caso", "O resto aleatório", "Остальное случайно", "Sisanya acak", "الباقي عشوائي", "สุ่มที่เหลือ", "बाकी रैंडम"],
  write: ["직접 입력", "Custom", "Personalizado", "自由入力", "自定义", "Tự nhập", "Personnalisé", "Personalizzato", "Personalizado", "Свой вариант", "Isi sendiri", "إدخال مخصّص", "กำหนดเอง", "ख़ुद लिखें"],
  none: ["선택 안 함", "None", "Ninguno", "選択しない", "不选", "Không chọn", "Aucun", "Nessuno", "Nenhum", "Не выбрано", "Tidak dipilih", "بدون اختيار", "ไม่เลือก", "कोई नहीं"],
  next: ["다음", "Next", "Siguiente", "次へ", "下一步", "Tiếp", "Suivant", "Avanti", "Próximo", "Далее", "Berikutnya", "التالي", "ถัดไป", "आगे"],
  save: ["저장", "Save", "Guardar", "保存", "保存", "Lưu", "Enregistrer", "Salva", "Salvar", "Сохранить", "Simpan", "حفظ", "บันทึก", "सहेजें"],
  back: ["뒤로", "Back", "Atrás", "戻る", "返回", "Quay lại", "Retour", "Indietro", "Voltar", "Назад", "Kembali", "رجوع", "ย้อนกลับ", "वापस"],
  edit: ["수정", "Edit", "Editar", "編集", "修改", "Sửa", "Modifier", "Modifica", "Editar", "Изменить", "Ubah", "تعديل", "แก้ไข", "बदलें"],
  remove: ["삭제", "Delete", "Eliminar", "削除", "删除", "Xóa", "Supprimer", "Elimina", "Excluir", "Удалить", "Hapus", "حذف", "ลบ", "हटाएँ"],
  reset: ["처음 설정", "Original settings", "Ajustes originales", "最初の設定", "恢复初始设置", "Cài đặt ban đầu", "Réglages d'origine", "Impostazioni iniziali", "Ajustes originais", "Исходные настройки", "Pengaturan awal", "الإعدادات الأصلية", "การตั้งค่าเดิม", "मूल सेटिंग"],
  call: ["통화", "Call", "Llamada", "通話", "通话", "Gọi", "Appel", "Chiamata", "Ligação", "Звонок", "Telepon", "مكالمة", "โทร", "कॉल"],
  callOn: ["이어서 통화", "Continue the call", "Seguir la llamada", "続きから通話", "继续通话", "Gọi tiếp", "Reprendre l'appel", "Riprendi la chiamata", "Continuar a ligação", "Продолжить разговор", "Lanjutkan telepon", "متابعة المكالمة", "โทรต่อจากเดิม", "कॉल जारी रखें"],
  callNew: ["새 통화", "New call", "Llamada nueva", "新しい通話", "新通话", "Cuộc gọi mới", "Nouvel appel", "Nuova chiamata", "Nova ligação", "Новый звонок", "Telepon baru", "مكالمة جديدة", "โทรใหม่", "नई कॉल"],
  scenes: ["상황별 통화", "Situations", "Situaciones", "シーン別通話", "情景通话", "Gọi theo tình huống", "Situations", "Situazioni", "Situações", "Ситуации", "Situasi", "مواقف", "สถานการณ์", "स्थितियाँ"],
  place: ["장면", "Scene", "Escena", "場面", "场景", "Bối cảnh", "Scène", "Scena", "Cena", "Сцена", "Adegan", "المشهد", "ฉาก", "दृश्य"],
  goals: ["목표", "Goals", "Objetivos", "目標", "目标", "Mục tiêu", "Objectifs", "Obiettivi", "Objetivos", "Цели", "Tujuan", "الأهداف", "เป้าหมาย", "लक्ष्य"],
  facts: ["주요 내용", "Details", "Detalles", "ポイント", "要点", "Chi tiết", "Détails", "Dettagli", "Detalhes", "Детали", "Rincian", "التفاصيل", "รายละเอียด", "विवरण"],
  twist: ["돌발 상황", "Surprise", "Imprevisto", "ハプニング", "突发情况", "Bất ngờ", "Imprévu", "Imprevisto", "Imprevisto", "Неожиданность", "Kejutan", "مفاجأة", "เหตุไม่คาดคิด", "अचानक मोड़"],
  twistNone: ["없음", "Off", "Sin", "なし", "无", "Không có", "Sans", "Senza", "Sem", "Нет", "Tidak ada", "لا يوجد", "ไม่มี", "नहीं"],
  twistAny: ["랜덤", "Random", "Al azar", "ランダム", "随机", "Ngẫu nhiên", "Au hasard", "A caso", "Aleatório", "Случайно", "Acak", "عشوائي", "สุ่ม", "रैंडम"],
  twist_hard: ["까다로운 상대", "Hard to please", "Persona exigente", "手ごわい相手", "难缠的对方", "Người khó tính", "Personne exigeante", "Persona difficile", "Pessoa exigente", "Трудный собеседник", "Orang yang sulit", "شخص صعب", "คู่สนทนาเรื่องมาก", "मुश्किल व्यक्ति"],
  twist_hurry: ["시간 부족", "Short of time", "Poco tiempo", "時間がない", "时间紧", "Thiếu thời gian", "Peu de temps", "Poco tempo", "Pouco tempo", "Мало времени", "Waktu sempit", "ضيق الوقت", "เวลาน้อย", "समय कम"],
  twist_trouble: ["예상 밖 문제", "Unexpected problem", "Problema inesperado", "想定外の問題", "意外问题", "Sự cố bất ngờ", "Problème inattendu", "Problema inatteso", "Problema inesperado", "Внезапная проблема", "Masalah tak terduga", "مشكلة غير متوقعة", "ปัญหาที่ไม่คาดคิด", "अनपेक्षित समस्या"],
  level: ["난이도", "Difficulty", "Dificultad", "難しさ", "难度", "Độ khó", "Difficulté", "Difficoltà", "Dificuldade", "Сложность", "Tingkat kesulitan", "الصعوبة", "ความยาก", "कठिनाई"],
  level_auto: ["자동", "Auto", "Auto", "自動", "自动", "Tự động", "Auto", "Auto", "Auto", "Авто", "Otomatis", "تلقائي", "อัตโนมัติ", "ऑटो"],
  level_easy: ["쉬움", "Easy", "Fácil", "やさしい", "简单", "Dễ", "Facile", "Facile", "Fácil", "Легко", "Mudah", "سهل", "ง่าย", "आसान"],
  level_hard: ["어려움", "Hard", "Difícil", "難しい", "困难", "Khó", "Difficile", "Difficile", "Difícil", "Сложно", "Sulit", "صعب", "ยาก", "कठिन"],
  female: ["여자", "Women", "Mujeres", "女性", "女声", "Nữ", "Femmes", "Donne", "Mulheres", "Женские", "Perempuan", "نساء", "ผู้หญิง", "महिला"],
  male: ["남자", "Men", "Hombres", "男性", "男声", "Nam", "Hommes", "Uomini", "Homens", "Мужские", "Laki-laki", "رجال", "ผู้ชาย", "पुरुष"],
  us: ["미국", "American", "Estadounidense", "アメリカ", "美式", "Mỹ", "Américain", "Americano", "Americano", "Американский", "Amerika", "أمريكي", "อเมริกัน", "अमेरिकी"],
  uk: ["영국", "British", "Británico", "イギリス", "英式", "Anh", "Britannique", "Britannico", "Britânico", "Британский", "Inggris", "بريطاني", "อังกฤษ", "ब्रिटिश"],
  high: ["높음", "High", "Agudo", "高め", "偏高", "Cao", "Aigu", "Acuto", "Agudo", "Высокий", "Tinggi", "عالٍ", "สูง", "ऊँची"],
  low: ["낮음", "Low", "Grave", "低め", "偏低", "Trầm", "Grave", "Grave", "Grave", "Низкий", "Rendah", "منخفض", "ต่ำ", "नीची"],
  refused: ["사용할 수 없는 내용이 있어요.", "Some of this text can't be used.", "Parte del texto no se puede usar.", "使えない内容が含まれています。", "包含无法使用的内容。", "Có nội dung không dùng được.", "Une partie du texte ne peut pas être utilisée.", "Parte del testo non può essere usata.", "Parte do texto não pode ser usada.", "Часть текста использовать нельзя.", "Ada teks yang tidak bisa dipakai.", "يوجد نص لا يمكن استخدامه.", "มีข้อความที่ใช้ไม่ได้", "कुछ टेक्स्ट इस्तेमाल नहीं हो सकता।"],
  offline: ["연결이 안 돼요. 다시 시도해 주세요.", "Couldn't connect. Please try again.", "Sin conexión. Inténtalo de nuevo.", "接続できません。もう一度お試しください。", "无法连接，请重试。", "Không kết nối được. Hãy thử lại.", "Connexion impossible. Réessayez.", "Connessione non riuscita. Riprova.", "Sem conexão. Tente de novo.", "Нет связи. Попробуйте ещё раз.", "Tidak tersambung. Coba lagi.", "تعذّر الاتصال. حاول مرة أخرى.", "เชื่อมต่อไม่ได้ โปรดลองอีกครั้ง", "कनेक्ट नहीं हुआ। फिर कोशिश करें।"],

  type_friend: ["친구·모임", "Friends & groups", "Amigos y grupos", "友だち・集まり", "朋友·聚会", "Bạn bè", "Amis et groupes", "Amici e gruppi", "Amigos e grupos", "Друзья", "Teman & komunitas", "أصدقاء ومجموعات", "เพื่อนและกลุ่ม", "दोस्त और समूह"],
  type_love: ["연인·가족", "Partner & family", "Pareja y familia", "恋人・家族", "恋人·家人", "Người yêu & gia đình", "Couple et famille", "Partner e famiglia", "Par e família", "Пара и семья", "Pasangan & keluarga", "الشريك والعائلة", "คนรักและครอบครัว", "साथी और परिवार"],
  type_near: ["이웃·동네", "Neighborhood", "Vecindario", "近所・街", "邻居·社区", "Hàng xóm", "Quartier", "Quartiere", "Vizinhança", "Соседи и район", "Lingkungan", "الجيران والحي", "เพื่อนบ้านและย่าน", "पड़ोस"],
  type_work: ["직장", "Work", "Trabajo", "職場", "职场", "Nơi làm việc", "Travail", "Lavoro", "Trabalho", "Работа", "Tempat kerja", "العمل", "ที่ทำงาน", "कार्यस्थल"],
  type_client: ["고객·거래처", "Clients", "Clientes", "顧客・取引先", "客户", "Khách hàng & đối tác", "Clients", "Clienti", "Clientes", "Клиенты", "Klien & mitra", "العملاء", "ลูกค้าและคู่ค้า", "ग्राहक"],
  type_interview: ["면접관", "Interviewer", "Entrevistador", "面接官", "面试官", "Người phỏng vấn", "Recruteur", "Intervistatore", "Entrevistador", "Интервьюер", "Pewawancara", "مُجري المقابلة", "ผู้สัมภาษณ์", "साक्षात्कारकर्ता"],
  type_travel: ["여행지", "Travel", "Viajes", "旅行先", "旅途", "Du lịch", "Voyage", "Viaggio", "Viagem", "Поездка", "Perjalanan", "السفر", "ท่องเที่ยว", "यात्रा"],

  trait_talkative: ["말이 많음", "Talkative", "Habla mucho", "おしゃべり", "话多", "Nói nhiều", "Bavard", "Chiacchierone", "Tagarela", "Разговорчивый", "Banyak bicara", "كثير الكلام", "พูดเก่ง", "बातूनी"],
  trait_quiet: ["조용함", "Quiet", "Callado", "静か", "安静", "Ít nói", "Calme", "Silenzioso", "Quieto", "Молчаливый", "Pendiam", "هادئ", "เงียบขรึม", "शांत"],
  trait_funny: ["농담을 잘함", "Likes to joke", "Bromista", "冗談好き", "爱开玩笑", "Hay đùa", "Blagueur", "Scherzoso", "Brincalhão", "Любит шутить", "Suka bercanda", "يحب المزاح", "ชอบเล่นมุก", "मज़ाकिया"],
  trait_honest: ["솔직함", "Honest", "Sincero", "率直", "直率", "Thẳng thắn", "Franc", "Schietto", "Sincero", "Прямой", "Jujur", "صريح", "ตรงไปตรงมา", "साफ़गो"],
  trait_curious: ["호기심이 많음", "Curious", "Curioso", "好奇心旺盛", "好奇", "Tò mò", "Curieux", "Curioso", "Curioso", "Любопытный", "Penasaran", "فضولي", "ช่างสงสัย", "जिज्ञासु"],
  trait_patient: ["참을성이 많음", "Patient", "Paciente", "我慢強い", "有耐心", "Kiên nhẫn", "Patient", "Paziente", "Paciente", "Терпеливый", "Sabar", "صبور", "ใจเย็น", "धैर्यवान"],
  trait_hasty: ["성격이 급함", "Impatient", "Impaciente", "せっかち", "急性子", "Nóng vội", "Impatient", "Impaziente", "Impaciente", "Нетерпеливый", "Tidak sabaran", "عجول", "ใจร้อน", "जल्दबाज़"],
  trait_picky: ["까다로움", "Picky", "Exigente", "気難しい", "挑剔", "Khó tính", "Exigeant", "Esigente", "Exigente", "Придирчивый", "Pemilih", "صعب الإرضاء", "จู้จี้", "नुक्ताचीन"],
  trait_warm: ["다정함", "Warm", "Cariñoso", "優しい", "温柔", "Ấm áp", "Chaleureux", "Affettuoso", "Carinhoso", "Душевный", "Hangat", "ودود", "อบอุ่น", "स्नेही"],
  trait_careful: ["꼼꼼함", "Thorough", "Detallista", "几帳面", "细心", "Tỉ mỉ", "Minutieux", "Meticoloso", "Detalhista", "Дотошный", "Teliti", "دقيق", "ละเอียด", "बारीकी वाला"],
  trait_shy: ["수줍음", "Shy", "Tímido", "恥ずかしがり", "害羞", "Nhút nhát", "Timide", "Timido", "Tímido", "Застенчивый", "Pemalu", "خجول", "ขี้อาย", "शर्मीला"],
  trait_confident: ["자신감이 넘침", "Confident", "Seguro de sí", "自信家", "自信", "Tự tin", "Sûr de soi", "Sicuro di sé", "Confiante", "Уверенный", "Percaya diri", "واثق", "มั่นใจ", "आत्मविश्वासी"],

  manner_kind: ["친절함", "Friendly", "Amable", "親切", "亲切", "Thân thiện", "Aimable", "Gentile", "Gentil", "Дружелюбно", "Ramah", "لطيف", "เป็นมิตร", "मिलनसार"],
  manner_blunt: ["무뚝뚝함", "Blunt", "Seco", "ぶっきらぼう", "冷淡", "Cộc lốc", "Sec", "Brusco", "Seco", "Сухо", "Ketus", "جاف", "ห้วน", "रूखा"],
  manner_formal: ["정중하고 사무적임", "Polite, businesslike", "Formal", "丁寧で事務的", "礼貌而公事化", "Lịch sự, công việc", "Poli et formel", "Formale", "Formal", "Вежливо-деловой", "Sopan dan formal", "رسمي ومهذب", "สุภาพเป็นทางการ", "विनम्र, औपचारिक"],
  mood_happy: ["발랄함", "Cheerful", "Alegre", "明るい", "活泼", "Vui tươi", "Enjoué", "Allegro", "Animado", "Весело", "Ceria", "مرح", "ร่าเริง", "ख़ुशमिज़ाज"],
  mood_calm: ["차분함", "Calm", "Tranquilo", "落ち着き", "沉稳", "Điềm tĩnh", "Posé", "Calmo", "Calmo", "Спокойно", "Tenang", "هادئ", "สงบ", "शांत"],
  mood_cross: ["짜증 섞임", "Irritated", "Irritado", "いらいら", "不耐烦", "Bực bội", "Agacé", "Irritato", "Irritado", "Раздражённо", "Kesal", "منزعج", "หงุดหงิด", "चिढ़ा हुआ"],
} as const satisfies Record<string, Row>;

/** 한국어 앱 밖의 상대 고르기 — 한국어는 직업까지 맞춘 목록(public/tutors/ko.json). */
export const PEOPLE = {
  friend: [
    ["오래된 친구", "Old friend", "Viejo amigo", "昔からの友だち", "老朋友", "Bạn cũ", "Vieil ami", "Vecchio amico", "Velho amigo", "Старый друг", "Teman lama", "صديق قديم", "เพื่อนเก่า", "पुराना दोस्त"],
    ["언어 교환 상대", "Language exchange partner", "Compañero de intercambio", "言語交換の相手", "语言交换伙伴", "Bạn trao đổi ngôn ngữ", "Partenaire d'échange", "Partner di scambio", "Parceiro de intercâmbio", "Партнёр по обмену", "Mitra tukar bahasa", "شريك تبادل لغوي", "เพื่อนแลกเปลี่ยนภาษา", "भाषा साथी"],
    ["모임 회원", "Club member", "Miembro del club", "サークルの仲間", "社团成员", "Thành viên câu lạc bộ", "Membre du club", "Membro del club", "Membro do clube", "Участник клуба", "Anggota klub", "عضو في النادي", "สมาชิกชมรม", "क्लब सदस्य"],
    ["파티에서 만난 사람", "Someone from a party", "Alguien de una fiesta", "パーティーで会った人", "聚会上认识的人", "Người gặp ở bữa tiệc", "Rencontre de soirée", "Persona conosciuta a una festa", "Alguém de uma festa", "Знакомый с вечеринки", "Kenalan di pesta", "شخص من حفلة", "คนที่เจอในงานปาร์ตี้", "पार्टी में मिला व्यक्ति"],
  ],
  love: [
    ["연인", "Partner", "Pareja", "恋人", "恋人", "Người yêu", "Partenaire", "Partner", "Namorado(a)", "Партнёр", "Pasangan", "الشريك", "คนรัก", "साथी"],
    ["소개받은 사람", "Blind date", "Cita a ciegas", "紹介された相手", "相亲对象", "Người được giới thiệu", "Rendez-vous arrangé", "Appuntamento al buio", "Encontro às cegas", "Свидание вслепую", "Kenalan yang dijodohkan", "موعد تعارف", "คนที่เพื่อนแนะนำ", "ब्लाइंड डेट"],
    ["배우자", "Spouse", "Cónyuge", "配偶者", "配偶", "Vợ/chồng", "Conjoint", "Coniuge", "Cônjuge", "Супруг(а)", "Suami/istri", "الزوج/الزوجة", "คู่สมรส", "जीवनसाथी"],
    ["형제자매", "Sibling", "Hermano(a)", "兄弟姉妹", "兄弟姐妹", "Anh chị em", "Frère ou sœur", "Fratello/sorella", "Irmão(ã)", "Брат или сестра", "Saudara", "أخ/أخت", "พี่น้อง", "भाई-बहन"],
  ],
  near: [
    ["옆집 사람", "Next-door neighbor", "Vecino de al lado", "隣の人", "隔壁邻居", "Hàng xóm sát vách", "Voisin d'à côté", "Vicino di casa", "Vizinho do lado", "Сосед", "Tetangga sebelah", "الجار", "เพื่อนบ้านข้างห้อง", "पड़ोसी"],
    ["집주인", "Landlord", "Casero", "大家さん", "房东", "Chủ nhà", "Propriétaire", "Padrone di casa", "Proprietário", "Хозяин квартиры", "Pemilik rumah", "مالك المنزل", "เจ้าของบ้าน", "मकान मालिक"],
    ["의사", "Doctor", "Médico", "医師", "医生", "Bác sĩ", "Médecin", "Medico", "Médico", "Врач", "Dokter", "طبيب", "หมอ", "डॉक्टर"],
    ["가게 직원", "Shop assistant", "Dependiente", "店員", "店员", "Nhân viên cửa hàng", "Vendeur", "Commesso", "Vendedor", "Продавец", "Pegawai toko", "بائع", "พนักงานร้าน", "दुकान कर्मचारी"],
    ["선생님", "Teacher", "Profesor", "先生", "老师", "Giáo viên", "Professeur", "Insegnante", "Professor", "Учитель", "Guru", "معلّم", "ครู", "शिक्षक"],
  ],
  work: [
    ["상사", "Boss", "Jefe", "上司", "上司", "Sếp", "Supérieur", "Capo", "Chefe", "Начальник", "Atasan", "المدير", "หัวหน้า", "बॉस"],
    ["동료", "Coworker", "Compañero", "同僚", "同事", "Đồng nghiệp", "Collègue", "Collega", "Colega", "Коллега", "Rekan kerja", "زميل", "เพื่อนร่วมงาน", "सहकर्मी"],
    ["새로 온 동료", "New coworker", "Compañero nuevo", "新しい同僚", "新同事", "Đồng nghiệp mới", "Nouveau collègue", "Nuovo collega", "Colega novo", "Новый коллега", "Rekan baru", "زميل جديد", "เพื่อนร่วมงานใหม่", "नया सहकर्मी"],
    ["인사 담당자", "HR manager", "Responsable de RR. HH.", "人事担当", "人事负责人", "Phụ trách nhân sự", "Responsable RH", "Responsabile HR", "Gerente de RH", "Кадровик", "Staf HRD", "مسؤول الموارد البشرية", "ฝ่ายบุคคล", "एचआर प्रबंधक"],
  ],
  client: [
    ["새 고객", "New client", "Cliente nuevo", "新しい顧客", "新客户", "Khách hàng mới", "Nouveau client", "Nuovo cliente", "Cliente novo", "Новый клиент", "Klien baru", "عميل جديد", "ลูกค้าใหม่", "नया ग्राहक"],
    ["오래된 고객", "Regular client", "Cliente habitual", "長年の顧客", "老客户", "Khách quen", "Client fidèle", "Cliente abituale", "Cliente antigo", "Постоянный клиент", "Klien lama", "عميل دائم", "ลูกค้าประจำ", "पुराना ग्राहक"],
    ["거래처 담당자", "Contact at a partner company", "Contacto de otra empresa", "取引先の担当者", "合作方负责人", "Người phụ trách bên đối tác", "Contact chez un partenaire", "Referente di un partner", "Contato de um parceiro", "Менеджер партнёра", "Perwakilan mitra", "مسؤول لدى شريك", "ผู้ติดต่อฝ่ายคู่ค้า", "साझेदार कंपनी का संपर्क"],
    ["투자자", "Investor", "Inversor", "投資家", "投资人", "Nhà đầu tư", "Investisseur", "Investitore", "Investidor", "Инвестор", "Investor", "مستثمر", "นักลงทุน", "निवेशक"],
  ],
  interview: [["면접관", "Interviewer", "Entrevistador", "面接官", "面试官", "Người phỏng vấn", "Recruteur", "Intervistatore", "Entrevistador", "Интервьюер", "Pewawancara", "مُجري المقابلة", "ผู้สัมภาษณ์", "साक्षात्कारकर्ता"]],
  travel: [
    ["호텔 직원", "Hotel receptionist", "Recepcionista del hotel", "ホテルのスタッフ", "酒店前台", "Lễ tân khách sạn", "Réceptionniste d'hôtel", "Receptionist", "Recepcionista do hotel", "Администратор отеля", "Resepsionis hotel", "موظف الفندق", "พนักงานโรงแรม", "होटल रिसेप्शनिस्ट"],
    ["택시 기사", "Taxi driver", "Taxista", "タクシー運転手", "出租车司机", "Tài xế taxi", "Chauffeur de taxi", "Tassista", "Taxista", "Таксист", "Sopir taksi", "سائق أجرة", "คนขับแท็กซี่", "टैक्सी चालक"],
    ["공항 직원", "Airport staff", "Personal del aeropuerto", "空港スタッフ", "机场工作人员", "Nhân viên sân bay", "Agent d'aéroport", "Addetto dell'aeroporto", "Funcionário do aeroporto", "Сотрудник аэропорта", "Petugas bandara", "موظف المطار", "เจ้าหน้าที่สนามบิน", "हवाई अड्डा कर्मचारी"],
    ["식당 직원", "Restaurant server", "Camarero", "レストランの店員", "餐厅服务员", "Nhân viên nhà hàng", "Serveur", "Cameriere", "Garçom", "Официант", "Pelayan restoran", "نادل", "พนักงานร้านอาหาร", "रेस्तराँ वेटर"],
    ["다른 여행객", "Fellow traveler", "Otro viajero", "ほかの旅行者", "其他旅客", "Khách du lịch khác", "Autre voyageur", "Altro viaggiatore", "Outro viajante", "Попутчик", "Sesama turis", "مسافر آخر", "นักท่องเที่ยวคนอื่น", "अन्य यात्री"],
  ],
} as const satisfies Record<string, readonly Row[]>;

export type TutorTextKey = keyof typeof TEXT;
export type TutorCopy = Record<TutorTextKey, string>;

const at = (locale: string) => Math.max(0, (ORDER as readonly string[]).indexOf(locale) < 0 ? 1 : (ORDER as readonly string[]).indexOf(locale));

export function tutorCopy(locale: string): TutorCopy {
  const column = at(locale);
  return Object.fromEntries(Object.entries(TEXT).map(([key, row]) => [key, row[column]])) as TutorCopy;
}

export function peopleFor(type: string, locale: string): string[] {
  const column = at(locale);
  return Object.hasOwn(PEOPLE, type) ? PEOPLE[type as keyof typeof PEOPLE].map((row) => row[column]!) : [];
}
