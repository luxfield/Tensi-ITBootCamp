// Hermes Agent: orkestrasi MCP tools + jawaban chat (LLM bila dikonfigurasi, selain itu mesin aturan lokal).
import { score } from "../../shared/scoring.js";
import { sourceByKey } from "../../shared/sources.js";
import * as AI from "./ai.js";

/**
 * Bangun log orkestrasi untuk dianimasikan di browser. Entri: {kind:'think'|'tool'|'obs', text, tool?, args?}
 * @param enriched hasil pengayaan IOC (osint_lookup / phone_check) yang sudah dijalankan sebelum ini
 */
export async function orchestrate(st, enriched = []) {
  const log = [{ kind: "think", text: "Hermes: Saya merangkum bukti dari analyzer dan threat intel — tidak menggantikannya. Memilih tool berdasarkan sumber bukti." }];
  const bySrc = new Map();
  st.evidence.forEach(e => { if (!bySrc.has(e.source)) bySrc.set(e.source, []); bySrc.get(e.source).push(e); });
  for (const [src, items] of bySrc) {
    if (src === "osint" || src === "phone") continue;
    log.push({ kind: "tool", tool: sourceByKey[src]?.tool || "lookup", args: `${items.length} bukti` });
    items.slice(0, 25).forEach(i => log.push({ kind: "obs", text: `[${i.result}] ${i.indicator} — ${i.detail}` }));
    if (items.length > 25) log.push({ kind: "obs", text: `… ${items.length - 25} bukti lain` });
  }
  if (enriched.length) {
    log.push({ kind: "think", text: `Hermes: ${enriched.length} IOC belum dicek reputasinya. Memeriksa ke threat intel / watchlist.` });
    for (const tool of ["osint_lookup", "phone_check"]) {
      const list = enriched.filter(e => e.tool === tool);
      if (!list.length) continue;
      log.push({ kind: "tool", tool, args: list.map(e => e.indicator).slice(0, 6).join(", ") + (list.length > 6 ? ", …" : "") });
      list.forEach(e => log.push({ kind: "obs", text: `[${e.result}] ${e.indicator} — ${e.detail} (${e.reference})` }));
    }
  }
  for (const [src, items] of bySrc) {
    if (src !== "osint" && src !== "phone") continue;
    const manual = items.filter(i => !enriched.some(e => e.indicator === i.indicator));
    if (!manual.length) continue;
    log.push({ kind: "tool", tool: sourceByKey[src].tool, args: `${manual.length} bukti dari analis` });
    manual.forEach(i => log.push({ kind: "obs", text: `[${i.result}] ${i.indicator} — ${i.detail}` }));
  }
  const cdrable = st.artifacts.filter(a => a.cdr && !a.cdr.job);
  if (cdrable.length) log.push({ kind: "think", text: `Hermes: ${cdrable.length} file belum dinetralkan (${cdrable.map(a => a.name).join(", ")}). Jalankan cdr_sanitize di langkah 5 sebelum diteruskan ke pengguna — termasuk yang unknown. File eksekusi/skrip dikarantina.` });
  const risk = score(st.evidence);
  log.push({ kind: "tool", tool: "report_generate", args: "" });
  log.push({ kind: "think", text: `Hermes: Skor risiko ${risk.score}/100 (${risk.level}). ${risk.corr.length} IOC muncul di ≥2 sumber.` +
    (risk.unknown.length ? ` ${risk.unknown.length} bukti berstatus unknown — itu bukan berarti aman.` : "") +
    (st.responses.length ? ` ${st.responses.length} usulan Active Response menunggu otorisasi petugas.` : " Belum ada indikator yang layak diblokir.") });
  if (AI.enabled()) {
    const c = AI.getConfig();
    log.push({ kind: "tool", tool: `LLM ${c.provider}/${c.model}`, args: "ringkasan investigasi" });
    try { log.push({ kind: "think", text: await AI.chat(systemPrompt({ ...st, risk }), [{ role: "user", content: "Buat ringkasan investigasi singkat (maks 6 kalimat) dan langkah selanjutnya untuk petugas." }]) }); }
    catch (e) { log.push({ kind: "obs", text: "⚠ LLM gagal, memakai mesin aturan lokal: " + e.message }); }
  }
  return { log, risk };
}

