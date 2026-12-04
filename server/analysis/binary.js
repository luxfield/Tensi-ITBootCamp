// File eksekusi (PE), skrip, arsip, gambar, dan file uji EICAR.
import { readZip } from "./zip.js";
import { CODE_SUSPICIOUS, PE_SUSPICIOUS_API } from "./rules.js";

// Signature file uji EICAR (disusun dari dua bagian agar file sumber ini tidak dianggap file uji oleh antivirus).
const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
export const isEicar = buf => buf.length <= 128 && buf.toString("latin1").replace(/[\s\x1a]+$/, "") === EICAR;
export const eicarString = () => EICAR;

/** String ASCII yang dapat dibaca (min. 5 karakter), seperti `strings`. */
export const strings = (buf, min = 5) => (buf.toString("latin1").match(new RegExp(`[\\x20-\\x7e]{${min},}`, "g")) || []).join("\n");

export function analyzeEicar() {
  return {
    kind: "eicar", kindLabel: "File uji anti-malware (EICAR)",
    verdict: { result: "malicious", severity: 60, confidence: 1, reference: "Signature TL-EICAR",
      detail: "Signature EICAR-Test-File cocok. Ini file uji standar (bukan malware nyata) untuk memvalidasi pipeline deteksi; tidak ada IOC jaringan." },
    iocGroups: [], details: { signature: "EICAR-Test-File (bukan virus)" },
    cdr: { blocked: "File eksekusi bukan dokumen — CDR tidak dapat merekonstruksi. Karantina dan jangan diteruskan ke pengguna." }
  };
}

export function analyzePe(buf) {
  const lfa = buf.length > 0x40 ? buf.readUInt32LE(0x3c) : 0;
  const isPe = lfa > 0 && lfa + 24 < buf.length && buf.toString("latin1", lfa, lfa + 4) === "PE\0\0";
  const info = { pe: isPe };
  if (isPe) {
    const machine = buf.readUInt16LE(lfa + 4), nsec = buf.readUInt16LE(lfa + 6), chars = buf.readUInt16LE(lfa + 22), optSize = buf.readUInt16LE(lfa + 20);
    info.arsitektur = { 0x14c: "x86", 0x8664: "x64", 0xaa64: "ARM64" }[machine] || "0x" + machine.toString(16);
    info.dll = !!(chars & 0x2000);
    info.waktu_kompilasi = new Date(buf.readUInt32LE(lfa + 8) * 1000).toISOString();
    const sec = lfa + 24 + optSize;
    info.section = Array.from({ length: Math.min(nsec, 32) }, (_, i) => buf.toString("latin1", sec + i * 40, sec + i * 40 + 8).replace(/\0+$/, ""));
  }
  const str = strings(buf);
  const apis = [...new Set(str.match(PE_SUSPICIOUS_API) || [])];
  const packed = (info.section || []).some(s => /^(UPX\d|\.aspack|\.packed|\.themida|MPRESS)/i.test(s));
  const sev = apis.length >= 3 || packed ? 80 : 65;
  return {
    kind: "pe", kindLabel: isPe ? `Windows ${info.dll ? "DLL" : "executable"} (${info.arsitektur})` : "Executable DOS/MZ",
    verdict: { result: "suspicious", severity: sev, confidence: apis.length >= 3 ? 0.75 : 0.6, reference: "TL pe-analyzer",
      detail: `File eksekusi dari sumber tak tepercaya.${packed ? " Ter-pack (" + info.section.join(",") + ")." : ""}${apis.length ? " API berisiko: " + apis.join(", ") + "." : ""} Analisis dinamis (sandbox) disarankan.` },
    iocGroups: [{ context: "string di executable", active: true, text: str }],
    details: { ...info, api_berisiko: apis },
    cdr: { blocked: "File eksekusi bukan dokumen — CDR tidak dapat merekonstruksi. Karantina." }
  };
}

export function analyzeScript(buf, name) {
  const code = buf.toString("utf8");
  const behaviours = CODE_SUSPICIOUS.filter(([, re]) => re.test(code)).map(([n]) => n);
  return {
    kind: "script", kindLabel: `Skrip (${name.split(".").pop().toLowerCase()})`,
    verdict: behaviours.length >= 2
      ? { result: "malicious", severity: 85, confidence: 0.8, detail: "Skrip: " + behaviours.join("; ") + ".", reference: "TL script-analyzer" }
      : { result: "suspicious", severity: behaviours.length ? 70 : 50, confidence: 0.6, detail: behaviours.length ? "Skrip: " + behaviours.join("; ") + "." : "File skrip yang langsung dieksekusi Windows; tidak ada pola berbahaya yang dikenali.", reference: "TL script-analyzer" },
    iocGroups: [{ context: "kode skrip", active: true, text: code }],
    details: { perilaku: behaviours, cuplikan: code.slice(0, 3000) },
    cdr: { blocked: "Skrip tidak boleh diteruskan ke pengguna. Karantina." }
  };
}

export function analyzeArchive(buf) {
  const z = readZip(buf);
  const enc = [...z.entries.values()].filter(e => e.encrypted).map(e => e.name);
  const files = z.names.filter(n => !n.endsWith("/"));
  const children = [];
  for (const n of files.slice(0, 20)) {
    const e = z.entries.get(n);
    if (e.encrypted || e.size > 15 * 1024 * 1024) continue;
    try { const b = z.read(n); if (b) children.push({ name: n.split("/").pop(), buf: b }); } catch { /* entri rusak dilewati */ }
  }
  return {
    kind: "zip", kindLabel: "Arsip ZIP",
    verdict: enc.length
      ? { result: "suspicious", severity: 60, confidence: 0.7, detail: `Arsip berisi ${enc.length} file terenkripsi (teknik umum untuk lolos dari pemindai).`, reference: "TL archive-analyzer" }
      : { result: "unknown", severity: 0, confidence: 0.3, detail: `${files.length} file di dalam arsip; masing-masing dianalisis terpisah.`, reference: "TL archive-analyzer" },
    iocGroups: [], children,
    details: { isi: files.slice(0, 200), terenkripsi: enc },
    cdr: { blocked: "Arsip tidak direkonstruksi utuh — jalankan CDR per file di dalamnya." }
  };
}

export function analyzeImage(buf, type) {
  return {
    kind: "image", kindLabel: `Gambar ${type}`,
    verdict: { result: "unknown", severity: 0, confidence: 0.2, reference: "TL file-type",
      detail: "Gambar/screenshot: OCR belum tersedia di server ini. Salin teksnya ke kartu Pesan / Email agar aturan phishing bisa dijalankan." },
    iocGroups: [{ context: "metadata gambar", active: false, text: strings(buf, 8) }],
    details: { ukuran: buf.length },
    cdr: null
  };
}

export function analyzeUnknown(buf) {
  return {
    kind: "binary", kindLabel: "Biner tidak dikenal",
    verdict: { result: "unknown", severity: 0, confidence: 0.2, detail: "Format tidak dikenali oleh analyzer. Unknown ≠ aman.", reference: "TL file-type" },
    iocGroups: [{ context: "string di file", active: false, text: strings(buf, 6) }],
    details: { ukuran: buf.length },
    cdr: { blocked: "Format tidak dikenal — tidak dapat direkonstruksi. Karantina." }
  };
}
