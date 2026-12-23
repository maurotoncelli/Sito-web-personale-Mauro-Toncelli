import type { Locale } from "../config";

type DeliveryCopy = {
  title: string;
  event: string;
  shoot: string;
  paid: string;
  drive: string;
  folder: string;
  backup: string;
};

export const deliveryCopy: Record<Locale, DeliveryCopy> = {
  it: {
    title: "Consegne", event: "Eventi", shoot: "Giorno dell’evento", paid: "Pagamento saldato",
    drive: "Apri la cartella su Drive",
    folder: "Nella cartella di Google Drive trovi i file da scaricare in alta qualità.",
    backup: "Dopo il download, controlla i file e conservane una seconda copia.",
  },
  en: {
    title: "Deliveries", event: "Events", shoot: "Event day", paid: "Paid in full",
    drive: "Open folder in Drive",
    folder: "Download the high-quality files from the Google Drive folder.",
    backup: "After downloading, check the files and keep a second copy.",
  },
  fr: {
    title: "Livraisons", event: "Événements", shoot: "Jour de l’événement", paid: "Paiement intégral reçu",
    drive: "Ouvrir le dossier Drive",
    folder: "Les fichiers en haute qualité sont à télécharger dans le dossier Google Drive.",
    backup: "Après le téléchargement, vérifiez les fichiers et conservez une deuxième copie.",
  },
  de: {
    title: "Lieferungen", event: "Veranstaltungen", shoot: "Veranstaltungstag", paid: "Vollständig bezahlt",
    drive: "Ordner in Drive öffnen",
    folder: "Im Google Drive-Ordner können Sie die Dateien in hoher Qualität herunterladen.",
    backup: "Prüfen Sie die Dateien nach dem Download und sichern Sie eine zweite Kopie.",
  },
  es: {
    title: "Entregas", event: "Eventos", shoot: "Día del evento", paid: "Pago completado",
    drive: "Abrir carpeta en Drive",
    folder: "En la carpeta de Google Drive puedes descargar los archivos en alta calidad.",
    backup: "Tras la descarga, comprueba los archivos y guarda una segunda copia.",
  },
  ar: {
    title: "التسليمات", event: "الفعاليات", shoot: "يوم الفعالية", paid: "تم السداد بالكامل",
    drive: "فتح المجلد في Drive",
    folder: "يمكنك تنزيل الملفات بجودة عالية من مجلد Google Drive.",
    backup: "بعد التنزيل، تحقّق من الملفات واحتفظ بنسخة ثانية.",
  },
  ru: {
    title: "Готовые материалы", event: "Мероприятия", shoot: "День мероприятия", paid: "Полностью оплачено",
    drive: "Открыть папку на Диске",
    folder: "Файлы в высоком качестве можно скачать из папки на Google Диске.",
    backup: "После скачивания проверьте файлы и сохраните резервную копию.",
  },
  zh: {
    title: "作品交付", event: "活动", shoot: "活动当天", paid: "已付清",
    drive: "打开云端硬盘文件夹",
    folder: "您可以从 Google 云端硬盘文件夹下载高清文件。",
    backup: "下载后请检查文件，并另存一份备份。",
  },
};
