/**
 * Informativa sulla privacy dell'area personale (art. 13 GDPR).
 *
 * Versione 4 del 23 dicembre 2026: preparazione condivisa, feedback privato
 * e recensione esterna. Da sottoporre a verifica legale.
 * L'italiano è il testo di riferimento,
 * le altre lingue sono traduzioni.
 *
 * I «30 giorni» del contratto firmato sono il valore predefinito di
 * `contractPdfDays()` in `src/lib/area/state.ts`: se cambia lì, cambia qui.
 *
 * Ogni frase descrive una cosa che l'area fa davvero. Se cambia un fornitore,
 * un dato registrato o un tempo di conservazione, va cambiato qui, in tutte
 * le lingue, e va alzata la versione.
 *
 * Segnaposto: {email} = indirizzo di contatto (da `src/data/site.ts`).
 */
export type PrivacyDoc = {
  /** Scritta del link in fondo alle pagine dell'area. */
  linkLabel: string;
  title: string;
  version: string;
  /** Link per tornare all'ingresso dell'area. */
  backLabel: string;
  /** Solo nelle traduzioni: quale testo vale in caso di dubbio. */
  translationNote: string;
  sections: {
    title: string;
    /** Paragrafi prima dell'elenco. */
    text: string[];
    list: string[];
    /** Paragrafi dopo l'elenco. */
    after: string[];
  }[];
};

