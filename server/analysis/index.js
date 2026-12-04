// Pintu masuk analisis: kenali jenis file dari isinya (bukan dari ekstensi), jalankan analyzer yang sesuai,
// lalu ubah hasilnya menjadi daftar bukti (findings) yang seragam.
import crypto from "node:crypto";
import { readZip } from "./zip.js";
import { analyzeOoxml, analyzeOle } from "./office.js";
import { analyzePdf } from "./pdf.js";
import { analyzeEmail, looksLikeEmail } from "./email.js";
import { analyzeText } from "./text.js";
import { analyzeWazuh, looksLikeWazuh } from "./wazuh.js";
import { isEicar, analyzeEicar, analyzePe, analyzeScript, analyzeArchive, analyzeImage, analyzeUnknown } from "./binary.js";
import { extractIocs, isLookalike, isShortener } from "./ioc.js";
import { SCRIPT_EXT } from "./rules.js";

export const MAX_DEPTH = 2;

const hashes = buf => Object.fromEntries(["sha256", "sha1", "md5"].map(a => [a, crypto.createHash(a).update(buf).digest("hex")]));

const isText = buf => {
  const s = buf.subarray(0, 4096);
  if (s.includes(0)) return false;
  let bad = 0; for (const b of s) if (b < 9 || (b > 13 && b < 32)) bad++;
  return bad / Math.max(1, s.length) < 0.02;
};

function pick(name, buf, source) {
  const head = buf.subarray(0, 8);
  if (source === "endpoint") {
    if (!looksLikeWazuh(buf)) throw Object.assign(new Error("File bukan alert Wazuh (alerts.json / NDJSON berisi rule & agent)"), { status: 400 });
    return analyzeWazuh(buf);
  }
  if (isEicar(buf)) return analyzeEicar();
  if (head[0] === 0x4d && head[1] === 0x5a) return analyzePe(buf);
  if (buf.subarray(0, 1024).includes("%PDF-")) return analyzePdf(buf);
  if (head.readUInt32LE(0) === 0x04034b50) {
    let z = null; try { z = readZip(buf); } catch { /* bukan zip valid */ }
    if (z?.names.includes("[Content_Types].xml")) return analyzeOoxml(buf);
    if (z) return analyzeArchive(buf);
  }
  if (head.toString("hex") === "d0cf11e0a1b11ae1") return analyzeOle(buf);
  if (head.subarray(0, 4).toString("hex") === "89504e47") return analyzeImage(buf, "PNG");
  if (head[0] === 0xff && head[1] === 0xd8) return analyzeImage(buf, "JPEG");
  if (head.subarray(0, 3).toString() === "GIF") return analyzeImage(buf, "GIF");
  if (/\.eml$/i.test(name) || looksLikeEmail(buf)) return analyzeEmail(buf);
  if (SCRIPT_EXT.test(name)) return analyzeScript(buf, name);
  if (looksLikeWazuh(buf)) return analyzeWazuh(buf);
  if (isText(buf)) return analyzeText(buf.toString("utf8"), "file teks");
  return analyzeUnknown(buf);
}

function iocFinding(type, value, g) {
  const ctx = g.context;
  if (type === "domain") {
    if (isLookalike(value)) return { result: "suspicious", severity: 70, confidence: 0.75, detail: `Domain meniru instansi/merek tetapi bukan domain resmi (ditemukan di ${ctx}).` };
    if (isShortener(value)) return { result: "suspicious", severity: 55, confidence: 0.6, detail: `Pemendek URL menyembunyikan tujuan asli (ditemukan di ${ctx}).` };
    if (g.active) return { result: "suspicious", severity: 70, confidence: 0.7, detail: `Domain dipanggil dari ${ctx}.` };
    return { result: "unknown", severity: 0, confidence: 0.3, detail: `Domain ditemukan di ${ctx}; reputasi belum diperiksa.` };
  }
  if (type === "ip") return g.active
    ? { result: "suspicious", severity: 70, confidence: 0.7, detail: `IP dipanggil dari ${ctx}.` }
    : { result: "unknown", severity: 0, confidence: 0.3, detail: `IP ditemukan di ${ctx}; reputasi belum diperiksa.` };
  return { result: "unknown", severity: 0, confidence: 0.3, detail: `Nomor HP ditemukan di ${ctx}; belum dicek ke watchlist.` };
}

