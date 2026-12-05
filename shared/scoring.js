// Korelasi IOC & skor risiko. Satu sumber kebenaran untuk server (dan bisa dipakai klien).

/** "203.0.113.47:443" -> "203.0.113.47" agar IP dari log endpoint berkorelasi dengan OSINT. */
export const norm = i => (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(i) ? i.split(":")[0] : i);

/**
 * Kesimpulan sederhana dari hasil skor: berisiko atau tidak.
 * @returns {{key:"risk"|"watch"|"safe"|"unknown", label:string, text:string} | null}
 */
export function riskVerdict(r) {
  if (!r) return null;
  if (!r.badCount && r.unknown.length) return { key: "unknown", label: "TIDAK TERDETEKSI BERISIKO", text: "Tidak ditemukan tanda bahaya. Tetapi bukti ini belum ada di basis data ancaman, jadi tetap waspada dan tambahkan bukti lain bila ada." };
  if (!r.badCount) return { key: "safe", label: "TIDAK BERISIKO", text: "Tidak ditemukan tanda serangan pada bukti yang diperiksa." };
  if (r.score >= 60) return { key: "risk", label: "BERISIKO", text: "Bukti menunjukkan serangan nyata. Perlu ditangani segera." };
  return { key: "watch", label: "PERLU DIPANTAU", text: "Ada tanda mencurigakan, tetapi belum cukup untuk disebut serangan. Pantau dan lengkapi bukti." };
}

/**
 * @param {Array<{source:string, indicator:string, result:string, severity:number, confidence:number}>} evidence
 */
export function score(evidence) {
  const isBad = e => e.result === "malicious" || e.result === "suspicious";
  const bad = evidence.filter(isBad);
  // Korelasi: indikator yang dinilai malicious/suspicious oleh >=2 sumber yang berbeda.
  const map = {};
  evidence.filter(e => e.result !== "benign").forEach(e => {
    const k = norm(e.indicator), m = (map[k] ||= { sources: new Set(), bad: false });
    if (isBad(e)) { m.sources.add(e.source); m.bad = true; }
  });
  const corr = Object.entries(map).filter(([, m]) => m.sources.size >= 2).map(([ioc, m]) => ({ ioc, sources: [...m.sources] }));
  // Unknown: indikator yang di semua sumber hanya berstatus unknown.
  const unknown = Object.entries(map).filter(([, m]) => !m.bad).map(([ioc]) => ioc)
    .filter(ioc => evidence.some(e => norm(e.indicator) === ioc && e.result === "unknown"));
  const base = bad.reduce((m, e) => Math.max(m, e.severity * (0.5 + 0.5 * e.confidence)), 0);
  const bonus = Math.min(20, corr.length * 8) + (new Set(bad.map(e => e.source)).size >= 3 ? 5 : 0);
  const sc = Math.min(100, Math.round(base + bonus));
  const level = sc >= 80 ? "Kritis" : sc >= 60 ? "Tinggi" : sc >= 35 ? "Sedang" : bad.length ? "Rendah" : unknown.length ? "Belum dapat disimpulkan" : "Rendah";
  const conf = bad.length ? Math.round(100 * bad.reduce((a, e) => a + e.confidence, 0) / bad.length) : 0;
  return { score: sc, level, conf, base: Math.round(base), bonus, corr, unknown, badCount: bad.length };
}