export const it: PrivacyDoc = {
  linkLabel: "Informativa sulla privacy",
  title: "Informativa sulla privacy dell'area personale",
  version: "Versione 4 · 23 dicembre 2026",
  backLabel: "Area personale",
  translationNote: "",
  sections: [
    {
      title: "In breve",
      text: [
        "Quest'area serve solo a me e a te, per seguire il lavoro che mi hai affidato o che stai valutando. Non vendo i tuoi dati, non li uso per pubblicità e non li passo ad altri. Li vedono soltanto i fornitori tecnici che fanno funzionare la pagina, indicati più sotto.",
      ],
      list: [],
      after: [],
    },
    {
      title: "Chi tratta i tuoi dati",
      text: [
        "Il titolare del trattamento è Mauro Toncelli, fotografo e videomaker (ditta individuale). Sede e partita IVA sono quelle indicate nel tuo preventivo o nel tuo contratto.",
        "Per ogni domanda sui tuoi dati scrivimi a {email}.",
      ],
      list: [],
      after: [],
    },
    {
      title: "Che cos'è l'area personale",
      text: [
        "È la pagina privata di un lavoro. Si apre con il link che ti ho mandato, senza registrazione e senza password. Chi ha il link vede la pagina: tienilo per te e per chi partecipa al lavoro. Se pensi che sia finito in mani sbagliate scrivimi e lo sostituisco.",
      ],
      list: [],
      after: [],
    },
    {
      title: "Quali dati ci sono",
      text: [],
      list: [
        "Il tuo nome.",
        "I dati del lavoro: titolo, date, luogo, preventivo, condizioni, rate e stato dei pagamenti, aggiornamenti e informazioni utili.",
        "I file del lavoro, quando ci sono: fotografie, video e documenti. Possono ritrarre te e altre persone.",
        "Quello che fai nella pagina: conferme, osservazioni, richieste, accettazione di un preventivo, segnalazione di un bonifico. Di queste azioni registro data e ora, il nome e l'eventuale email che scrivi, l'indirizzo di rete (IP) e il tipo di browser.",
        "Se firmi il contratto dalla pagina: nome e cognome, email, residenza e codice fiscale o partita IVA di chi firma, la firma disegnata a schermo, le scelte fatte (proposta e autorizzazioni alla pubblicazione di immagini), data e ora, indirizzo di rete (IP) e tipo di browser. Per verificare l'email ti mando un codice valido 15 minuti: sul sito ne resta solo un'impronta, non il codice.",
        "I download: data, ora e file scaricato.",
        "Le visite alla pagina: data e ora, lingua e tipo di dispositivo (telefono o computer). Non l'indirizzo IP.",
      ],
      after: [
        "Nell'area non ci sono i dati della tua carta né le tue coordinate bancarie. Se un giorno sarà attivo il pagamento con carta, passerà da Stripe e io non vedrò i dati della carta.",
      ],
    },
    {
      title: "Perché li tratto e su quale base",
      text: [],
      list: [
        "Svolgere il lavoro, mostrarti a che punto è, consegnarti i file e gestire i pagamenti: il contratto tra noi, o le trattative che lo precedono se stai valutando un preventivo (GDPR, art. 6, par. 1, lett. b).",
        "Conservare la prova di accettazioni, firme, conferme e decisioni: il mio legittimo interesse a poter dimostrare che cosa abbiamo concordato (lett. f).",
        "Proteggere l'accesso alla pagina e prevenire abusi: legittimo interesse (lett. f).",
        "Fatture e contabilità: obbligo di legge (lett. c).",
      ],
      after: [
        "Uso le immagini di un lavoro per il mio portfolio solo se mi dai un consenso a parte, che puoi ritirare quando vuoi.",
        "Non prendo decisioni automatizzate su di te e non faccio profilazione.",
        "Darmi i dati essenziali del lavoro non è un obbligo di legge, ma senza non posso preparare la pagina.",
      ],
    },
    {
      title: "Preparazione, feedback e recensioni",
      text: [
        "La lista di preparazione è facoltativa. Chi ha il link può vedere e cambiare le spunte. Per organizzare il lavoro (art. 6, par. 1, lett. b) registro il punto e il suo stato: non è un’accettazione contrattuale.",
        "Dopo la consegna puoi lasciare un commento privato e fino a cinque valutazioni facoltative. Li uso per migliorare il servizio (legittimo interesse, lett. f). Il feedback è collegato al lavoro, non anonimo. Non lo pubblico: nella pagina resta visibile solo la conferma di ricezione. Non inserire dati sensibili o di terzi.",
        "Per entrambe le funzioni registro il lavoro, la data e l’ora, senza aggiungere nome o IP. I dati restano online fino alla rimozione della pagina e nel mio gestionale finché servono all’organizzazione del lavoro o alla valutazione del servizio. Puoi opporti all’uso del feedback scrivendo a {email}.",
        "La recensione pubblica su Google è facoltativa e indipendente dal feedback e dai voti. Solo se apri il link passi a Google, che tratta i dati secondo la propria informativa. Non gli invio il feedback privato.",
      ],
      list: [],
      after: [],
    },
    {
      title: "Chi altro può vederli",
      text: ["Nessuno, a parte i fornitori tecnici che fanno funzionare l'area, ciascuno solo per la sua parte:"],
      list: [
        "Vercel Inc. (Stati Uniti): ospita il sito. Le pagine dell'area vengono elaborate su server a Francoforte, in Germania.",
        "Neon (società statunitense), tramite Vercel: conserva i dati della pagina in un database a Francoforte, in Germania.",
        "Il fornitore della mia casella di posta: invia gli avvisi e le conferme per email, compresi il codice di verifica e la copia del contratto firmato.",
        "Cloudflare, Inc. (Stati Uniti): conserva i file da scaricare (documenti, fotografie e video) su server nell'Unione europea.",
        "Stripe: gestirà i pagamenti con carta, quando saranno attivi.",
      ],
      after: [
        "Una copia dei dati del lavoro e delle tue azioni resta nel mio gestionale, sul mio computer, e nelle sue copie di sicurezza.",
        "Vercel, Neon e Cloudflare sono società statunitensi. Ho scelto server nell'Unione europea; se per ragioni tecniche alcuni dati vengono trattati fuori dall'Unione, valgono le garanzie previste dal GDPR (Data Privacy Framework UE-USA o clausole contrattuali tipo).",
      ],
    },
    {
      title: "Per quanto tempo",
      text: [],
      list: [
        "Pagina di un lavoro confermato: per la durata del lavoro e finché i file restano scaricabili, di norma 12 mesi dalla consegna. Poi la tolgo dal sito, con i dati e i file che contiene.",
        "Pagina di un preventivo non confermato: finché la proposta è aperta. Poi la tolgo dal sito.",
        "Contratto firmato dalla pagina: residenza, codice fiscale, email e firma restano sul sito per 30 giorni dalla firma, il tempo in cui puoi scaricare il PDF. Poi li cancello dal sito, dove restano solo i nomi di chi ha firmato, la data, le scelte e l'impronta del documento. Il contratto completo resta nel mio gestionale, per la durata del rapporto e per 10 anni dopo la fine.",
        "Registro di accettazioni, conferme e decisioni: nel mio gestionale, per la durata del rapporto e per 10 anni dopo la fine.",
        "Fatture e contabilità: 10 anni, come chiede la legge.",
      ],
      after: [],
    },
    {
      title: "I tuoi diritti",
      text: [
        "Puoi chiedermi di vedere i tuoi dati, correggerli, cancellarli, limitarne l'uso, riceverne una copia, e puoi opporti ai trattamenti basati sul legittimo interesse. Scrivimi a {email}: rispondo entro un mese.",
        "Se chiedi la cancellazione tolgo tutto dall'area. Conservo solo ciò che la legge mi obbliga a tenere o che serve a far valere un diritto.",
        "Puoi anche presentare un reclamo all'autorità per la protezione dei dati del paese in cui vivi. In Italia è il Garante per la protezione dei dati personali (garanteprivacy.it).",
      ],
      list: [],
      after: [],
    },
    {
      title: "Cookie e statistiche",
      text: [
        "Nelle pagine dell'area le statistiche del sito (Google Analytics) sono spente e non ci sono cookie di profilazione. Nel tuo browser restano solo preferenze tecniche: il tema chiaro o scuro e, se lo scrivi, il tuo nome, per non doverlo riscrivere.",
        "Le pagine dell'area non compaiono nei motori di ricerca.",
      ],
      list: [],
      after: [],
    },
    {
      title: "Modifiche",
      text: [
        "Se cambio questa informativa in modo rilevante te lo scrivo. La versione in vigore è sempre in questa pagina.",
      ],
      list: [],
      after: [],
    },
  ],
};
