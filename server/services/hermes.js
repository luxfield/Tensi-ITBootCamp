// Analisis AI: pemeriksaan bukti langkah demi langkah + jawaban chat (pakai AI bila dikonfigurasi, selain itu aturan bawaan).
import { score } from "../../shared/scoring.js";
import { sourceByKey } from "../../shared/sources.js";
import * as AI from "./ai.js";

// Nama langkah & label hasil yang mudah dibaca (ditampilkan di log Hermes).
const STEP = {
  wazuh_get_alerts: "Tensi sedang membaca log komputer (Wazuh)", malware_scan: "Tensi sedang memeriksa berkas", content_scan: "Tensi sedang memeriksa pesan/email",
  phone_check: "Tensi sedang memeriksa nomor HP", osint_lookup: "Tensi sedang mencocokkan dengan daftar ancaman", report_generate: "Tensi sedang menghitung skor dan menyusun laporan"
};
const RES = { malicious: "berbahaya", suspicious: "mencurigakan", unknown: "belum dikenali", benign: "aman" };
const line = (i, ref) => `[${RES[i.result] || i.result}] ${i.indicator}: ${i.detail}${ref ? ` (${i.reference})` : ""}`;

/**
 * Bangun log orkestrasi untuk dianimasikan di browser. Entri: {kind:'think'|'tool'|'obs', text, tool?, args?}
 * @param enriched hasil pengayaan IOC (osint_lookup / phone_check) yang sudah dijalankan sebelum ini
 */
export async function orchestrate(st, enriched = []) {
  const log = [{ kind: "think", text: "Tensi sedang memeriksa bukti satu per satu dan mencari kesamaan di antaranya…" }];
  const bySrc = new Map();
  st.evidence.forEach(e => { if (!bySrc.has(e.source)) bySrc.set(e.source, []); bySrc.get(e.source).push(e); });
  for (const [src, items] of bySrc) {
    if (src === "osint" || src === "phone") continue;
    const tool = sourceByKey[src]?.tool;
    log.push({ kind: "tool", tool: STEP[tool] || "Tensi sedang memeriksa bukti", args: `${items.length} temuan` });
    items.slice(0, 25).forEach(i => log.push({ kind: "obs", text: line(i) }));
    if (items.length > 25) log.push({ kind: "obs", text: `… dan ${items.length - 25} temuan lain` });
  }
  if (enriched.length) {
    log.push({ kind: "think", text: `Tensi sedang mengecek ${enriched.length} alamat/nomor yang belum dikenal ke daftar ancaman…` });
    for (const tool of ["osint_lookup", "phone_check"]) {
      const list = enriched.filter(e => e.tool === tool);
      if (!list.length) continue;
      log.push({ kind: "tool", tool: STEP[tool], args: list.map(e => e.indicator).slice(0, 6).join(", ") + (list.length > 6 ? ", …" : "") });
      list.forEach(e => log.push({ kind: "obs", text: line(e, true) }));
    }
  }
  for (const [src, items] of bySrc) {
    if (src !== "osint" && src !== "phone") continue;
    const manual = items.filter(i => !enriched.some(e => e.indicator === i.indicator));
    if (!manual.length) continue;
    log.push({ kind: "tool", tool: STEP[sourceByKey[src].tool], args: `${manual.length} yang Anda kirim` });
    manual.forEach(i => log.push({ kind: "obs", text: line(i) }));
  }
  const cdrable = st.artifacts.filter(a => a.cdr && !a.cdr.job);
  if (cdrable.length) log.push({ kind: "think", text: `Catatan: ${cdrable.length} dokumen belum dibersihkan (${cdrable.map(a => a.name).join(", ")}). Bersihkan di langkah 3 sebelum dibagikan ke orang lain. Program atau skrip tidak bisa dibersihkan, jadi dikarantina.` });
  const risk = score(st.evidence);
  log.push({ kind: "tool", tool: STEP.report_generate, args: "" });
  log.push({ kind: "think", text: `Selesai. Skor risiko ${risk.score}/100 (${risk.level}).` +
    (risk.corr.length ? ` Ada ${risk.corr.length} jejak yang sama di beberapa bukti, jadi bukti-bukti ini saling menguatkan.` : "") +
    (risk.unknown.length ? ` ${risk.unknown.length} bukti belum dikenali sistem. Itu belum tentu aman.` : "") +
    (st.responses.length ? ` Ada ${st.responses.length} usulan tindakan yang menunggu persetujuan Anda.` : " Belum ada yang perlu diblokir.") });
  if (AI.enabled()) {
    const c = AI.getConfig();
    log.push({ kind: "tool", tool: `Tensi sedang meminta ringkasan ke AI (${c.model})`, args: "" });
    try { log.push({ kind: "think", text: await AI.chat(systemPrompt({ ...st, risk }), [{ role: "user", content: "Ringkas hasil pemeriksaan ini dalam maksimal 6 kalimat sederhana, lalu sebutkan langkah berikutnya untuk petugas." }]) }); }
    catch (e) { log.push({ kind: "obs", text: "⚠ AI tidak bisa dihubungi, memakai aturan bawaan: " + e.message }); }
  }
  return { log, risk };
}

