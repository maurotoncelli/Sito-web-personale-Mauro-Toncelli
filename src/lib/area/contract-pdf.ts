import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { dateTime, longDate, money } from "./format";
import { contractRates } from "./quote";
import type { AreaContract, AreaContractSigned, AreaPlannedRate, AreaSnapshot } from "./types";

/**
 * Genera il PDF del contratto in stile editoriale pulito (A4, testata sottile,
 * titoli maiuscoli spaziati, numerazione pagine 01 / NN).
 *
 * - Prima della firma: bozza/modello in bianco con caselle vuote e righe per
 *   la compilazione manuale.
 * - Dopo la firma: PDF definitivo con dati anagrafici, proposta scelta,
 *   autorizzazioni social/portfolio marcate, firme disegnate PNG incorporate
 *   e pagina/riquadro finale di attestazione della firma elettronica (data,
 *   ora, email verificate via OTP, indirizzo IP, impronta SHA-256).
 */

const PAGE_W = 595.28; // A4 pt
const PAGE_H = 841.89;
const MARGIN = 52;
const CONTENT_W = PAGE_W - MARGIN * 2;
const TOP_Y = PAGE_H - 64;
const BOTTOM_Y = 58;

const COLOR_TEXT = rgb(0.1, 0.1, 0.1);
const COLOR_MUTED = rgb(0.45, 0.45, 0.45);
const COLOR_RULE = rgb(0.84, 0.84, 0.84);
const COLOR_OK = rgb(0.08, 0.45, 0.25);

/** Converte caratteri fuori WinAnsi in equivalenti sicuri così pdf-lib non fallisce mai. */
function safeText(input: string): string {
  return String(input || "")
    .replace(/\u2014/g, " - ")
    .replace(/\u2013/g, "-")
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00a0/g, " ")
    .replace(/\u2022/g, "*")
    .replace(/✓|✔/g, "X")
    .replace(/→/g, "->")
    // Lettere con segni che il carattere del PDF non ha (č, ő, ş, ł…): si
    // scrive la lettera senza segno, così un nome resta leggibile.
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff€]/g, (ch) => {
      const base = (PLAIN_LETTERS[ch] ?? ch.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
      return /^[\x20-\x7e\xa0-\xff]+$/.test(base) ? base : " ";
    });
}

/** Lettere che la scomposizione Unicode non riporta a una lettera semplice. */
const PLAIN_LETTERS: Record<string, string> = {
  ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i", œ: "oe", Œ: "OE", ħ: "h", Ħ: "H", ŧ: "t", Ŧ: "T",
};

function stripInlineMd(input: string): string {
  return safeText(
    input
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/__(.+?)__/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
  );
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = stripInlineMd(text).replace(/\r\n/g, "\n");
  const out: string[] = [];
  for (const para of clean.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push("");
      continue;
    }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${line} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
      } else {
        out.push(line);
        line = words[i];
      }
    }
    out.push(line);
  }
  return out;
}

function dataUrlToBytes(dataUrl?: string): Uint8Array | null {
  if (!dataUrl || !dataUrl.startsWith("data:image/png;base64,")) return null;
  try {
    const b64 = dataUrl.slice("data:image/png;base64,".length);
    return new Uint8Array(Buffer.from(b64, "base64"));
  } catch {
    return null;
  }
}

