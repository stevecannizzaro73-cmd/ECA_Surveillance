// Générateur PDF minimal, sans dépendance et sans réseau (fonctionne hors ligne).
// A4 portrait, polices standard Helvetica / Helvetica-Bold, encodage WinAnsi (accents français).
// Android (phase 3) : même contenu via android.graphics.pdf.PdfDocument.

import type { JournalReport } from '../core/journalReport';

const W = 595.28, H = 841.89, M = 40;
const FS = 9.5, LH = 13;
const COLS = [M, M + 62, M + 150]; // heure, équipe, événement
const TEXT_W = W - M - COLS[2];
const TEAM_W = COLS[2] - COLS[1] - 8;

// Caractères Windows-1252 situés hors de Latin-1 (0x80–0x9F).
const CP1252: Record<string, number> = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, 'Œ': 0x8c, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, 'œ': 0x9c };
const ALIASES: Record<string, string> = { '⚠': '!', '\u202f': ' ', '\u00a0': ' ', '→': '->', '≥': '>=', '≤': '<=' };

/** Convertit en octets WinAnsi ; caractère non représentable → « ? » (jamais de plantage). */
export const toWinAnsi = (s: string): number[] => {
  const out: number[] = [];
  for (const ch of s) {
    const c = ALIASES[ch] ?? ch;
    for (const k of c) {
      const code = k.codePointAt(0)!;
      if (CP1252[k] !== undefined) out.push(CP1252[k]);
      else if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) out.push(code);
      else out.push(0x3f);
    }
  }
  return out;
};

// Largeurs approximatives Helvetica (1/1000 em), majorées pour ne jamais déborder.
const charW = (b: number, bold: boolean) => {
  const c = String.fromCharCode(b);
  let w = 560;
  if (c === ' ') w = 280;
  else if ('iljI.,:;!|\'’'.includes(c)) w = 280;
  else if ('ftr()[]-'.includes(c)) w = 340;
  else if ('mwMW'.includes(c)) w = 870;
  else if (/[A-ZÀ-Þ]/.test(c)) w = 720;
  return (bold ? w * 1.06 : w);
};
const textW = (bytes: number[], size: number, bold = false) => bytes.reduce((a, b) => a + charW(b, bold), 0) * size / 1000;

/** Découpe un texte en lignes tenant dans `width` points. */
export const wrap = (s: string, width: number, size: number, bold = false): number[][] => {
  const words = s.split(/\s+/).filter(Boolean).map(toWinAnsi);
  const lines: number[][] = [];
  let cur: number[] = [];
  for (let w of words) {
    const cand = cur.length ? [...cur, 0x20, ...w] : w;
    if (textW(cand, size, bold) <= width) { cur = cand; continue; }
    if (cur.length) lines.push(cur);
    while (textW(w, size, bold) > width) { // mot trop long : coupe dure
      let n = w.length;
      while (n > 1 && textW(w.slice(0, n), size, bold) > width) n--;
      lines.push(w.slice(0, n)); w = w.slice(n);
    }
    cur = w;
  }
  if (cur.length || !lines.length) lines.push(cur);
  return lines;
};

const lit = (bytes: number[]) => {
  let s = '(';
  for (const b of bytes) s += b === 0x28 || b === 0x29 || b === 0x5c ? '\\' + String.fromCharCode(b) : String.fromCharCode(b);
  return s + ')';
};
const txt = (x: number, y: number, bytes: number[], size: number, bold = false) =>
  `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${lit(bytes)} Tj ET\n`;

/** Produit le PDF du journal (octets). */
export const journalPdf = (r: JournalReport): Uint8Array => {
  const pages: string[] = [];
  let ops = '';
  let y = 0;
  const footerY = M - 10;

  const newPage = () => {
    if (ops) pages.push(ops);
    ops = '';
    y = H - M;
    ops += txt(M, y - 14, toWinAnsi(r.title), 15, true);
    // filet rouge ECA
    ops += `0.894 0.157 0.204 RG 1.5 w ${M} ${y - 22} m ${W - M} ${y - 22} l S 0 0 0 RG\n`;
    y -= 40;
  };

  newPage();
  for (const line of r.meta) for (const l of wrap(line, W - 2 * M, 9)) { ops += txt(M, y, l, 9); y -= 12; }
  y -= 8;

  const head = () => {
    ops += txt(COLS[0], y, toWinAnsi('Heure'), FS, true) + txt(COLS[1], y, toWinAnsi('Équipe'), FS, true) + txt(COLS[2], y, toWinAnsi('Événement'), FS, true);
    ops += `0.6 G 0.5 w ${M} ${y - 4} m ${W - M} ${y - 4} l S 0 G\n`;
    y -= LH + 2;
  };
  head();

  for (const [time, team, text] of r.rows) {
    const tl = wrap(team, TEAM_W, FS, true);
    const el = wrap(text, TEXT_W, FS);
    const n = Math.max(tl.length, el.length);
    if (y - n * LH < footerY + 14) { newPage(); head(); }
    ops += txt(COLS[0], y, toWinAnsi(time), FS);
    tl.forEach((l, i) => { ops += txt(COLS[1], y - i * LH, l, FS, true); });
    el.forEach((l, i) => { ops += txt(COLS[2], y - i * LH, l, FS); });
    y -= n * LH + 3;
  }
  pages.push(ops);

  // --- assemblage des objets PDF ---
  const objs: string[] = [];
  const add = (s: string) => { objs.push(s); return objs.length; };
  const catalog = add(''); const pagesObj = add('');
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids: number[] = [];
  pages.forEach((content, i) => {
    const foot = txt(M, footerY, toWinAnsi(`ECA Surveillance · aide à la surveillance · page ${i + 1} / ${pages.length}`), 8);
    const stream = content + '0.4 g\n' + foot;
    const c = add(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
  });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;

  // Chaque caractère de `out` vaut un octet (contenu déjà en WinAnsi).
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
};
