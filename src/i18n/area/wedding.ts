import type { Locale } from "../config";

type WeddingCopy = {
  title: string;
  plan: string;
  package: string;
  day: string;
  delivery: string;
  ideas: string;
  hint: string;
  share: string;
  selected: string;
  schedule: string;
  preferences: string;
  draft: string;
  difference: string;
  provisional: string;
};

export const weddingCopy: Record<Locale, WeddingCopy> = {
  it: {
    title: "Il vostro matrimonio", plan: "Verso il sì", package: "Il servizio confermato",
    day: "Il giorno delle nozze", delivery: "Foto e film", ideas: "La vostra moodboard",
    hint: "Scegliete gli scatti che vi somigliano. Potete aggiungere un link alla vostra moodboard, la scaletta o le foto a cui tenete di più.",
    share: "Prepara l’email", selected: "Scatti scelti", schedule: "Scaletta e orari",
    preferences: "Ispirazioni, link e preferenze", draft: "Si aprirà una bozza nella vostra app di posta. Nulla viene salvato qui o inviato automaticamente.",
    difference: "Differenza fra il totale e la somma delle rate: {amount}. Non è inclusa nel saldo richiesto.",
    provisional: "orario indicativo",
  },
  en: {
    title: "Your wedding", plan: "Before the wedding", package: "Your confirmed package",
    day: "The wedding day", delivery: "Photography & films", ideas: "Your moodboard",
    hint: "Pick the photographs that feel like you. Add a link to your moodboard, your timeline or a list of the moments you want to remember.",
    share: "Draft an email", selected: "Selected photographs", schedule: "Timeline and timings",
    preferences: "Inspiration, links and preferences", draft: "A draft opens in your email app. Nothing is saved here or sent automatically.",
    difference: "Difference between the total and the instalments: {amount}. This is not included in the outstanding balance.",
    provisional: "provisional time",
  },
  fr: {
    title: "Votre mariage", plan: "Avant le mariage", package: "Votre formule confirmée",
    day: "Le jour du mariage", delivery: "Photos et films", ideas: "Votre planche d’inspiration",
    hint: "Choisissez les photos qui vous ressemblent. Ajoutez un lien, le programme ou les moments à ne pas manquer.",
    share: "Préparer l’e-mail", selected: "Photos choisies", schedule: "Programme et horaires",
    preferences: "Inspirations, liens et préférences", draft: "Un brouillon s’ouvre dans votre messagerie. Rien n’est enregistré ici ni envoyé automatiquement.",
    difference: "Écart entre le total et les versements : {amount}. Cette somme n’est pas incluse dans le solde demandé.",
    provisional: "horaire indicatif",
  },
  de: {
    title: "Eure Hochzeit", plan: "Vor der Hochzeit", package: "Euer gebuchtes Paket",
    day: "Der Hochzeitstag", delivery: "Fotos und Filme", ideas: "Euer Moodboard",
    hint: "Wählt die Bilder, die zu euch passen. Ergänzt Links, den Tagesablauf oder besondere Fotowünsche.",
    share: "E-Mail vorbereiten", selected: "Ausgewählte Fotos", schedule: "Ablauf und Zeiten",
    preferences: "Inspiration, Links und Wünsche", draft: "Ein Entwurf öffnet sich in eurem E-Mail-Programm. Nichts wird hier gespeichert oder automatisch verschickt.",
    difference: "Differenz zwischen Gesamtpreis und Raten: {amount}. Dieser Betrag ist nicht im offenen Saldo enthalten.",
    provisional: "vorläufige Uhrzeit",
  },
  es: {
    title: "Vuestra boda", plan: "Antes de la boda", package: "Servicio confirmado",
    day: "El día de la boda", delivery: "Fotos y vídeos", ideas: "Vuestro tablero de inspiración",
    hint: "Elegid las imágenes que os representan. Añadid enlaces, el programa o los momentos que no pueden faltar.",
    share: "Preparar correo", selected: "Fotos elegidas", schedule: "Programa y horarios",
    preferences: "Inspiración, enlaces y preferencias", draft: "Se abrirá un borrador en vuestra aplicación de correo. Aquí no se guarda ni se envía nada automáticamente.",
    difference: "Diferencia entre el total y las cuotas: {amount}. No se incluye en el saldo pendiente.",
    provisional: "hora orientativa",
  },
  zh: {
    title: "你们的婚礼", plan: "婚礼前的准备", package: "已确认的服务",
    day: "婚礼当天", delivery: "照片和影片", ideas: "你们的灵感板",
    hint: "选择喜欢的照片，添加灵感板链接、当天流程或想要记录的重要时刻。",
    share: "起草邮件", selected: "已选照片", schedule: "当天流程与时间",
    preferences: "灵感、链接与偏好", draft: "草稿将在邮件应用中打开。此处不会保存内容，也不会自动发送。",
    difference: "总价与分期款之差为 {amount}，不计入应付余额。",
    provisional: "暂定时间",
  },
  ru: {
    title: "Ваша свадьба", plan: "До свадьбы", package: "Подтверждённый пакет",
    day: "День свадьбы", delivery: "Фотографии и фильмы", ideas: "Ваш мудборд",
    hint: "Выберите близкие вам кадры. Добавьте ссылки, расписание или список важных моментов.",
    share: "Подготовить письмо", selected: "Выбранные фотографии", schedule: "План дня и время",
    preferences: "Идеи, ссылки и пожелания", draft: "Черновик откроется в почтовом приложении. Здесь ничего не сохраняется и не отправляется автоматически.",
    difference: "Разница между общей суммой и платежами: {amount}. Она не включена в остаток к оплате.",
    provisional: "ориентировочное время",
  },
  ar: {
    title: "حفل زفافكما", plan: "قبل الزفاف", package: "الباقة المؤكدة",
    day: "يوم الزفاف", delivery: "الصور والأفلام", ideas: "لوحة الإلهام",
    hint: "اختارا الصور التي تعبّر عنكما وأضيفا روابط الإلهام أو جدول اليوم أو اللحظات المهمة.",
    share: "إعداد رسالة بريدية", selected: "الصور المختارة", schedule: "الجدول والمواعيد",
    preferences: "الأفكار والروابط والتفضيلات", draft: "ستُفتح مسودة في تطبيق البريد. لا يُحفظ شيء هنا ولا يُرسل تلقائيًا.",
    difference: "الفرق بين المجموع والأقساط: {amount}. هذا المبلغ غير مدرج في الرصيد المطلوب.",
    provisional: "موعد تقريبي",
  },
};
