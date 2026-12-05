// Laporan Hasil Investigasi (PDF resmi): kop surat + logo, nomor laporan, klasifikasi RAHASIA,
// tabel bukti & temuan, kesimpulan, rekomendasi, jejak audit, dan blok tanda tangan.
// Ditulis tanpa library: font standar PDF (Helvetica/Courier), logo PNG di-embed dengan zlib bawaan Node.
// Identitas kop bisa diatur lewat .env: ORG_NAME, ORG_UNIT, ORG_ADDRESS, ORG_CITY.
import { readFileSync } from "node:fs";
import { inflateSync, deflateSync } from "node:zlib";
import { ascii } from "../../shared/pdf.js";
import { sourceByKey } from "../../shared/sources.js";
import { riskVerdict } from "../../shared/scoring.js";

// ---------- metrik font (lebar glyph ASCII 32..126, satuan 1/1000 em) ----------
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
  667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,
  556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HELVB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,
  722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,
  556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const FONT = { R: "F1", B: "F2", I: "F3", M: "F4" };
const width = (s, f, size) => {
  if (f === "M") return s.length * 600 * size / 1000;
  const t = f === "B" ? HELVB : HELV;
  let w = 0;
  for (let i = 0; i < s.length; i++) w += t[s.charCodeAt(i) - 32] ?? 556;
  return w * size / 1000;
};
const esc = s => s.replace(/[\\()]/g, "\\$&");
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(v => v.toFixed(3)).join(" "); };

/** Pecah teks menjadi baris yang muat di lebar maxW (kata terlalu panjang, mis. hash, dipotong per karakter). */
function wrap(text, f, size, maxW) {
  const out = [];
  for (const para of ascii(text ?? "").split("\n")) {
    let line = "";
    for (let word of para.split(" ")) {
      while (width(word, f, size) > maxW) {
        let n = word.length;
        while (n > 1 && width((line ? line + " " : "") + word.slice(0, n), f, size) > maxW) n--;
        if (n <= 1 && line) { out.push(line); line = ""; continue; }
        out.push((line ? line + " " : "") + word.slice(0, n)); line = ""; word = word.slice(n);
      }
      const t = line ? line + " " + word : word;
      if (width(t, f, size) > maxW && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

// ---------- logo PNG -> XObject (RGB + SMask alfa) ----------
let LOGO;
function loadLogo() {
  if (LOGO !== undefined) return LOGO;
  LOGO = null;
  try {
    const b = readFileSync(new URL("../../client/public/brand/logo-full.png", import.meta.url));
    let p = 8, w = 0, h = 0, ch = 0;
    const idat = [];
    while (p < b.length) {
      const len = b.readUInt32BE(p), type = b.toString("latin1", p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
      if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12] !== 0) return LOGO; ch = d[9] === 6 ? 4 : d[9] === 2 ? 3 : 0; }
      else if (type === "IDAT") idat.push(d);
      else if (type === "IEND") break;
      p += 12 + len;
    }
    if (!ch) return LOGO;
    const raw = inflateSync(Buffer.concat(idat)), stride = w * ch, px = Buffer.alloc(h * stride);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (stride + 1)], s = y * (stride + 1) + 1, o = y * stride;
      for (let x = 0; x < stride; x++) {
        const a = x >= ch ? px[o + x - ch] : 0, up = y ? px[o - stride + x] : 0, ul = y && x >= ch ? px[o - stride + x - ch] : 0;
        let v = raw[s + x];
        if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
        else if (f === 4) { const q = a + up - ul, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - ul); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : ul; }
        px[o + x] = v & 255;
      }
    }
    // perkecil 2x (cukup tajam untuk cetak, ukuran PDF tetap kecil)
    const W = w >> 1, H = h >> 1, col = Buffer.alloc(W * H * 3), al = Buffer.alloc(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let sa = 0; const sc = [0, 0, 0];
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const i = ((y * 2 + dy) * w + (x * 2 + dx)) * ch, a = ch === 4 ? px[i + 3] : 255;
        sa += a; for (let k = 0; k < 3; k++) sc[k] += px[i + k] * a;
      }
      const j = y * W + x;
      for (let k = 0; k < 3; k++) col[j * 3 + k] = sa ? Math.round(sc[k] / sa) : 255;
      al[j] = sa >> 2;
    }
    LOGO = { w: W, h: H, rgb: deflateSync(col), alpha: deflateSync(al) };
  } catch { LOGO = null; }
  return LOGO;
}