export function systemPrompt(st) {
  const r = st.risk;
  return `Anda asisten AI untuk analis keamanan di Adhyaksa ThreatLens. Jawab dalam bahasa Indonesia yang sederhana dan mudah dipahami orang awam. Kalimat pendek, tanpa basa-basi. Hindari istilah teknis; kalau terpaksa dipakai, jelaskan artinya. Pakai HANYA bukti di bawah, jangan mengarang. Ingat: bukti yang belum dikenali belum tentu aman; dokumen berbahaya dibersihkan dulu sebelum dibagikan; tindakan hanya dijalankan setelah petugas menyetujui.
Skor: ${r ? r.score + " (" + r.level + ")" : "belum dihitung"}
Kasus: ${st.case?.code || ""} ${st.case?.title || ""}
Bukti: ${JSON.stringify(st.evidence.slice(0, 80).map(e => ({ source: e.source, indicator: e.indicator, result: e.result, detail: e.detail, reference: e.reference })))}
Usulan tindakan: ${JSON.stringify((st.responses || []).map(r => r.action))}`;
}

/** Jawaban lokal berbasis aturan (dipakai bila AI tidak aktif atau gagal). */
export function localAnswer(question, st) {
  const r = st.risk;
  if (!r) return "Jalankan analisis dulu supaya saya punya bukti untuk dirangkum.";
  const q = question.toLowerCase();
  if (/unknown|aman|tidak terdeteksi|dikenali/.test(q)) return r.unknown.length ? `Ada ${r.unknown.length} bukti yang belum dikenali sistem (${r.unknown.join(", ")}). Artinya belum ada datanya, bukan berarti aman. Sebaiknya tambah bukti lain dulu sebelum menyimpulkan.` : "Semua bukti di kasus ini sudah dikenali sistem.";
  if (/skor|risiko|level|tinggi|bahaya/.test(q)) return `Skor ${r.score}/100 (${r.level}). Skor ini berasal dari bukti paling berbahaya (${r.base}), ditambah ${r.bonus} karena ada bukti yang saling menguatkan.`;
  if (/korelasi|ioc|sama|terkait/.test(q)) return r.corr.length ? "Jejak yang muncul di beberapa bukti: " + r.corr.map(c => `${c.ioc} (${c.sources.length} sumber)`).join("; ") + ". Ini tanda bukti-bukti tersebut berasal dari serangan yang sama." : "Belum ada jejak yang sama di lebih dari satu bukti.";
  if (/blok|isolasi|respon|rekomendasi|tindak|lakukan|harus/.test(q) && st.responses?.length) return "Usulan tindakan: " + st.responses.map(r => r.action).join("; ") + ". Semuanya menunggu persetujuan Anda di langkah 4.";
  if (/blok|isolasi|respon|rekomendasi|tindak|lakukan|harus/.test(q)) return "Belum ada tindakan yang diusulkan karena tidak ada bukti berbahaya. Simpan bukti dan laporan sebagai arsip.";
  if (/cdr|bersih|watermark|makro|macro|netral/.test(q)) return "Membersihkan dokumen berarti membuang makro, JavaScript, objek tersembunyi, dan tautan luar, lalu menyusun ulang isinya jadi PDF biasa dengan watermark. Program seperti .exe tidak bisa dibersihkan, jadi dikarantina.";
  if (/eicar|dummy/.test(q)) return "EICAR adalah file uji untuk antivirus, bukan virus sungguhan. Gunanya untuk mengecek apakah deteksi berjalan. Cukup dikarantina.";
  if (/usb|hid|flashdisk/.test(q)) { const u = st.evidence.filter(e => e.type === "usb-hid"); return u.length ? "Perangkat USB di bukti: " + u.map(e => `${e.indicator} (${RES[e.result] || e.result}): ${e.detail}`).join("; ") : "Belum ada bukti perangkat USB. Kirim log Wazuh dari komputer korban dulu."; }
  return "Saya bisa menjelaskan skor risiko, bukti yang belum dikenali, jejak yang sama antar bukti, cara membersihkan dokumen, atau tindakan yang disarankan. Silakan tanya salah satunya.";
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