export async function generateContractPdf(
  snapshot: AreaSnapshot,
  contract: AreaContract,
  signed: AreaContractSigned | null,
  locale = "it"
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(safeText(`${contract.title} — ${snapshot.jobCode}`));
  doc.setAuthor(safeText(snapshot.contact.name));
  doc.setCreator("maurotoncelli.it — Area clienti");

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = TOP_Y;

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = TOP_Y;
  };

  const ensure = (needed: number) => {
    if (y - needed < BOTTOM_Y) newPage();
  };

  const drawRule = (gapBefore = 6, gapAfter = 10) => {
    y -= gapBefore;
    ensure(gapAfter + 4);
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 0.6,
      color: COLOR_RULE,
    });
    y -= gapAfter;
  };

  const drawTextLines = (
    text: string,
    opts?: {
      font?: PDFFont;
      size?: number;
      color?: ReturnType<typeof rgb>;
      indent?: number;
      lineHeight?: number;
      after?: number;
    }
  ) => {
    const font = opts?.font ?? regular;
    const size = opts?.size ?? 9.5;
    const color = opts?.color ?? COLOR_TEXT;
    const indent = opts?.indent ?? 0;
    const lh = opts?.lineHeight ?? size * 1.42;
    const lines = wrapLines(text, font, size, CONTENT_W - indent);
    for (const line of lines) {
      ensure(lh);
      if (line) {
        page.drawText(line, { x: MARGIN + indent, y, size, font, color });
      }
      y -= lh;
    }
    if (opts?.after) y -= opts.after;
  };

  const drawHeading = (label: string, level: 2 | 3 = 2) => {
    const size = level === 2 ? 11.5 : 10;
    const lh = size * 1.4;
    ensure(lh + 28);
    y -= level === 2 ? 10 : 6;
    page.drawText(safeText(level === 2 ? label.toUpperCase() : label), {
      x: MARGIN,
      y,
      size,
      font: bold,
      color: COLOR_TEXT,
    });
    y -= lh + (level === 2 ? 3 : 1);
  };

  const drawCheckboxLine = (checked: boolean, text: string) => {
    const size = 9.5;
    const lh = size * 1.42;
    const lines = wrapLines(text, regular, size, CONTENT_W - 18);
    ensure(Math.max(1, lines.length) * lh + 3);
    const boxY = y - 1;
    page.drawRectangle({
      x: MARGIN,
      y: boxY,
      width: 9,
      height: 9,
      borderColor: COLOR_TEXT,
      borderWidth: 0.8,
      color: checked ? COLOR_TEXT : undefined,
    });
    if (checked) {
      page.drawText("X", { x: MARGIN + 2, y: boxY + 1.5, size: 7.5, font: bold, color: rgb(1, 1, 1) });
    }
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) ensure(lh);
      page.drawText(lines[i], { x: MARGIN + 16, y, size, font: regular, color: COLOR_TEXT });
      y -= lh;
    }
    y -= 2;
  };

  newPage();

  // ── Intestazione ───────────────────────────────────────────────────────────
  const badge = signed ? "CONTRATTO FIRMATO ELETTRONICAMENTE" : "BOZZA DI CONTRATTO";
  page.drawText(badge, {
    x: MARGIN,
    y,
    size: 8,
    font: bold,
    color: signed ? COLOR_OK : COLOR_MUTED,
  });
  y -= 20;

  drawTextLines(contract.title.toUpperCase(), { font: bold, size: 16, lineHeight: 20, after: 4 });
  if (contract.subtitle) {
    drawTextLines(contract.subtitle, { size: 10, color: COLOR_MUTED, after: 4 });
  }
  drawTextLines(`Codice lavoro: ${snapshot.jobCode}  ·  Versione contratto: ${contract.version}`, {
    size: 8.5,
    color: COLOR_MUTED,
    after: 4,
  });
  drawRule(4, 10);

  // ── Tra le parti ───────────────────────────────────────────────────────────
  drawHeading("Tra le parti", 2);
  drawHeading("Il Fornitore / Fotografo", 3);
  for (const line of contract.providerLines) {
    drawTextLines(`* ${line}`, { indent: 6, after: 1 });
  }
  y -= 4;

  drawHeading(contract.signersCount === 2 ? "I Clienti / Firmatari" : "Il Cliente", 3);
  for (let i = 0; i < contract.signersCount; i++) {
    const role = contract.signerRoles[i] || `Firmatario ${i + 1}`;
    const s = signed?.signers?.[i];
    if (s) {
      drawTextLines(`${role}: ${s.fullName}`, { font: bold, after: 1 });
      drawTextLines(`Email: ${s.email}  ${s.otpVerified ? "(verificata via codice email)" : ""}`, {
        indent: 8,
        size: 9,
        after: 1,
      });
      drawTextLines(`Residenza: ${s.address}`, { indent: 8, size: 9, after: 1 });
      drawTextLines(`Codice fiscale / P.IVA: ${s.taxCode}`, { indent: 8, size: 9, after: 5 });
    } else {
      const hint = contract.signerHints?.[i]?.firstName || "";
      drawTextLines(`${role}: ${hint ? `${hint} ________________________` : "______________________________________"}`, {
        after: 2,
      });
      drawTextLines("Email: ___________________________________________________", { indent: 8, size: 9, after: 2 });
      drawTextLines("Residenza: _______________________________________________", { indent: 8, size: 9, after: 2 });
      drawTextLines("Codice fiscale / P.IVA: ___________________________________", { indent: 8, size: 9, after: 6 });
    }
  }

  // ── Proposta scelta (se presente) ──────────────────────────────────────────
  if (contract.choices && contract.choices.length > 0) {
    drawHeading(contract.choiceTitle || "Proposta scelta", 2);
    for (const ch of contract.choices) {
      const picked = Boolean(signed?.choiceId && signed.choiceId === ch.id);
      const priceText = typeof ch.price === "number" ? ` — ${money(ch.price, snapshot.currency, locale)}` : "";
      drawCheckboxLine(picked, `${ch.label}${priceText}${ch.description ? ` (${ch.description})` : ""}`);
    }
    y -= 4;
  }

  // ── Rate che nascono con la firma ──────────────────────────────────────────
  // Firmato: quelle scritte nella copia firmata. Bozza: quelle di ogni proposta.
  const rateLine = (r: AreaPlannedRate) => {
    const when =
      r.due === "delivery"
        ? "alla consegna"
        : r.due === "acceptance"
          ? r.days
            ? `entro ${r.days} giorni dalla firma`
            : "alla firma"
          : `entro il ${longDate(r.dueDate, locale)}`;
    drawTextLines(`* ${r.label}: ${money(r.amount, snapshot.currency, locale)} - ${when}`, { indent: 8, after: 2 });
  };
  if (signed?.rates && signed.rates.length > 0) {
    drawHeading("Rate di pagamento", 2);
    signed.rates.forEach(rateLine);
    y -= 4;
  } else if (!signed && contract.plan && contract.plan.length > 0) {
    drawHeading("Rate di pagamento", 2);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
    const groups = contract.choices && contract.choices.length > 0 ? contract.choices : [{ id: "", label: "" }];
    for (const ch of groups) {
      if (ch.label) drawTextLines(ch.label, { font: bold, size: 9, after: 2 });
      contractRates(contract.plan, ch.id, today).forEach(rateLine);
      y -= 3;
    }
  }

  // ── Corpo del contratto (Markdown semplice) ────────────────────────────────
  const lines = contract.bodyMarkdown.replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) {
      y -= 4;
      continue;
    }
    if (raw.startsWith("# ")) {
      // Titolo già stampato in testa.
      continue;
    }
    if (raw.startsWith("## ")) {
      drawHeading(raw.slice(3).trim(), 2);
      continue;
    }
    if (raw.startsWith("### ")) {
      drawHeading(raw.slice(4).trim(), 3);
      continue;
    }
    if (/^[-*]\s+\[[ xX]\]\s+/.test(raw)) {
      const checked = /^[-*]\s+\[[xX]\]/.test(raw);
      drawCheckboxLine(checked, raw.replace(/^[-*]\s+\[[ xX]\]\s+/, ""));
      continue;
    }
    if (/^[-*]\s+/.test(raw)) {
      drawTextLines(`* ${raw.replace(/^[-*]\s+/, "")}`, { indent: 8, after: 2 });
      continue;
    }
    if (raw.startsWith("|")) {
      // Tabella Markdown: salta la riga separatore |---|---| e rende righe pulite.
      if (/^\|[\s-:|]+\|$/.test(raw)) continue;
      const cells = raw
        .split("|")
        .slice(1, -1)
        .map((c) => stripInlineMd(c.trim()))
        .filter(Boolean);
      if (cells.length > 0) {
        drawTextLines(cells.join("   |   "), { size: 8.8, indent: 6, after: 2 });
      }
      continue;
    }
    drawTextLines(raw, { after: 3 });
  }

  // ── Autorizzazione pubblicazione immagini / social ─────────────────────────
  if (contract.portfolio?.enabled) {
    drawHeading("Uso del materiale e pubblicazione social", 2);
    if (contract.portfolio.intro) {
      drawTextLines(contract.portfolio.intro, { after: 4 });
    }
    const chosenChannels = new Set(signed?.portfolio?.channels ?? []);
    for (const ch of contract.portfolio.channels) {
      drawCheckboxLine(chosenChannels.has(ch.id), ch.label);
    }
    if (contract.portfolio.conditions.length > 0) {
      y -= 4;
      drawTextLines("Condizioni facoltative:", { font: bold, size: 9, after: 3 });
      const conds = signed?.portfolio?.conditions ?? {};
      for (const cond of contract.portfolio.conditions) {
        const val = conds[cond.id];
        const active = Boolean(val);
        const detail = typeof val === "string" && val.trim() ? `: ${val.trim()}` : cond.kind === "text" && !signed ? ": ________________________" : "";
        drawCheckboxLine(active, `${cond.label}${detail}`);
      }
    }
    y -= 4;
  }

  // ── Approvazione specifica (artt. 1341 e 1342 c.c.) ────────────────────────
  if (contract.specificClauses) {
    drawHeading("Approvazione specifica (artt. 1341 e 1342 c.c.)", 2);
    drawCheckboxLine(
      Boolean(signed?.specificClausesApproved),
      `Dichiaro di aver letto e di approvare specificamente le seguenti clausole: ${contract.specificClauses}`
    );
    y -= 4;
  }

  // ── Firme ──────────────────────────────────────────────────────────────────
  drawHeading("Firme", 2);
  drawTextLines(
    signed
      ? `Firmato elettronicamente il ${dateTime(signed.at, locale)}`
      : "Luogo e data: ____________________________________________",
    { size: 9.5, after: 8 }
  );

  // Riga del fornitore
  drawTextLines(`Il Fotografo / Fornitore, ${snapshot.contact.name} ______________________________`, {
    size: 9.5,
    after: 10,
  });

  // Righe dei firmatari (+ immagine firma disegnata se presente)
  for (let i = 0; i < contract.signersCount; i++) {
    const role = contract.signerRoles[i] || `Firmatario ${i + 1}`;
    const s = signed?.signers?.[i];
    ensure(64);
    drawTextLines(s ? `${role}: ${s.fullName}` : `${role}: ____________________________________________`, {
      font: s ? bold : regular,
      size: 9.5,
      after: 4,
    });
    const pngBytes = dataUrlToBytes(s?.signaturePng);
    if (pngBytes) {
      try {
        const img = await doc.embedPng(pngBytes);
        const dims = img.scaleToFit(180, 42);
        ensure(dims.height + 10);
        page.drawImage(img, {
          x: MARGIN + 8,
          y: y - dims.height + 8,
          width: dims.width,
          height: dims.height,
        });
        y -= dims.height + 6;
      } catch {
        drawTextLines("(Firma elettronica registrata)", { indent: 8, size: 8.5, color: COLOR_MUTED, after: 6 });
      }
    } else if (!s) {
      y -= 10;
    }
  }

  // ── Attestazione firma elettronica (solo se firmato) ───────────────────────
  if (signed) {
    drawRule(8, 10);
    drawHeading("Attestazione di firma elettronica", 2);
    drawTextLines(
      "Il presente contratto e stato compilato e sottoscritto elettronicamente tramite l'area clienti riservata su maurotoncelli.it (art. 25 Reg. UE 910/2014 eIDAS, art. 20 CAD). L'impronta crittografica SHA-256 qui sotto identifica in modo univoco il testo, le scelte e i dati registrati al momento della firma.",
      { size: 8.5, color: COLOR_MUTED, after: 6 }
    );
    drawTextLines(`Data e ora firma (UTC): ${signed.at}`, { font: mono, size: 8, after: 2 });
    drawTextLines(`Versione contratto:     ${signed.version}`, { font: mono, size: 8, after: 2 });
    if (signed.ip) {
      drawTextLines(`Indirizzo IP:           ${signed.ip}`, { font: mono, size: 8, after: 2 });
    }
    drawTextLines(`Verifica codice email:  ${signed.signers.every((s) => s.otpVerified) ? "SI (OTP verificato)" : "NO"}`, {
      font: mono,
      size: 8,
      after: 2,
    });
    drawTextLines(`Impronta SHA-256:       ${signed.recordHash}`, { font: mono, size: 7.5, after: 2 });
  }

  // ── Testata e piè di pagina su tutte le pagine ─────────────────────────────
  const totalPages = pages.length;
  const headerRight = safeText(`${snapshot.jobCode} · ${contract.title}`).slice(0, 68);
  const footerLeft = safeText(
    [snapshot.contact.name, snapshot.contact.email, snapshot.contact.phone].filter(Boolean).join(" · ")
  );
  for (let idx = 0; idx < totalPages; idx++) {
    const p = pages[idx];
    // Testata
    p.drawText(safeText(snapshot.contact.name.toUpperCase()), {
      x: MARGIN,
      y: PAGE_H - 34,
      size: 7.5,
      font: bold,
      color: COLOR_TEXT,
    });
    const rw = regular.widthOfTextAtSize(headerRight, 7.5);
    p.drawText(headerRight, {
      x: PAGE_W - MARGIN - rw,
      y: PAGE_H - 34,
      size: 7.5,
      font: regular,
      color: COLOR_MUTED,
    });
    p.drawLine({
      start: { x: MARGIN, y: PAGE_H - 42 },
      end: { x: PAGE_W - MARGIN, y: PAGE_H - 42 },
      thickness: 0.4,
      color: COLOR_RULE,
    });

    // Piè di pagina
    p.drawLine({
      start: { x: MARGIN, y: 42 },
      end: { x: PAGE_W - MARGIN, y: 42 },
      thickness: 0.4,
      color: COLOR_RULE,
    });
    p.drawText(footerLeft, { x: MARGIN, y: 29, size: 7.5, font: regular, color: COLOR_MUTED });
    const num = `${String(idx + 1).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}`;
    const nw = regular.widthOfTextAtSize(num, 7.5);
    p.drawText(num, { x: PAGE_W - MARGIN - nw, y: 29, size: 7.5, font: regular, color: COLOR_MUTED });
  }

  return doc.save();
}