// ---------- tata letak halaman ----------
const PW = 595, PH = 842, L = 56, R = 539, CW = R - L, BOTTOM = 70;
const INK = "#111827", MUTED = "#4b5563", LINE = "#cbd5e1", RED = "#b91c1c";
const RES = { malicious: ["BERBAHAYA", "#b91c1c"], suspicious: ["MENCURIGAKAN", "#b45309"], benign: ["AMAN", "#15803d"], unknown: ["TIDAK DIKETAHUI", "#475569"] };
const RANK = { malicious: 3, suspicious: 2, unknown: 1, benign: 0 };
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const parseTs = ts => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(ts || ""); return m ? { y: +m[1], mo: +m[2], d: +m[3], hh: m[4], mm: m[5] } : null; };
const tanggal = ts => { const t = parseTs(ts); return t ? `${t.d} ${BULAN[t.mo - 1]} ${t.y}` : ts || "-"; };
const tanggalJam = ts => { const t = parseTs(ts); return t ? `${tanggal(ts)}, pukul ${t.hh || "00"}.${t.mm || "00"}` : ts || "-"; };

function makeDoc(head) {
  const pages = [];
  let c, y;
  const d = {
    get y() { return y; }, set y(v) { y = v; },
    raw: s => c.push(s),
    text(x, yy, s, { f = "R", size = 9.5, color = INK, tw = 0 } = {}) {
      c.push(`BT ${rgb(color)} rg /${FONT[f]} ${size} Tf ${tw.toFixed(3)} Tw ${x.toFixed(2)} ${yy.toFixed(2)} Td (${esc(ascii(s))}) Tj ET`);
    },
    center(x0, x1, yy, s, o = {}) { const t = ascii(s); d.text((x0 + x1) / 2 - width(t, o.f || "R", o.size || 9.5) / 2, yy, t, o); },
    right(x, yy, s, o = {}) { const t = ascii(s); d.text(x - width(t, o.f || "R", o.size || 9.5), yy, t, o); },
    line(x1, y1, x2, y2, w = 0.6, color = LINE) { c.push(`${w} w ${rgb(color)} RG ${x1} ${y1.toFixed(2)} m ${x2} ${y2.toFixed(2)} l S`); },
    rect(x, yy, w, h, { fill, stroke, lw = 0.6 } = {}) {
      c.push(`${fill ? rgb(fill) + " rg " : ""}${stroke ? lw + " w " + rgb(stroke) + " RG " : ""}${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${fill && stroke ? "B" : fill ? "f" : "S"}`);
    },
    image(x, yy, w, h) { if (loadLogo()) c.push(`q ${w} 0 0 ${h} ${x} ${yy} cm /Im1 Do Q`); },
    newPage() { c = []; pages.push(c); y = PH - 50; head(d, pages.length); },
    ensure(h) { if (y - h < BOTTOM) d.newPage(); },
    pages
  };
  return d;
}


/**
 * Ringkasan laporan dalam bahasa sederhana. Dipakai PDF dan pratinjau di halaman Laporan,
 * jadi yang dilihat di layar sama dengan yang diunduh.
 */
