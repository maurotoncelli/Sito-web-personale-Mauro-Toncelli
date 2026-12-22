// Solo scatti già pubblici: dettagli e atmosfere, mai il ritratto di un'altra coppia in copertina.
const base = "/images/portfolio/matrimonio/M.C.-Weddings-Castelfalfi-Maurotoncelli";

export const weddingArt = {
  garden: `${base}20.jpg`,
  rings: `${base}7.jpg`,
  dress: `${base}9.jpg`,
  inspiration: [23, 37, 49, 52, 38, 53].map((id) => `${base}${id}.jpg`),
};
