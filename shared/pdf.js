// Penulis PDF minimal tanpa library (A4, Helvetica, teks ASCII) + watermark diagonal.
// Dipakai server untuk: laporan investigasi (PDF) dan dokumen bersih hasil CDR.

const MAP = {
  "—": "-", "–": "-", "→": "->", "←": "<-", "≥": ">=", "≠": "!=", "…": "...", "·": "-",
  "✔": "[v]", "✖": "[x]", "×": "x", "‘": "'", "’": "'", "“": '"', "”": '"', "↳": "->", "○": "o", "\t": "  "
};

/** Ubah teks ke ASCII yang aman untuk font standar PDF. */
export const ascii = s => String(s)
  .replace(/[\u{1F000}-\u{1FFFF}☀-➿️]/gu, "")
  .replace(/[^\x20-\x7e\n]/g, c => MAP[c] ?? "?");

const esc = s => s.replace(/[\\()]/g, "\\$&");

function wrap(text, n) {
  const out = [];
  for (let l of ascii(text).split("\n")) {
    if (!l) { out.push(""); continue; }
    while (l.length > n) {
      let i = l.lastIndexOf(" ", n);
      if (i < n * 0.5) i = n;
      out.push(l.slice(0, i));
      l = l.slice(i).replace(/^ /, "");
    }
    out.push(l);
  }
  return out;
}

/**
 * Buat dokumen PDF.
 * @param {{title:string, body:string, watermark?:string, footer?:string}} opts
 * @returns {string} isi PDF (ASCII murni, jadi panjang string = jumlah byte)
 */
export function makePdf({ title, body, watermark, footer }) {
  const lines = wrap(body, 98), PER = 60, pages = [];
  for (let i = 0; i < Math.max(1, lines.length); i += PER) pages.push(lines.slice(i, i + PER));
  const objs = [];
  const add = s => (objs.push(s), objs.length);
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(""); // diisi setelah halaman dibuat
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids = [];
  pages.forEach((pg, pi) => {
    let c = "";
    if (watermark) c += `q 0.86 g BT /F2 30 Tf 0.766 0.643 -0.643 0.766 95 170 Tm (${esc(ascii(watermark))}) Tj ET Q\n`;
    c += `BT /F2 13 Tf 50 805 Td (${esc(ascii(title))}) Tj ET\n0.6 G 50 795 m 545 795 l S\n`;
    c += "BT /F1 9 Tf 12 TL 50 788 Td\n" + pg.map(l => `(${esc(l)}) '`).join("\n") + "\nET\n";
    c += `BT /F1 7.5 Tf 0.45 g 50 28 Td (${esc(ascii((footer || "") + "   hal " + (pi + 1) + "/" + pages.length))}) Tj ET\n`;
    const cid = add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cid} 0 R >>`));
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${esc(ascii(title))}) /Producer (Adhyaksa ThreatLens) >>`);
  let out = "%PDF-1.4\n";
  const offs = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return out;
}
