// Label & utilitas verdict untuk tampilan laporan.
export const LABEL = { malicious: "Berbahaya", suspicious: "Mencurigakan", unknown: "Tidak terdeteksi", benign: "Aman" };
export const RANK = { malicious: 3, suspicious: 2, unknown: 1, benign: 0 };
export const isFlag = r => r === "malicious" || r === "suspicious";

/** Rasio "X / N": jumlah pemeriksaan yang menandai berbahaya dari seluruh pemeriksaan pada satu artefak. */
export function ratio(findings) {
  return { flagged: findings.filter(f => isFlag(f.result)).length, total: findings.length };
}

export const fmtSize = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;

/** Tag ringkas ala laporan analisis (makro, javascript, autoopen, attachments, ...). */
export function tags(a) {
  const d = a.details || {}, t = new Set([a.kind]);
  if (d.makro?.length) t.add("macros");
  if (d.pemicu_otomatis?.length) t.add("auto-open");
  (d.perilaku || []).forEach(p => {
    if (/PowerShell/.test(p)) t.add("powershell");
    if (/Shell/.test(p)) t.add("run-command");
    if (/Mengunduh/.test(p)) t.add("downloader");
    if (/Obfuskasi/.test(p)) t.add("obfuscated");
  });
  if (d.relasi_eksternal?.length) t.add("external-link");
  if (d.dde) t.add("dde");
  const k = d.kata_kunci || {};
  if (k["/JS"] || k["/JavaScript"]) t.add("javascript");
  if (k["/OpenAction"] || k["/AA"]) t.add("auto-action");
  if (k["/Launch"]) t.add("launch-action");
  if (k["/EmbeddedFile"]) t.add("embedded-file");
  if (d.spf && /fail/.test(d.spf)) t.add("spf-fail");
  if (d.dmarc && /fail/.test(d.dmarc)) t.add("dmarc-fail");
  if (d.lampiran?.length) t.add("attachments");
  if (d.api_berisiko?.length) t.add("suspicious-api");
  if (d.terenkripsi === true || d.terenkripsi?.length) t.add("encrypted");
  if (a.kind === "eicar") t.add("test-file");
  if (d.jumlah_alert) t.add(`${d.jumlah_alert}-alerts`);
  return [...t];
}