export function reportBrief(st, meta) {
  const c = st.case, r = st.risk;
  const t0 = parseTs(meta.now) || { y: new Date().getFullYear(), mo: new Date().getMonth() + 1 };
  const nomor = `LHI/${c.code}/${ROMAN[t0.mo - 1]}/${t0.y}`;
  const rv = riskVerdict(r);
  const vk = rv ? rv.key : "none";
  const finalV = c.verdict === "auto" ? (r ? r.level : "-") : c.verdict;
  const evidence = st.evidence.slice().sort((a, b) => RANK[b.result] - RANK[a.result] || b.severity - a.severity);
  const flagged = evidence.filter(e => e.result === "malicious" || e.result === "suspicious").length;

  // ---- I. Ringkasan untuk pimpinan (bahasa sederhana) ----
  const approved = st.responses.filter(x => st.decisions[x.id]?.decision === "approve");
  const pendingR = st.responses.filter(x => !st.decisions[x.id]);
  const cleaned = st.artifacts.filter(a => a.cdr?.job);
  const worst = evidence.filter(e => e.result === "malicious").slice(0, 3);
  const bahaya = !rv ? "Belum bisa dinilai karena analisis belum dijalankan." : `${rv.label} (skor ${r.score} dari 100). ${rv.text}`;
  // fakta sederhana dari bukti: berapa alamat penyerang, berkas berbahaya, perangkat terkena, dll.
  const bad = evidence.filter(e => e.result === "malicious" || e.result === "suspicious");
  const cnt = re => new Set(bad.filter(e => re.test(e.type)).map(e => e.indicator)).size;
  const hosts = [...new Set(bad.map(e => e.host).filter(h => h && h !== "-"))];
  const fakta = [
    cnt(/^(domain|ip|url)$/) && cnt(/^(domain|ip|url)$/) + " alamat situs/IP milik penyerang",
    cnt(/^(hash|file|macro)/) && cnt(/^(hash|file|macro)/) + " berkas berbahaya",
    cnt(/^email/) && "email palsu (pengirim menyamar)",
    cnt(/^usb/) && "perangkat USB berbahaya",
    hosts.length && hosts.length + " komputer terkena (" + hosts.join(", ") + ")"
  ].filter(Boolean);
  const terjadi = [
    c.summary || (flagged ? "Ditemukan tanda-tanda serangan siber pada bukti yang diperiksa." : "Tidak ditemukan tanda serangan pada bukti yang diperiksa."),
    `Dari ${evidence.length} hal yang diperiksa, ${flagged} menunjukkan tanda serangan.${fakta.length ? " Yang ditemukan: " + fakta.join(", ") + "." : ""} Rinciannya ada di Lampiran B.`
  ];
  const plain = x => x.action.replace(/\s*\([^)]*\)/g, "").replace(/\s+di DNS$/i, "").trim();
  const dilakukan = [
    `Bukti dikumpulkan dan diperiksa: ${st.artifacts.length} berkas/data.`,
    ...approved.map(x => "Disetujui dan dijalankan: " + plain(x) + "."),
    ...cleaned.map(a => a.cdr.job.status === "clean" ? `Dokumen ${a.name} dibersihkan dari kode berbahaya.` : `Dokumen ${a.name} dikarantina.`)
  ];
  const keputusan = [
    ...pendingR.map(x => "Menunggu persetujuan: " + plain(x) + "."),
    ...(vk === "risk" ? ["Mengizinkan perangkat yang terkena dicabut dari jaringan sampai bersih.", "Meminta pegawai mengganti password akun yang dipakai di perangkat tersebut.", "Mengedarkan imbauan kepada pegawai tentang modus serangan ini."]
      : vk === "watch" ? ["Menyetujui pemantauan tambahan selama 7 hari."]
      : vk === "unknown" ? ["Meminta tim melengkapi bukti sebelum kasus ditutup."] : ["Tidak ada keputusan khusus yang diperlukan. Kasus dapat ditutup."])
  ];
  const pending = st.responses.filter(x => !st.decisions[x.id]).length;
  const rec = !r ? ["Selesaikan analisis sebelum laporan ini dipakai sebagai dasar keputusan."]
    : vk === "risk" ? [
      "Putuskan perangkat yang terdampak dari jaringan sampai pembersihan selesai.",
      "Blokir domain, alamat IP, dan hash berbahaya di firewall, proxy, server email, dan antivirus.",
      "Ganti password semua akun yang pernah dipakai di perangkat terdampak.",
      "Periksa komputer lain untuk indikator yang sama.",
      "Sampaikan modus serangan ini kepada pegawai agar tidak terulang."]
    : vk === "watch" ? [
      "Pantau perangkat dan akun terkait selama 7 hari ke depan.",
      "Masukkan indikator mencurigakan ke daftar pantau SIEM.",
      "Lengkapi bukti bila ada, lalu analisis ulang."]
    : vk === "unknown" ? [
      "Jangan dulu menyatakan aman: sebagian bukti tidak dikenali sistem.",
      "Tambahkan bukti lain (log, email asli, hasil sandbox), lalu analisis ulang."]
    : ["Tidak perlu tindakan pemulihan. Simpan bukti dan laporan ini sebagai arsip."];
  if (pending) rec.push(`Masih ada ${pending} usulan tindakan yang belum diputuskan.`);
  return { nomor, verdict: rv, score: r ? r.score : null, level: r ? r.level : null, finalV, evidence, flagged,
    terjadi, bahaya, dilakukan, keputusan, rec, org: meta.org, unit: meta.unit, address: meta.address, city: meta.city,
    tanggal: tanggal(meta.now), code: c.code, title: c.title, approver: c.approver };
}

