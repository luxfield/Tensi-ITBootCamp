// Analisis PDF (gaya pdfid/pdf-parser): kata kunci berisiko, JavaScript, URI, dan ekstraksi teks untuk CDR.
import zlib from "node:zlib";
import { PDF_KEYS } from "./rules.js";
import { defang } from "./ioc.js";

/** Unescape string literal PDF: \n \r \t \( \) \\ \ddd */
function unesc(s) {
  return s.replace(/\\(\d{1,3}|.)/gs, (m, c) => {
    if (/^\d+$/.test(c)) return String.fromCharCode(parseInt(c, 8));
    return { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", "\n": "", "\r": "" }[c] ?? c;
  });
}

/** Teks halaman dari content stream (operator Tj, TJ, ', "). */
function contentText(c) {
  let out = "";
  const re = /\[((?:\\.|[^\]\\])*)\]\s*TJ|\(((?:\\.|[^\\)])*)\)\s*(Tj|'|")|\b(T\*|Td|TD|ET)\b/gs;
  for (const m of c.matchAll(re)) {
    if (m[1] != null) out += [...m[1].matchAll(/\(((?:\\.|[^\\)])*)\)/gs)].map(x => unesc(x[1])).join("");
    else if (m[2] != null) out += (m[3] === "Tj" ? "" : "\n") + unesc(m[2]);
    else out += "\n";
  }
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** @param {Buffer} buf */
export function analyzePdf(buf) {
  const raw = buf.toString("latin1");
  const objects = [];
  for (const m of raw.matchAll(/(\d+)\s+(\d+)\s+obj\b([\s\S]*?)\bendobj/g)) {
    const body = m[3], si = body.search(/\bstream\r?\n/);
    let dict = body, data = null;
    if (si >= 0) {
      dict = body.slice(0, si);
      const start = si + body.slice(si).indexOf("\n") + 1, end = body.lastIndexOf("endstream");
      let bytes = Buffer.from(body.slice(start, end > start ? end : undefined).replace(/\r?\n$/, ""), "latin1");
      if (/\/FlateDecode/.test(dict)) { try { bytes = zlib.inflateSync(bytes, { maxOutputLength: 20 * 1024 * 1024 }); } catch { bytes = null; } }
      data = bytes ? bytes.toString("latin1") : null;
    }
    objects.push({ id: +m[1], dict: dict.replace(/#([0-9a-f]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16))), data });
  }
  // Isi object stream (/ObjStm) juga diperiksa karena bisa menyembunyikan /JS.
  const scan = objects.map(o => o.dict + (o.data && /\/ObjStm/.test(o.dict) ? "\n" + o.data : "")).join("\n");
  const count = k => (scan.match(new RegExp(k.replace("/", "\\/") + "(?![A-Za-z])", "g")) || []).length;
  const keys = Object.fromEntries(PDF_KEYS.map(([k]) => [k, count(k)]));

  const js = [];
  for (const m of scan.matchAll(/\/JS\s*\(((?:\\.|[^\\)])*)\)/gs)) js.push(unesc(m[1]));
  for (const m of scan.matchAll(/\/JS\s+(\d+)\s+\d+\s+R/g)) { const o = objects.find(x => x.id === +m[1]); if (o?.data) js.push(o.data); }
  const uris = [...scan.matchAll(/\/URI\s*\(((?:\\.|[^\\)])*)\)/gs)].map(m => unesc(m[1]));
  const launch = [...scan.matchAll(/\/Launch[\s\S]{0,200}?\/F\s*\(((?:\\.|[^\\)])*)\)/g)].map(m => unesc(m[1]));
  const text = objects.filter(o => o.data && /\bBT\b/.test(o.data) && /(Tj|TJ|\)\s*['"])/.test(o.data)).map(o => contentText(o.data)).join("\n\n").trim();

  const jsCode = js.join("\n");
  const risky = /launchURL|submitForm|exportDataObject|getURL|eval\s*\(|unescape\s*\(|String\.fromCharCode|util\.printf|Collab\./.test(jsCode);
  const auto = keys["/OpenAction"] + keys["/AA"] > 0;
  const hasJs = keys["/JS"] + keys["/JavaScript"] > 0;
  const found = PDF_KEYS.filter(([k]) => keys[k] && !["/URI", "/ObjStm", "/AcroForm"].includes(k)).map(([k, d]) => `${k} (${d}) ×${keys[k]}`);
  let verdict;
  if (keys["/Launch"]) verdict = { result: "malicious", severity: 88, confidence: 0.85 };
  else if (hasJs && auto) verdict = { result: "suspicious", severity: risky ? 80 : 72, confidence: risky ? 0.8 : 0.75 };
  else if (hasJs || keys["/EmbeddedFile"] || keys["/RichMedia"] || keys["/SubmitForm"]) verdict = { result: "suspicious", severity: 60, confidence: 0.65 };
  else verdict = { result: "unknown", severity: 0, confidence: 0.3 };
  verdict.detail = found.length
    ? `Elemen aktif: ${found.join(", ")}.${risky ? " JavaScript memanggil fungsi berisiko (launchURL/submitForm/eval)." : ""}${launch.length ? " Launch: " + launch.join(", ") : ""}`
    : "Tidak ada JavaScript, aksi otomatis, Launch, maupun file tertanam. Ini bukan jaminan aman (unknown).";
  verdict.reference = "TL pdf-analyzer (pdfid-style)";

  const removed = [];
  if (hasJs) removed.push([`JavaScript (${js.length} blok)${risky ? " berisi fungsi berisiko" : ""}`, "dihapus"]);
  if (keys["/OpenAction"]) removed.push(["/OpenAction (aksi otomatis saat dibuka)", "dihapus"]);
  if (keys["/AA"]) removed.push(["/AA (additional actions)", "dihapus"]);
  if (keys["/Launch"]) removed.push([`/Launch ${launch.join(", ")}`, "dihapus"]);
  if (keys["/EmbeddedFile"]) removed.push([`${keys["/EmbeddedFile"]} file tertanam`, "dihapus"]);
  if (keys["/XFA"] || keys["/AcroForm"]) removed.push(["Formulir interaktif (AcroForm/XFA)", "dihapus"]);
  if (keys["/RichMedia"]) removed.push(["Konten RichMedia/Flash", "dihapus"]);
  uris.forEach(u => removed.push([`Tautan ${defang(u)}`, "di-defang"]));
  removed.push([text ? "Teks halaman" : "Teks tidak dapat diekstrak (kemungkinan hasil pindai/gambar — perlu OCR)", text ? "dipertahankan" : "diperiksa"]);

  return {
    kind: "pdf", kindLabel: `PDF ${/%PDF-(\d\.\d)/.exec(raw)?.[1] || ""}`.trim(),
    verdict,
    iocGroups: [
      { context: "JavaScript PDF", active: true, text: jsCode },
      { context: "aksi /URI PDF", active: auto, text: uris.join("\n") },
      { context: "teks PDF", active: false, text }
    ],
    details: { objek: objects.length, kata_kunci: keys, javascript: js.map(j => j.slice(0, 2000)), uri: uris, launch, terenkripsi: !!keys["/Encrypt"] },
    cdr: keys["/Encrypt"] && !text
      ? { blocked: "PDF terenkripsi: isi tidak dapat dibaca untuk direkonstruksi. Karantina dan minta versi tanpa enkripsi." }
      : { kind: "PDF → PDF datar", removed, text: defang(text || "[Tidak ada teks yang dapat diekstrak]") + `\n\n[CDR: elemen aktif PDF dihapus; dokumen dibangun ulang sebagai teks datar.]` }
  };
}
