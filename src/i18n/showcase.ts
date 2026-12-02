import { defaultLocale, isLocale, type Locale } from "./config";

export type ShowcaseMessages = {
  metaTitle: string;
  eyebrow: string;
  title: string;
  intro: string;
  confidentialNote: string;
  filmsEyebrow: string;
  filmsTitle: string;
  filmsIntro: string;
  watchFilm: string;
  loadingFilm: string;
  filmError: string;
  retry: string;
  photosEyebrow: string;
  photosTitle: string;
  photosIntro: string;
  photosCount: string;
  openPhoto: string;
  ctaEyebrow: string;
  ctaTitle: string;
  ctaText: string;
  ctaContact: string;
  ctaWhatsapp: string;
  whatsappMessage: string;
};

const messages: Record<Locale, ShowcaseMessages> = {
  it: {
    metaTitle: "Selezione privata — Matrimoni",
    eyebrow: "Selezione privata",
    title: "Matrimoni — Film & Reportage",
    intro:
      "Una selezione riservata di film completi e reportage di matrimonio, condivisa solo su invito nel rispetto della privacy delle coppie.",
    confidentialNote: "Pagina privata non indicizzata — ti chiedo gentilmente di non condividerne il link pubblicamente.",
    filmsEyebrow: "01 — Film completi",
    filmsTitle: "Wedding Film",
    filmsIntro: "I video si caricano solo quando premi play. Premi su un film per guardarlo a schermo intero con audio.",
    watchFilm: "Guarda il film",
    loadingFilm: "Carico il film…",
    filmError: "Il video non è partito. Riprova tra un momento.",
    retry: "Riprova",
    photosEyebrow: "02 — Reportage fotografico",
    photosTitle: "Justine & Riccardo",
    photosIntro: "Una selezione dal racconto fotografico della giornata. Clicca su una foto per vederla a schermo intero.",
    photosCount: "{n} fotografie",
    openPhoto: "Apri fotografia {n}",
    ctaEyebrow: "Il tuo matrimonio",
    ctaTitle: "Raccontami la tua data",
    ctaText: "Se questo modo di raccontare rispecchia quello che cerchi, scrivimi data e luogo: ti rispondo io direttamente.",
    ctaContact: "Scrivimi",
    ctaWhatsapp: "Scrivimi su WhatsApp",
    whatsappMessage: "Ciao Mauro, ho visto la selezione privata matrimoni e vorrei informazioni per la nostra data.",
  },
  en: {
    metaTitle: "Private Selection — Weddings",
    eyebrow: "Private Selection",
    title: "Weddings — Films & Reportage",
    intro:
      "A private selection of full wedding films and photo reportage, shared by invitation only out of respect for our couples' privacy.",
    confidentialNote: "Private, unlisted page — please do not share this link publicly.",
    filmsEyebrow: "01 — Full Films",
    filmsTitle: "Wedding Films",
    filmsIntro: "Videos only load when you press play. Select a film to watch full-screen with sound.",
    watchFilm: "Watch film",
    loadingFilm: "Loading film…",
    filmError: "The video did not start. Please try again shortly.",
    retry: "Try again",
    photosEyebrow: "02 — Photo Reportage",
    photosTitle: "Justine & Riccardo",
    photosIntro: "A curated selection from the wedding day story. Click any photograph to view full-screen.",
    photosCount: "{n} photographs",
    openPhoto: "Open photograph {n}",
    ctaEyebrow: "Your wedding",
    ctaTitle: "Tell me about your date",
    ctaText: "If this storytelling feels right for you, send me your date and venue — I reply personally.",
    ctaContact: "Get in touch",
    ctaWhatsapp: "Message on WhatsApp",
    whatsappMessage: "Hi Mauro, I saw your private wedding selection and would love to ask about availability for our date.",
  },
  de: {
    metaTitle: "Private Auswahl — Hochzeiten",
    eyebrow: "Private Auswahl",
    title: "Hochzeiten — Filme & Reportage",
    intro:
      "Eine vertrauliche Auswahl vollständiger Hochzeitsfilme und Reportagen, die aus Respekt vor der Privatsphäre der Paare nur auf Einladung geteilt wird.",
    confidentialNote: "Private, nicht gelistete Seite — bitte teilen Sie diesen Link nicht öffentlich.",
    filmsEyebrow: "01 — Vollständige Filme",
    filmsTitle: "Hochzeitsfilme",
    filmsIntro: "Die Videos werden erst geladen, wenn Sie auf Play drücken. Klicken Sie auf einen Film für Vollbild mit Ton.",
    watchFilm: "Film ansehen",
    loadingFilm: "Film wird geladen…",
    filmError: "Das Video konnte nicht gestartet werden. Bitte versuchen Sie es gleich erneut.",
    retry: "Erneut versuchen",
    photosEyebrow: "02 — Fotoreportage",
    photosTitle: "Justine & Riccardo",
    photosIntro: "Eine Auswahl der Tagesreportage. Klicken Sie auf ein Foto für die Vollbildansicht.",
    photosCount: "{n} Fotografien",
    openPhoto: "Foto {n} öffnen",
    ctaEyebrow: "Ihre Hochzeit",
    ctaTitle: "Erzählen Sie mir von Ihrem Termin",
    ctaText: "Wenn diese Bildsprache zu Ihnen passt, schreiben Sie mir Datum und Ort — ich antworte persönlich.",
    ctaContact: "Kontakt",
    ctaWhatsapp: "Auf WhatsApp schreiben",
    whatsappMessage: "Hallo Mauro, ich habe deine private Hochzeitsauswahl gesehen und möchte nach eurem Termin fragen.",
  },
  fr: {
    metaTitle: "Sélection privée — Mariages",
    eyebrow: "Sélection privée",
    title: "Mariages — Films & Reportage",
    intro:
      "Une sélection confidentielle de films complets et de reportages de mariage, partagée uniquement sur invitation par respect pour la vie privée des couples.",
    confidentialNote: "Page privée non indexée — merci de ne pas partager ce lien publiquement.",
    filmsEyebrow: "01 — Films complets",
    filmsTitle: "Films de mariage",
    filmsIntro: "Les vidéos ne se chargent que lorsque vous appuyez sur lecture. Cliquez sur un film pour le voir en plein écran avec le son.",
    watchFilm: "Voir le film",
    loadingFilm: "Chargement du film…",
    filmError: "La vidéo n'a pas démarré. Réessayez dans un instant.",
    retry: "Réessayer",
    photosEyebrow: "02 — Reportage photo",
    photosTitle: "Justine & Riccardo",
    photosIntro: "Une sélection du reportage de la journée. Cliquez sur une photo pour l'afficher en plein écran.",
    photosCount: "{n} photographies",
    openPhoto: "Ouvrir la photo {n}",
    ctaEyebrow: "Votre mariage",
    ctaTitle: "Parlez-moi de votre date",
    ctaText: "Si cette approche correspond à ce que vous cherchez, écrivez-moi votre date et le lieu — je vous réponds personnellement.",
    ctaContact: "Me contacter",
    ctaWhatsapp: "Écrire sur WhatsApp",
    whatsappMessage: "Bonjour Mauro, j'ai vu votre sélection privée mariage et j'aimerais me renseigner pour notre date.",
  },
  es: {
    metaTitle: "Selección privada — Bodas",
    eyebrow: "Selección privada",
    title: "Bodas — Películas y Reportaje",
    intro:
      "Una selección confidencial de películas completas y reportajes de boda, compartida solo por invitación por respeto a la privacidad de las parejas.",
    confidentialNote: "Página privada no indexada — por favor, no compartas este enlace públicamente.",
    filmsEyebrow: "01 — Películas completas",
    filmsTitle: "Películas de boda",
    filmsIntro: "Los vídeos solo se cargan cuando pulsas reproducir. Haz clic en una película para verla en pantalla completa con sonido.",
    watchFilm: "Ver película",
    loadingFilm: "Cargando película…",
    filmError: "El vídeo no ha arrancado. Inténtalo de nuevo en un momento.",
    retry: "Reintentar",
    photosEyebrow: "02 — Reportaje fotográfico",
    photosTitle: "Justine & Riccardo",
    photosIntro: "Una selección de la historia del día. Haz clic en cualquier foto para verla en pantalla completa.",
    photosCount: "{n} fotografías",
    openPhoto: "Abrir fotografía {n}",
    ctaEyebrow: "Tu boda",
    ctaTitle: "Cuéntame vuestra fecha",
    ctaText: "Si esta manera de contar historias encaja con lo que buscáis, escríbeme fecha y lugar — respondo personalmente.",
    ctaContact: "Contacto",
    ctaWhatsapp: "Escribir por WhatsApp",
    whatsappMessage: "Hola Mauro, he visto tu selección privada de bodas y me gustaría consultar disponibilidad para nuestra fecha.",
  },
  zh: {
    metaTitle: "私密精选 — 婚礼作品",
    eyebrow: "私密精选",
    title: "婚礼 — 完整影片与纪实摄影",
    intro: "出于对新人隐私的尊重，本页收录的完整婚礼影片与摄影纪实仅通过私密链接分享。",
    confidentialNote: "私密页面，不被搜索引擎收录 — 请勿公开转发此链接。",
    filmsEyebrow: "01 — 完整影片",
    filmsTitle: "婚礼影片",
    filmsIntro: "视频仅在您点击播放时加载。点击任意影片即可全屏有声观看。",
    watchFilm: "观看影片",
    loadingFilm: "正在加载影片…",
    filmError: "视频未能开始播放，请稍后重试。",
    retry: "重试",
    photosEyebrow: "02 — 婚礼纪实摄影",
    photosTitle: "Justine & Riccardo",
    photosIntro: "婚礼当日精选照片，点击任意照片可全屏查看。",
    photosCount: "{n} 张照片",
    openPhoto: "打开第 {n} 张照片",
    ctaEyebrow: "您的婚礼",
    ctaTitle: "告诉我您的日期",
    ctaText: "如果这种叙事风格符合您的期待，欢迎发送日期和地点，我会亲自回复。",
    ctaContact: "联系我",
    ctaWhatsapp: "通过 WhatsApp 联系",
    whatsappMessage: "你好 Mauro，我看了您的婚礼私密精选作品，想咨询一下我们的婚期档期。",
  },
  ru: {
    metaTitle: "Закрытая подборка — Свадьбы",
    eyebrow: "Закрытая подборка",
    title: "Свадьбы — Фильмы и репортаж",
    intro:
      "Закрытая подборка полных свадебных фильмов и фоторепортажа, доступная только по ссылке из уважения к приватности пар.",
    confidentialNote: "Закрытая страница, не индексируется — пожалуйста, не делитесь ссылкой публично.",
    filmsEyebrow: "01 — Полные фильмы",
    filmsTitle: "Свадебные фильмы",
    filmsIntro: "Видео загружается только после нажатия «Смотреть». Нажмите на фильм для просмотра на весь экран со звуком.",
    watchFilm: "Смотреть фильм",
    loadingFilm: "Загружаю фильм…",
    filmError: "Видео не запустилось. Попробуйте чуть позже.",
    retry: "Повторить",
    photosEyebrow: "02 — Фоторепортаж",
    photosTitle: "Justine & Riccardo",
    photosIntro: "Избранные кадры свадебного дня. Нажмите на фотографию, чтобы открыть её на весь экран.",
    photosCount: "{n} фотографий",
    openPhoto: "Открыть фото {n}",
    ctaEyebrow: "Ваша свадьба",
    ctaTitle: "Расскажите о вашей дате",
    ctaText: "Если вам близок такой стиль съёмки, напишите дату и место — я отвечу лично.",
    ctaContact: "Связаться",
    ctaWhatsapp: "Написать в WhatsApp",
    whatsappMessage: "Здравствуйте, Мауро! Я посмотрел(а) закрытую свадебную подборку и хочу уточнить свободность нашей даты.",
  },
  ar: {
    metaTitle: "مختارات خاصة — حفلات الزفاف",
    eyebrow: "مختارات خاصة",
    title: "حفلات الزفاف — أفلام وتغطية فوتوغرافية",
    intro:
      "مختارات خاصة من أفلام الزفاف الكاملة والتغطية الفوتوغرافية، تُشارك بدعوة فقط احترامًا لخصوصية العرسان.",
    confidentialNote: "صفحة خاصة غير مفهرسة — يرجى عدم مشاركة هذا الرابط علنًا.",
    filmsEyebrow: "01 — الأفلام الكاملة",
    filmsTitle: "أفلام الزفاف",
    filmsIntro: "لا يتم تحميل الفيديو إلا عند الضغط على التشغيل. اضغط على أي فيلم لمشاهدته بملء الشاشة مع الصوت.",
    watchFilm: "مشاهدة الفيلم",
    loadingFilm: "جارٍ تحميل الفيلم…",
    filmError: "تعذّر تشغيل الفيديو. حاول مجددًا بعد قليل.",
    retry: "إعادة المحاولة",
    photosEyebrow: "02 — التغطية الفوتوغرافية",
    photosTitle: "Justine & Riccardo",
    photosIntro: "مجموعة مختارة من صور يوم الزفاف. اضغط على أي صورة لعرضها بملء الشاشة.",
    photosCount: "{n} صورة",
    openPhoto: "فتح الصورة {n}",
    ctaEyebrow: "حفل زفافك",
    ctaTitle: "أخبرني بتاريخ زفافك",
    ctaText: "إذا كان هذا الأسلوب يعكس ما تبحث عنه، أرسل لي التاريخ والمكان وسأرد عليك بنفسي.",
    ctaContact: "تواصل معي",
    ctaWhatsapp: "راسلني على واتساب",
    whatsappMessage: "مرحبًا ماورو، شاهدت المختارات الخاصة لحفلات الزفاف وأرغب في الاستفسار عن التوفر لتاريخ زفافنا.",
  },
};

export function getShowcaseMessages(locale: string): ShowcaseMessages {
  return messages[isLocale(locale) ? locale : defaultLocale];
}