/** Ubah hasil analyzer menjadi daftar bukti seragam. */
function toFindings(a, h, name) {
  const out = [];
  if (a.hashFinding !== false && !["text", "email"].includes(a.kind)) {
    out.push({ indicator: "sha256:" + h.sha256, type: "hash", result: a.verdict.result, severity: a.verdict.severity, confidence: a.verdict.confidence,
      detail: `${name} — ${a.kindLabel}. ${a.verdict.detail}`, reference: a.verdict.reference });
  }
  out.push(...(a.findings || []));
  const seen = new Map();
  for (const g of a.iocGroups || []) {
    if (!g.text) continue;
    const x = extractIocs(g.text);
    for (const [type, list] of [["domain", x.domains], ["ip", x.ips], ["phone", x.phones]]) {
      for (const v of list) {
        const f = { indicator: v, type, ...iocFinding(type, v, g), reference: `TL ioc-extract (${g.context})` };
        const old = seen.get(type + v);
        if (!old || f.severity > old.severity) seen.set(type + v, f);
      }
    }
  }
  const present = new Set(out.map(f => f.type + f.indicator));
  out.push(...[...seen.values()].filter(f => !present.has(f.type + f.indicator)).slice(0, 40));
  if (!out.length) out.push({ indicator: a.kind === "text" ? "Tidak ada pola phishing" : name, type: "rule", result: a.verdict.result, severity: a.verdict.severity, confidence: a.verdict.confidence, detail: a.verdict.detail, reference: a.verdict.reference });
  return out;
}

/**
 * Analisis satu file / teks. Lampiran dan isi arsip dianalisis rekursif (maks MAX_DEPTH).
 * @returns {{name, size, hashes, kind, kindLabel, verdict, findings, details, cdr, children}}
 */
export function analyze({ name, buf, source, depth = 0 }) {
  const h = hashes(buf);
  let a;
  try { a = pick(name, buf, source); }
  catch (e) {
    if (e.status) throw e;
    a = { ...analyzeUnknown(buf), verdict: { result: "suspicious", severity: 40, confidence: 0.4, reference: "TL file-type", detail: `File rusak / tidak dapat diurai (${e.message}). File yang sengaja dirusak bisa menjadi upaya mengelabui pemindai.` } };
  }
  const children = depth < MAX_DEPTH ? (a.children || []).map(c => analyze({ name: c.name, buf: c.buf, source: "file", depth: depth + 1 })) : [];
  return {
    name, size: buf.length, hashes: h, kind: a.kind, kindLabel: a.kindLabel, verdict: a.verdict,
    findings: toFindings(a, h, name), details: a.details || {}, cdr: a.cdr ?? null, children
  };
}

/** Teks yang ditempel analis (pesan WhatsApp/SMS, isi email tanpa header). */
export function analyzePasted(text) {
  const buf = Buffer.from(text, "utf8");
  if (looksLikeEmail(buf)) return analyze({ name: "email-tempel.eml", buf, source: "content" });
  const a = analyzeText(text, "pesan");
  const h = hashes(buf);
  return { name: text.replace(/\s+/g, " ").slice(0, 60) + (text.length > 60 ? "…" : ""), size: buf.length, hashes: h, kind: a.kind, kindLabel: "Pesan teks (tempel)",
    verdict: a.verdict, findings: toFindings(a, h, "pesan"), details: a.details, cdr: null, children: [] };
}