/** @param st state kasus  @param meta { org, unit, address, city, ai, now } */
export function officialReportPdf(st, meta) {
  const c = st.case, r = st.risk;
  const t0 = parseTs(meta.now) || { y: new Date().getFullYear(), mo: new Date().getMonth() + 1 };
  const nomor = `LHI/${c.code}/${ROMAN[t0.mo - 1]}/${t0.y}`;
  const rv = riskVerdict(r);
  const vk = rv ? rv.key : "none";
  const tone = { risk: "#b91c1c", watch: "#b45309", safe: "#15803d", unknown: "#475569", none: "#475569" }[vk];
  const finalV = c.verdict === "auto" ? (r ? r.level : "-") : c.verdict;
  const title = s => sourceByKey[s]?.title || s;

  const d = makeDoc((d, n) => {
    d.center(0, PW, PH - 24, "RAHASIA", { f: "B", size: 9, color: RED });
    if (n === 1) {
      // kop surat
      d.image(L, PH - 120, 61, 70);
      const x0 = L + 66;
      d.center(x0, R, PH - 64, meta.org.toUpperCase(), { f: "B", size: 14 });
      d.center(x0, R, PH - 80, meta.unit.toUpperCase(), { f: "B", size: 11.5 });
      d.center(x0, R, PH - 94, meta.address, { size: 8.5, color: MUTED });
      d.center(x0, R, PH - 106, "Platform investigasi Adhyaksa ThreatLens", { f: "I", size: 8, color: MUTED });
      d.line(L, PH - 126, R, PH - 126, 2.2, INK);
      d.line(L, PH - 130, R, PH - 130, 0.7, INK);
      d.y = PH - 160;
    } else {
      d.image(L, PH - 64, 19, 22);
      d.text(L + 26, PH - 52, "LAPORAN HASIL INVESTIGASI INSIDEN SIBER", { f: "B", size: 8.5 });
      d.text(L + 26, PH - 62, meta.org, { size: 7.5, color: MUTED });
      d.right(R, PH - 52, "Nomor: " + nomor, { size: 7.5, color: MUTED });
      d.line(L, PH - 70, R, PH - 70, 0.8, INK);
      d.y = PH - 92;
    }
  });

  // ---- blok-blok isi ----
  const para = (s, { size = 9.5, f = "R", color = INK, indent = 0, justify = true, gap = 4 } = {}) => {
    const lh = size * 1.42, maxW = CW - indent;
    const lines = wrap(s, f, size, maxW);
    lines.forEach((ln, i) => {
      d.ensure(lh);
      const sp = (ln.match(/ /g) || []).length, last = i === lines.length - 1 || lines[i + 1] === "";
      const tw = justify && !last && sp ? (maxW - width(ln, f, size)) / sp : 0;
      d.text(L + indent, d.y - size, ln, { f, size, color, tw: tw < 3 ? tw : 0 });
      d.y -= lh;
    });
    d.y -= gap;
  };
  const section = (no, label) => {
    d.ensure(60);
    d.y -= 6;
    d.rect(L, d.y - 17, CW, 17, { fill: "#eef2f7" });
    d.rect(L, d.y - 17, 3, 17, { fill: RED });
    d.text(L + 10, d.y - 12, `${no}.  ${label.toUpperCase()}`, { f: "B", size: 10, color: "#0f172a" });
    d.y -= 27;
  };
  const kv = rows => {
    for (const [k, v] of rows) {
      const lines = wrap(v || "-", "R", 9.5, CW - 150);
      d.ensure(lines.length * 13.5);
      d.text(L + 4, d.y - 9.5, k, { color: MUTED });
      d.text(L + 136, d.y - 9.5, ":", { color: MUTED });
      lines.forEach((ln, i) => d.text(L + 146, d.y - 9.5 - i * 13.5, ln));
      d.y -= lines.length * 13.5 + 1;
    }
    d.y -= 4;
  };
  const bullets = (items, { numbered = false } = {}) => {
    items.forEach((it, n) => {
      const lines = wrap(it, "R", 9.5, CW - 22);
      d.ensure(lines.length * 13.5);
      if (numbered) d.text(L + 4, d.y - 9.5, n + 1 + ".", { f: "B" });
      else d.rect(L + 7, d.y - 7.5, 3.2, 3.2, { fill: INK });
      lines.forEach((ln, i) => d.text(L + 20, d.y - 9.5 - i * 13.5, ln));
      d.y -= lines.length * 13.5 + 2;
    });
    d.y -= 4;
  };
  /** cols: [{h, w(pt)}]; sel: string | {t,f,size,color} | array (ditumpuk) */
  const table = (cols, rows, { size = 8.3 } = {}) => {
    const pad = 4, xs = [];
    let x = L;
    cols.forEach(cl => { xs.push(x); x += cl.w; });
    const head = () => {
      d.ensure(24);
      const h = size * 1.3 + pad * 2;
      d.rect(L, d.y - h, CW, h, { fill: "#1f2937" });
      cols.forEach((cl, i) => d.text(xs[i] + pad, d.y - pad - size, cl.h, { f: "B", size, color: "#ffffff" }));
      d.y -= h;
    };
    head();
    rows.forEach((row, ri) => {
      const cells = row.map((cell, i) => (Array.isArray(cell) ? cell : [cell]).map(sg => {
        const s = typeof sg === "object" && sg ? sg : { t: sg };
        const sz = s.size || size;
        return { ...s, sz, lines: wrap(String(s.t ?? "-"), s.f || "R", sz, cols[i].w - pad * 2).slice(0, 30) };
      }));
      const h = Math.max(...cells.map(sgs => sgs.reduce((a, s) => a + s.lines.length * s.sz * 1.3, 0))) + pad * 2;
      if (d.y - h < BOTTOM) { d.newPage(); head(); }
      if (ri % 2) d.rect(L, d.y - h, CW, h, { fill: "#f8fafc" });
      d.line(L, d.y - h, R, d.y - h, 0.5);
      cells.forEach((sgs, i) => {
        let yy = d.y - pad;
        for (const s of sgs) for (const ln of s.lines) { yy -= s.sz * 1.3; d.text(xs[i] + pad, yy + s.sz * 0.28, ln, { f: s.f || "R", size: s.sz, color: s.color || INK }); }
      });
      d.y -= h;
    });
    d.rect(L, d.y, CW, 0.01, { stroke: LINE });
    d.y -= 10;
  };
  const resCell = v => ({ t: (RES[v] || RES.unknown)[0], f: "B", color: (RES[v] || RES.unknown)[1] });

  // ===== Halaman 1: judul =====
  d.newPage();
  d.center(L, R, d.y, "LAPORAN HASIL INVESTIGASI INSIDEN SIBER", { f: "B", size: 13 });
  const tw = width("LAPORAN HASIL INVESTIGASI INSIDEN SIBER", "B", 13);
  d.line(PW / 2 - tw / 2, d.y - 3, PW / 2 + tw / 2, d.y - 3, 0.9, INK);
  d.center(L, R, d.y - 18, "Nomor: " + nomor, { size: 9.5 });
  d.y -= 40;

  const B = reportBrief(st, meta);
  const { evidence, flagged, terjadi, bahaya, dilakukan, keputusan } = B;
  section("I", "Ringkasan untuk pimpinan");
  para("Bagian ini merangkum isi laporan dalam bahasa sederhana. Rincian teknis ada di bagian berikutnya sebagai lampiran.", { size: 8.5, f: "I", color: MUTED, justify: false });
  const lead = (label, body) => {
    const items = Array.isArray(body) ? body : [body];
    const blocks = items.map(t => wrap(t, "R", 9.5, CW - 160));
    const h = blocks.reduce((a, b) => a + b.length * 13.5 + 2, 0) + 10;
    d.ensure(h);
    d.rect(L, d.y - h, CW, h, { fill: "#f8fafc", stroke: LINE });
    d.text(L + 8, d.y - 15, label, { f: "B", size: 9.5, color: "#0f172a" });
    let yy = d.y - 5;
    blocks.forEach(lines => {
      if (items.length > 1) d.rect(L + 150, yy - 10, 3, 3, { fill: INK });
      lines.forEach(ln => { yy -= 13.5; d.text(L + 158, yy + 3.5, ln); });
      yy -= 2;
    });
    d.y -= h + 4;
  };
  lead("Apa yang terjadi?", terjadi);
  lead("Seberapa berbahaya?", bahaya);
  lead("Apa yang sudah dilakukan?", dilakukan);
  lead("Yang perlu diputuskan", keputusan);
  d.y -= 4;

  section("II", "Identitas kasus");
  kv([
    ["Nomor kasus", c.code],
    ["Perihal", c.title || "(belum diberi judul)"],
    ["Tanggal kasus dibuka", tanggalJam(c.createdAt)],
    ["Tanggal laporan", tanggalJam(meta.now)],
    ["Unit pelaksana", `${meta.unit}, ${meta.org}`],
    ["Analis pemeriksa", c.approver || "(belum diisi)"],
    ["Alat bantu analisis", "Adhyaksa ThreatLens"],
    ["Klasifikasi", "RAHASIA, hanya untuk keperluan dinas"]
  ]);

  section("III", "Penilaian risiko");
  para("Skor 0 sampai 100 dihitung dari semua bukti. Makin banyak bukti yang saling menguatkan, makin tinggi skornya. Di atas 60 berarti serangan nyata.", { size: 9, color: MUTED });
  // kotak skor risiko
  d.ensure(78);
  const bh = 66, by = d.y - bh;
  d.rect(L, by, CW, bh, { fill: "#ffffff", stroke: tone, lw: 1.2 });
  d.rect(L, by, 96, bh, { fill: tone });
  d.center(L, L + 96, by + 30, r ? String(r.score) : "-", { f: "B", size: 26, color: "#ffffff" });
  d.center(L, L + 96, by + 14, "skor risiko / 100", { size: 7.5, color: "#ffffff" });
  d.text(L + 110, by + 46, r ? "Kesimpulan (tingkat " + r.level.toLowerCase() + ")" : "Kesimpulan", { size: 8, color: MUTED });
  const fit = (t, f, max, w) => Math.min(max, max * w / Math.max(1, width(ascii(t), f, max)));
  const lbl = rv ? rv.label : "Belum dianalisis", fin = `Kesimpulan akhir petugas: ${finalV}`;
  d.text(L + 110, by + 30, lbl, { f: "B", size: fit(lbl, "B", 14, 205), color: tone });
  d.text(L + 110, by + 12, fin, { f: "B", size: fit(fin, "B", 9, 205) });
  const stats = [["Barang bukti", st.artifacts.length], ["Temuan", evidence.length], ["Berbahaya / mencurigakan", flagged], ["Tindakan diputuskan", `${Object.keys(st.decisions).length}/${st.responses.length}`]];
  stats.forEach(([k, v], i) => { const yy = by + 50 - i * 13; d.text(L + 325, yy, k, { size: 8, color: MUTED }); d.right(R - 10, yy, String(v), { f: "B", size: 9 }); });
  d.y = by - 14;
  if (r) para(`Hasil keyakinan bukti ${r.conf}%. ${r.corr.length ? `${r.corr.length} indikator yang sama ditemukan di lebih dari satu sumber bukti, sehingga kaitannya kuat.` : "Belum ada indikator yang muncul di lebih dari satu sumber."}`, { size: 9, color: MUTED });

  section("IV", "Lampiran A - Barang bukti digital");
  para("Daftar berkas dan data yang diperiksa. SHA256 adalah sidik jari digital berkas: kalau isinya berubah sedikit saja, sidik jarinya ikut berubah.", { size: 8.5, color: MUTED });
  table([{ h: "No", w: 24 }, { h: "Nama berkas / indikator", w: 215 }, { h: "Jenis", w: 104 }, { h: "Ukuran", w: 56 }, { h: "Hasil", w: 84 }],
    st.artifacts.map((a, i) => [String(i + 1),
      a.kind.endsWith("-list") ? [{ t: (a.parentId ? "-> " : "") + a.name, f: "B" }] : [{ t: (a.parentId ? "-> " : "") + a.name, f: "B" }, { t: "SHA256 " + a.sha256, f: "M", size: 6.4, color: MUTED }],
      a.kindLabel.replace(/ oleh (AI|Hermes)$/, " oleh sistem"), a.kind.endsWith("-list") ? "-" : a.size.toLocaleString("id-ID") + " B", resCell(a.verdict)]));

  section("V", "Lampiran B - Rincian temuan");
  para("Semua hal yang ditemukan saat pemeriksaan, diurutkan dari yang paling berbahaya.", { size: 8.5, color: MUTED });
  table([{ h: "No", w: 24 }, { h: "Hasil", w: 76 }, { h: "Indikator", w: 120 }, { h: "Keterangan", w: 175 }, { h: "Sumber", w: 88 }],
    evidence.map((e, i) => [String(i + 1), resCell(e.result), { t: e.indicator, f: "M", size: 7 }, e.detail,
      [{ t: title(e.source) }, { t: e.timestamp || "", size: 6.8, color: MUTED }]]), { size: 7.8 });

  section("VI", "Lampiran C - Jejak penyerang yang saling terkait");
  para("Alamat situs, alamat IP, atau berkas yang sama yang muncul di beberapa bukti. Ini menunjukkan bukti-bukti tersebut berasal dari serangan yang sama.", { size: 8.5, color: MUTED });
  if (r?.corr.length) table([{ h: "Indikator", w: 230 }, { h: "Ditemukan di sumber", w: 253 }], r.corr.map(x => [{ t: x.ioc, f: "M", size: 7.5 }, x.sources.map(title).join(", ")]));
  else para("Tidak ada indikator yang muncul di lebih dari satu sumber bukti.");

  section("VII", "Lampiran D - Pembersihan dokumen");
  para("Dokumen berbahaya dibuang kode tersembunyinya lalu dijadikan PDF biasa, supaya isinya tetap bisa dibaca dengan aman.", { size: 8.5, color: MUTED });
  const cd = st.artifacts.filter(a => a.cdr?.job);
  if (cd.length) bullets(cd.map(a => a.cdr.job.status === "clean"
    ? `${a.name}: dibersihkan dan diterbitkan ulang sebagai PDF aman (${a.cdr.job.at}). Yang dibuang: ${a.cdr.job.removed.filter(x => x[1] === "dihapus" || x[1] === "di-defang").map(x => x[0]).join(", ") || "-"}.`
    : `${a.name}: dikarantina, tidak bisa dibersihkan dengan aman. Alasan: ${a.cdr.job.reason} (${a.cdr.job.at}).`));
  else para("Tidak ada dokumen yang dinetralkan dalam kasus ini.");

  section("VIII", "Lampiran E - Usulan tindakan");
  para("Tindakan yang diusulkan sistem. Tidak ada yang dijalankan tanpa persetujuan petugas.", { size: 8.5, color: MUTED });
  if (st.responses.length) table([{ h: "Tindakan", w: 190 }, { h: "Sasaran", w: 120 }, { h: "Keputusan", w: 90 }, { h: "Oleh", w: 83 }],
    st.responses.map(x => { const dc = st.decisions[x.id];
      return [x.action, { t: x.target || "-", f: "M", size: 7.2 },
        !dc ? { t: "Menunggu", f: "B", color: "#b45309" } : dc.decision === "approve" ? { t: "Disetujui", f: "B", color: "#15803d" } : { t: "Ditolak", f: "B", color: RED },
        dc ? dc.authorizedBy : "-"]; }));
  else para("Tidak ada usulan tindakan karena tidak ditemukan indikator berbahaya atau mencurigakan.");

  section("IX", "Kesimpulan dan rekomendasi");
  para(r ? `Berdasarkan ${evidence.length} temuan dari ${st.artifacts.length} barang bukti, kesimpulannya ${rv.label} (skor ${r.score} dari 100). ${rv.text} Kesimpulan akhir petugas: ${finalV}.`
    : "Analisis belum dijalankan, sehingga belum ada kesimpulan risiko.");
  if (c.note) para("Catatan petugas: " + c.note, { f: "I" });
  const rec = B.rec;
  d.ensure(30 + rec.reduce((a, t) => a + wrap(t, "R", 9.5, CW - 22).length * 13.5 + 2, 0));
  d.text(L, d.y - 9.5, "Rekomendasi:", { f: "B" }); d.y -= 16;
  bullets(rec, { numbered: true });

  section("X", "Lampiran F - Catatan kegiatan");
  para("Semua kegiatan selama investigasi tercatat otomatis dan tidak bisa diubah.", { size: 8.5, color: MUTED });
  table([{ h: "Waktu", w: 92 }, { h: "Pelaku", w: 86 }, { h: "Kegiatan", w: 305 }], st.audit.map(a => [a.at, /^(ai|hermes)$/i.test(a.actor) ? "sistem" : a.actor, a.message.replace(/oleh (AI|Hermes)\b/g, "oleh sistem")]), { size: 7.4 });

  // ---- penutup & tanda tangan ----
  d.ensure(170);
  d.y -= 4;
  para("Demikian laporan ini dibuat dengan sebenarnya berdasarkan bukti yang tersedia, untuk dipergunakan sebagaimana mestinya.");
  d.y -= 6;
  const xL = L + 10, xR = L + CW / 2 + 30, top = d.y;
  d.text(xR, top - 9.5, `${meta.city ? meta.city + ", " : ""}${tanggal(meta.now)}`);
  d.text(xL, top - 24, "Mengetahui,"); d.text(xL, top - 37, "Atasan langsung");
  d.text(xR, top - 24, "Yang membuat laporan,"); d.text(xR, top - 37, "Analis pemeriksa");
  const sy = top - 100;
  d.text(xL, sy, "(...................................................)");
  d.text(xL, sy - 13, "NIP. ...........................................", { color: MUTED });
  if (c.approver) {
    d.text(xR, sy, c.approver, { f: "B" });
    d.line(xR, sy - 2.5, xR + width(ascii(c.approver), "B", 9.5), sy - 2.5, 0.6, INK);
  } else d.text(xR, sy, "(...................................................)");
  d.text(xR, sy - 13, "NIP. ...........................................", { color: MUTED });
  d.y = sy - 34;
  para(`Laporan ini telah ditinjau petugas. Keasliannya dapat dicek dengan nomor kasus ${c.code} di Adhyaksa ThreatLens.`, { f: "I", size: 7.5, color: MUTED, justify: false });

  // ---- footer + watermark di setiap halaman ----
  const total = d.pages.length;
  d.pages.forEach((pg, i) => {
    pg.push(`q /GS1 gs BT ${rgb(RED)} rg /F2 74 Tf 0.707 0.707 -0.707 0.707 190 300 Tm (RAHASIA) Tj ET Q`);
    pg.push(`0.5 w ${rgb(LINE)} RG ${L} 46 m ${R} 46 l S`);
    pg.push(`BT ${rgb(MUTED)} rg /F1 7.5 Tf ${L} 34 Td (${esc(ascii(`RAHASIA  |  ${nomor}  |  Dibuat ${tanggalJam(meta.now)}`))}) Tj ET`);
    const hal = `Halaman ${i + 1} dari ${total}`;
    pg.push(`BT ${rgb(MUTED)} rg /F1 7.5 Tf ${(R - width(hal, "R", 7.5)).toFixed(2)} 34 Td (${hal}) Tj ET`);
    pg.push(`BT ${rgb(RED)} rg /F2 8 Tf ${(PW / 2 - width("RAHASIA", "B", 8) / 2).toFixed(2)} 20 Td (RAHASIA) Tj ET`);
  });

  return assemble(d.pages, `Laporan Hasil Investigasi ${c.code}`, meta.org);
}

