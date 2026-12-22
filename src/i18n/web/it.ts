/**
 * Testi della pagina «Siti web» (/servizi/siti-web) e dei suoi richiami
 * (fondo dei Servizi, piè di pagina, modulo contatti).
 * «{price}» viene sostituito con il prezzo scritto in src/data/web.ts.
 */
export const it = {
  footerLink: "Siti web",
  formOption: "Sito web",
  teaserEyebrow: "Per aziende e studi professionali",
  teaserTitle: "Siti web con fotografie e video — progetto, riprese e messa online",
  teaserText: "Un solo referente per sito, immagini e testi.",

  eyebrow: "Per aziende e studi professionali",
  title: "Siti web su misura, con fotografie e video",
  metaTitle: "Siti web su misura con fotografie e video",
  metaDescription:
    "Progetto e costruisco siti web veloci e curati, con fotografie, video e testi realizzati da me. Studio a Peccioli (Pisa), per aziende e studi professionali. Da {price}.",
  intro:
    "Progetto e costruisco il sito e porto io le immagini: vengo in azienda per le riprese, scatto le fotografie, giro il video e scrivo i testi a partire da un'intervista. Un solo referente, dal primo incontro alla messa online.",

  priceFrom: "da {price}",
  pricePerYear: "{price} l'anno",
  pricePerMonth: "{price} al mese",

  offersTitle: "Tre punti di partenza",
  offers: {
    starter: {
      name: "Sito su misura",
      description:
        "Fino a 5 pagine, mezza giornata di riprese in azienda, 15 fotografie, video o foto d'apertura e testi scritti dalle interviste.",
    },
    pro: {
      name: "Sito con catalogo e gestionale",
      description:
        "Più pagine, archivio di progetti o prodotti con filtri, fino a 4 lingue, una giornata intera di riprese e 6 Reel per i social.",
    },
    shop: {
      name: "E-commerce",
      description:
        "Negozio online con pagamenti e spedizioni, fotografie dei prodotti in studio e una giornata di riprese in azienda.",
    },
  },

  includesTitle: "In ogni sito",
  includes: [
    {
      title: "Velocità",
      text: "Il sito si apre subito, anche dal telefono. Chi arriva vede le tue immagini, non una pagina che sta ancora caricando.",
    },
    {
      title: "Gestionale",
      text: "Testi e foto li cambi tu, dal pannello. Per una riga nuova non serve chiamarmi.",
    },
    {
      title: "Lingue",
      text: "Ogni lingua ha i suoi testi, non una traduzione appoggiata sopra. Anche da destra a sinistra, quando serve.",
    },
    {
      title: "SEO",
      text: "Google trova chi sei, cosa fai e dove lavori. Titoli, descrizioni e mappa del sito sono già a posto.",
    },
    {
      title: "GEO",
      text: "Le ricerche con intelligenza artificiale leggono il sito e possono citarti: attività, luogo e servizi, in frasi chiare.",
    },
    {
      title: "Immagini e testi",
      text: "Fotografie, video e testi li faccio io, nello stesso lavoro. Non sono immagini di repertorio.",
    },
    {
      title: "A norma",
      text: "Cookie e testi legali sono già nel sito, nella lingua di chi lo apre.",
    },
  ],

  careTitle: "Dopo la messa online",
  careIntro:
    "Il sito non resta abbandonato. La manutenzione di base è compresa per il primo anno; dal secondo si rinnova di anno in anno.",
  care: {
    base: {
      name: "Manutenzione di base",
      description:
        "Hosting, aggiornamenti di sicurezza, copie di sicurezza, report delle visite ogni tre mesi e due piccoli interventi l'anno.",
    },
    blog: {
      name: "Manutenzione e blog",
      description:
        "Oltre alla manutenzione: report mensile, due articoli al mese sul blog e un aggiornamento dei contenuti al mese.",
    },
  },

  faqTitle: "Domande frequenti",
  faq: [
    {
      q: "Devo scrivere io i testi?",
      a: "No. Li scrivo io a partire da un'intervista registrata durante le riprese; tu li rileggi e li approvi.",
    },
    {
      q: "Quanto tempo ci vuole?",
      a: "Per un sito su misura circa 30 giorni dalle riprese alla messa online, se materiali e approvazioni arrivano nei tempi.",
    },
    {
      q: "Posso aggiornare il sito da solo?",
      a: "Sì: ogni sito ha un pannello semplice per cambiare testi e immagini senza toccare il codice.",
    },
    {
      q: "Di chi sono dominio e statistiche?",
      a: "Tuoi. Dominio, Google Analytics e Search Console restano intestati a te: io li gestisco come amministratore.",
    },
  ],

  areaNote: "Studio a Peccioli (Pisa). Riprese in tutta la Toscana e, su richiesta, nel resto d'Italia.",
  ctaTitle: "Parliamo del tuo sito",
  ctaSubtitle: "Raccontami l'attività e cosa ti serve: rispondo entro 24 ore.",
};

export type WebMessages = typeof it;
