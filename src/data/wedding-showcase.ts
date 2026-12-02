import photosJson from "./wedding-showcase-photos.json";

export type ShowcaseFilm = {
  id: string;
  title: string;
  place: string;
  duration: string;
  /** Copertina JPEG nell'archivio privato R2. */
  posterKey: string;
  /** File video MP4 nell'archivio privato R2 (firmato solo al play). */
  videoKey: string;
};

export type ShowcasePhoto = {
  id: string;
  thumbKey: string;
  viewKey: string;
  width: number;
  height: number;
};

/**
 * Film completi della vetrina privata matrimoni.
 * I file stanno nel bucket privato R2 (mai in Git né in public/).
 */
export const weddingShowcaseFilms: ShowcaseFilm[] = [
  {
    id: "bieler-florence",
    title: "Bieler Wedding",
    place: "Firenze",
    duration: "6:21",
    posterKey: "showcase/matrimoni/videos/bieler-florence-poster.jpg",
    videoKey: "showcase/matrimoni/videos/bieler-florence.mp4",
  },
  {
    id: "dea-erald-13min",
    title: "Dea & Erald — Wedding Film (13 min)",
    place: "Toscana",
    duration: "13:54",
    posterKey: "showcase/matrimoni/videos/dea-erald-13min-poster.jpg",
    videoKey: "showcase/matrimoni/videos/dea-erald-13min.mp4",
  },
  {
    id: "dea-erald-18min",
    title: "Dea & Erald — Wedding Film (18 min)",
    place: "Toscana",
    duration: "17:45",
    posterKey: "showcase/matrimoni/videos/dea-erald-18min-poster.jpg",
    videoKey: "showcase/matrimoni/videos/dea-erald-18min.mp4",
  },
  {
    id: "lorenzo-anna",
    title: "Lorenzo & Anna — Wedding Film",
    place: "Toscana",
    duration: "17:17",
    posterKey: "showcase/matrimoni/videos/lorenzo-anna-poster.jpg",
    videoKey: "showcase/matrimoni/videos/lorenzo-anna.mp4",
  },
];

/** Selezione reportage fotografico (Justine & Riccardo, ottimizzate WebP su R2). */
export const weddingShowcasePhotos: ShowcasePhoto[] = photosJson as ShowcasePhoto[];

/**
 * Gruppi di `media.json` (foto già pubbliche nel portfolio del sito) mostrati
 * in coda alla vetrina. Seguono da soli il portfolio: se lì si aggiunge o si
 * toglie una foto, cambia anche qui.
 */
export const weddingShowcasePortfolioGroups: string[] = ["portfolio/matrimonio"];