// ---------- tulis berkas PDF (biner) ----------
function assemble(pages, title, author) {
  const objs = [];
  const add = o => (objs.push(o), objs.length);
  const stream = (dict, data) => Buffer.concat([Buffer.from(`<< ${dict} /Length ${data.length} >>\nstream\n`, "latin1"), data, Buffer.from("\nendstream", "latin1")]);
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add("");
  const fonts = ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Courier"].map(n => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`));
  const gs = add("<< /Type /ExtGState /ca 0.05 /CA 0.05 >>");
  const logo = loadLogo();
  let xo = "";
  if (logo) {
    const sm = add(stream(`/Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode`, logo.alpha));
    const im = add(stream(`/Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask ${sm} 0 R`, logo.rgb));
    xo = ` /XObject << /Im1 ${im} 0 R >>`;
  }
  const res = `<< /Font << ${fonts.map((f, i) => `/F${i + 1} ${f} 0 R`).join(" ")} >> /ExtGState << /GS1 ${gs} 0 R >>${xo} >>`;
  const kids = pages.map(pg => {
    const cid = add(stream("/Filter /FlateDecode", deflateSync(Buffer.from(pg.join("\n"), "latin1"))));
    return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources ${res} /Contents ${cid} 0 R >>`);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${esc(ascii(title))}) /Author (${esc(ascii(author))}) /Producer (Adhyaksa ThreatLens) >>`);
  const parts = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let len = parts[0].length;
  const offs = objs.map((o, i) => {
    const at = len;
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), Buffer.isBuffer(o) ? o : Buffer.from(o, "latin1"), Buffer.from("\nendobj\n", "latin1")]);
    parts.push(b); len += b.length;
    return at;
  });
  parts.push(Buffer.from(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")
    + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${len}\n%%EOF`, "latin1"));
  return Buffer.concat(parts);
}
