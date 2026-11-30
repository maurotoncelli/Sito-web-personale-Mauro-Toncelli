/**
 * Un testo lungo da leggere (condizioni, informativa): titolo, le prime righe
 * come anteprima e «Leggi di più» con la freccia. Aperto, mostra tutto il testo
 * e la voce diventa «Chiudi». Solo HTML e CSS: funziona anche senza JavaScript.
 *
 * I testi legali sono in italiano in ogni lingua della pagina: per questo
 * anteprima e testo hanno `lang="it"` e vanno da sinistra a destra.
 */

/** Le prime righe del testo, senza i segni di titolo ed elenco, su una riga sola. */
function previewOf(text: string): string {
  const flat = text
    .replace(/^[#>*_\-\s]+/gm, "")
    .replace(/\*+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (flat.length <= 320) return flat;
  // Taglio a fine parola, con i puntini: si capisce che il testo continua.
  return `${flat.slice(0, 320).replace(/\s+\S*$/, "")}…`;
}

export function ReadMore({
  title,
  text,
  more,
  less,
}: {
  title: string;
  text: string;
  more: string;
  less: string;
}) {
  return (
    <details className="group border-b border-border">
      <summary className="group/summary cursor-pointer list-none py-4 [&::-webkit-details-marker]:hidden">
        <span className="block font-medium">{title}</span>
        <span
          className="mt-1.5 line-clamp-2 max-w-3xl text-sm text-muted group-open:hidden"
          lang="it"
          dir="ltr"
        >
          {previewOf(text)}
        </span>
        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 group-hover/summary:underline">
          <span className="group-open:hidden">{more}</span>
          <span className="hidden group-open:inline">{less}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="h-3 w-3 transition-transform group-open:rotate-180"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </span>
      </summary>
      <div
        className="max-h-[28rem] overflow-y-auto pb-5 pe-2 text-sm whitespace-pre-line text-muted"
        lang="it"
        dir="ltr"
      >
        {text}
      </div>
    </details>
  );
}
