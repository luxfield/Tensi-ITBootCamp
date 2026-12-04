// Analisis dokumen Office: OOXML (.docx/.docm/.xlsx/.xlsm/.pptx/.pptm) dan format biner lama (OLE/CFB: .doc/.xls).
import { readZip } from "./zip.js";
import { findVbaModules } from "./ovba.js";
import { MACRO_AUTOEXEC, CODE_SUSPICIOUS } from "./rules.js";
import { defang } from "./ioc.js";

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decodeXml = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
const attr = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] || "";
const tagText = (xml, tag) => { const m = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`).exec(xml || ""); return m ? decodeXml(m[1]) : ""; };

/** Teks yang terlihat pengguna dari bagian XML dokumen (paragraf Word, sel Excel, teks slide). */
function ooxmlText(xml) {
  return decodeXml(xml
    .replace(/<w:tab\/>/g, "\t").replace(/<w:br\/>/g, "\n")
    .replace(/<\/(w:p|a:p|si)>/g, "\n")
    .replace(/<w:instrText[^>]*>[\s\S]*?<\/w:instrText>/g, "")
    .replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function macroVerdict(modules, hasVbaPart) {
  const code = modules.map(m => m.code).join("\n");
  const autoexec = [...new Set([...code.matchAll(MACRO_AUTOEXEC)].map(m => m[1]))];
  const behaviours = CODE_SUSPICIOUS.filter(([, re]) => re.test(code)).map(([n]) => n);
  return { code, autoexec, behaviours, hasVba: hasVbaPart || modules.length > 0 };
}

function verdictFrom({ hasVba, autoexec, behaviours, modules, templateInj, dde, ole, activeX }) {
  const why = [];
  if (hasVba) why.push(modules.length ? `makro VBA (${modules.map(m => m.name).join(", ")})` : "proyek makro VBA (kode tidak dapat didekompresi)");
  if (autoexec.length) why.push("eksekusi otomatis " + autoexec.join("/"));
  if (behaviours.length) why.push(behaviours.join("; "));
  if (templateInj.length) why.push("template/objek eksternal dimuat saat dibuka (template injection)");
  if (dde) why.push("field DDE");
  if (ole.length) why.push(`${ole.length} objek OLE tertanam`);
  if (activeX.length) why.push("kontrol ActiveX");
  const detail = why.length ? "Ditemukan: " + why.join(" · ") + "." : "Tidak ada makro, DDE, OLE, ActiveX, maupun template eksternal. Ini bukan jaminan aman (unknown).";
  if ((hasVba && autoexec.length && behaviours.length) || templateInj.length || dde)
    return { result: "malicious", severity: 92, confidence: 0.9, detail };
  if (hasVba && (autoexec.length || behaviours.length)) return { result: "suspicious", severity: 75, confidence: 0.8, detail };
  if (hasVba || ole.length || activeX.length) return { result: "suspicious", severity: 55, confidence: 0.6, detail };
  return { result: "unknown", severity: 0, confidence: 0.3, detail };
}

/** @param {Buffer} buf */
export function analyzeOoxml(buf) {
  const z = readZip(buf), names = z.names;
  const app = names.some(n => n.startsWith("word/")) ? "Word" : names.some(n => n.startsWith("xl/")) ? "Excel" : names.some(n => n.startsWith("ppt/")) ? "PowerPoint" : "Office";
  const vbaPart = names.find(n => /vbaProject\.bin$/i.test(n));
  const modules = vbaPart ? findVbaModules(z.read(vbaPart)) : [];
  const m = macroVerdict(modules, !!vbaPart);

  const external = [];
  for (const n of names.filter(x => x.endsWith(".rels"))) {
    for (const r of (z.text(n) || "").match(/<Relationship\b[^>]*>/g) || []) {
      if (/TargetMode="External"/i.test(r)) external.push({ type: attr(r, "Type").split("/").pop(), target: decodeXml(attr(r, "Target")), part: n });
    }
  }
  const templateInj = external.filter(e => /attachedTemplate|oleObject|frame|subDocument/i.test(e.type));
  const ole = names.filter(n => /\/embeddings\//i.test(n));
  const activeX = names.filter(n => /\/activeX\//i.test(n));
  const parts = names.filter(n => /^word\/document\.xml$|^xl\/sharedStrings\.xml$|^ppt\/slides\/slide\d+\.xml$/.test(n)).sort();
  const xmls = parts.map(n => z.text(n) || "");
  const dde = xmls.some(x => /<w:instrText[^>]*>[^<]*\bDDE(AUTO)?\b/i.test(x) || /<w:fldSimple[^>]*DDE/i.test(x));
  const text = xmls.map(ooxmlText).join("\n\n").trim();
  const core = z.text("docProps/core.xml") || "";
  const meta = { author: tagText(core, "dc:creator"), lastModifiedBy: tagText(core, "cp:lastModifiedBy"), created: tagText(core, "dcterms:created") };

  const verdict = verdictFrom({ ...m, modules, templateInj, dde, ole, activeX });
  const removed = [];
  if (m.hasVba) removed.push([`Proyek makro VBA (${vbaPart})${modules.length ? ": " + modules.map(x => x.name).join(", ") : ""}`, "dihapus"]);
  if (m.autoexec.length) removed.push([`Pemicu otomatis ${m.autoexec.join(", ")}`, "dihapus"]);
  m.behaviours.forEach(b => removed.push([`Kode makro: ${b}`, "dihapus"]));
  if (dde) removed.push(["Field DDE", "dihapus"]);
  ole.forEach(n => removed.push([`Objek OLE ${n}`, "dihapus"]));
  if (activeX.length) removed.push([`${activeX.length} kontrol ActiveX`, "dihapus"]);
  external.forEach(e => removed.push([`Relasi eksternal (${e.type}) ke ${defang(e.target)}`, templateInj.includes(e) ? "dihapus" : "di-defang"]));
  if (meta.author || meta.lastModifiedBy) removed.push([`Metadata penulis (${[meta.author, meta.lastModifiedBy].filter(Boolean).join(" / ")})`, "dihapus"]);
  removed.push([text ? "Teks isi dokumen" : "Tidak ada teks yang dapat diambil", text ? "dipertahankan" : "diperiksa"]);

  return {
    kind: vbaPart ? `${app.toLowerCase()}-macro` : app.toLowerCase(),
    kindLabel: `${app} (OOXML${vbaPart ? ", macro-enabled" : ""})`,
    verdict: { ...verdict, reference: "TL office-analyzer (olevba-style)" },
    iocGroups: [
      { context: "kode makro", active: true, text: m.code },
      { context: "relasi eksternal dokumen", active: templateInj.length > 0, text: external.map(e => e.target).join("\n") },
      { context: "teks dokumen", active: false, text }
    ],
    details: {
      aplikasi: app, entri_zip: names.length, makro: modules.map(x => ({ modul: x.name, kode: x.code.slice(0, 4000) })),
      pemicu_otomatis: m.autoexec, perilaku: m.behaviours, relasi_eksternal: external, objek_ole: ole, activex: activeX.length, dde, metadata: meta
    },
    cdr: {
      kind: `${app} → PDF datar`,
      removed,
      text: defang(text) + `\n\n[CDR: ${removed.filter(r => r[1] !== "dipertahankan" && r[1] !== "diperiksa").length} elemen aktif dinetralkan. Dokumen ini tidak dapat menjalankan kode.]`
    }
  };
}

/** Dokumen Office biner lama (OLE/CFB). Makro dicari langsung; teks tidak direkonstruksi. */
export function analyzeOle(buf) {
  const modules = findVbaModules(buf);
  const hasVba = modules.length > 0 || buf.includes(Buffer.from("_VBA_PROJECT", "utf16le")) || buf.includes(Buffer.from("VBA", "utf16le"));
  const m = macroVerdict(modules, hasVba);
  const verdict = verdictFrom({ ...m, modules, templateInj: [], dde: false, ole: [], activeX: [] });
  return {
    kind: "office-legacy", kindLabel: "Office biner lama (OLE/CFB: .doc/.xls/.ppt/.msg)",
    verdict: { ...verdict, reference: "TL office-analyzer (olevba-style)" },
    iocGroups: [{ context: "kode makro", active: true, text: m.code }],
    details: { makro: modules.map(x => ({ modul: x.name, kode: x.code.slice(0, 4000) })), pemicu_otomatis: m.autoexec, perilaku: m.behaviours },
    cdr: { blocked: "Format biner lama tidak direkonstruksi otomatis. Konversi ke DOCX/XLSX di sandbox lalu jalankan CDR ulang; sementara karantina." }
  };
}