export function systemPrompt(st) {
  const r = st.risk;
  return `Anda adalah Hermes, AI agent blue team Adhyaksa ThreatLens. Jawab dalam bahasa Indonesia, ringkas. Gunakan HANYA bukti di bawah; jangan mengarang. Ingat: unknown bukan berarti aman; lampiran dokumen dinetralkan dengan CDR (cdr_sanitize); Active Response hanya setelah otorisasi petugas.
Skor: ${r ? r.score + " (" + r.level + ")" : "belum dihitung"}
Kasus: ${st.case?.code || ""} ${st.case?.title || ""}
Bukti: ${JSON.stringify(st.evidence.slice(0, 80).map(e => ({ source: e.source, indicator: e.indicator, result: e.result, detail: e.detail, reference: e.reference })))}
Usulan Active Response: ${JSON.stringify((st.responses || []).map(r => r.action))}`;
}

/** Jawaban lokal berbasis aturan (dipakai bila LLM tidak aktif atau gagal). */
export function localAnswer(question, st) {
  const r = st.risk;
  if (!r) return "Jalankan investigasi dulu agar saya punya bukti untuk dirangkum.";
  const q = question.toLowerCase();
  if (/unknown|aman|tidak terdeteksi/.test(q)) return r.unknown.length ? `Ada ${r.unknown.length} bukti berstatus unknown (${r.unknown.join(", ")}). Itu berarti engine tidak punya data, bukan berarti aman. Saran: tambah bukti (sandbox, WHOIS, log proxy) sebelum menyimpulkan.` : "Tidak ada bukti unknown pada kasus ini.";
  if (/skor|risiko|level/.test(q)) return `Skor ${r.score}/100 (${r.level}). Dasar: bukti terkuat ${r.base}, bonus korelasi ${r.bonus}.`;
  if (/korelasi|ioc/.test(q)) return r.corr.length ? "IOC lintas sumber: " + r.corr.map(c => `${c.ioc} (${c.sources.join("+")})`).join("; ") : "Belum ada IOC yang muncul di lebih dari satu sumber.";
  if (/blok|isolasi|respon|rekomendasi|tindak/.test(q) && st.responses?.length) return "Usulan Active Response: " + st.responses.map(r => `${r.action} (${r.why})`).join(" | ") + " Semua menunggu otorisasi Anda di langkah 6.";
  if (/blok|isolasi|respon|rekomendasi|tindak/.test(q)) return "Rekomendasi hanya usulan. Active Response dijalankan setelah Anda mengotorisasinya di langkah 6. Periksa dulu apakah targetnya benar-benar terbukti, bukan whitelist atau unknown.";
  if (/cdr|bersih|watermark|makro|macro|netral/.test(q)) return "CDR (cdr_sanitize) membuang makro VBA, JavaScript PDF, objek OLE, dan tautan eksternal, lalu membangun ulang isi menjadi PDF datar ber-watermark. Lakukan juga untuk file 'unknown' (zero trust). File eksekusi seperti EICAR tidak bisa direkonstruksi — karantina.";
  if (/eicar|dummy/.test(q)) return "EICAR adalah file uji standar anti-malware, bukan malware nyata. Gunanya memvalidasi pipeline deteksi; karantina saja, tidak perlu Active Response jaringan.";
  if (/usb|hid/.test(q)) { const u = st.evidence.filter(e => e.type === "usb-hid"); return u.length ? "Perangkat USB di bukti: " + u.map(e => `${e.indicator} [${e.result}] — ${e.detail}`).join("; ") : "Belum ada bukti perangkat USB. Impor alert Wazuh/Hardware-Guard di kartu Endpoint."; }
  return "Saya bisa menjelaskan skor, korelasi IOC, bukti unknown, CDR, USB/HID, atau rekomendasi respons. Coba tanyakan salah satunya.";
}

/** @returns {Promise<{answer:string, mode:'llm'|'lokal', warning?:string}>} */
export async function answer(question, history, st) {
  if (AI.enabled() && st.evidence.length) {
    try {
      const msgs = [...(history || []).slice(-6), { role: "user", content: question }]
        .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
      return { answer: await AI.chat(systemPrompt(st), msgs), mode: "llm" };
    } catch (e) {
      return { answer: localAnswer(question, st), mode: "lokal", warning: "LLM gagal, memakai mesin aturan lokal: " + e.message };
    }
  }
  return { answer: localAnswer(question, st), mode: "lokal" };
}
