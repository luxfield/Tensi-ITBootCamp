// Analisis teks pesan (WhatsApp/SMS/isi email): aturan phishing + IOC.
import { TEXT_RULES } from "./rules.js";

/** @returns {{findings:object[], hits:string[]}} */
export function phishingRules(text) {
  const findings = [];
  for (const r of TEXT_RULES) {
    const ms = r.all.map(re => re.exec(text));
    if (ms.every(Boolean)) {
      findings.push({
        indicator: r.name, type: "rule", result: r.result, severity: r.severity, confidence: r.confidence,
        detail: `Aturan ${r.id} cocok: ${ms.map(m => `"${m[0].trim()}"`).join(" + ")}.`, reference: `TL phishing-rule ${r.id}`
      });
    }
  }
  return { findings, hits: findings.map(f => f.reference.split(" ").pop()) };
}

export function analyzeText(text, label = "pesan") {
  const { findings, hits } = phishingRules(text);
  const worst = findings.reduce((a, f) => (f.severity > a.severity ? f : a), { severity: 0 });
  return {
    kind: "text", kindLabel: "Teks " + label,
    verdict: findings.length
      ? { result: worst.result, severity: worst.severity, confidence: worst.confidence, detail: `${findings.length} aturan phishing cocok (${hits.join(", ")}).`, reference: "TL phishing-rules" }
      : { result: "unknown", severity: 0, confidence: 0.4, detail: "Tidak ada aturan phishing yang cocok. Tetap verifikasi pengirim bila ragu.", reference: "TL phishing-rules" },
    findings,
    iocGroups: [{ context: label, active: false, text }],
    details: { panjang: text.length, aturan_cocok: hits, cuplikan: text.slice(0, 1500) }
  };
}
