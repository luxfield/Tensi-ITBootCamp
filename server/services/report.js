// Laporan investigasi (teks, JSON, PDF) dan dokumen bersih CDR.
import { makePdf } from "../../shared/pdf.js";
import { officialReportPdf } from "./reportPdf.js";
import { sourceByKey } from "../../shared/sources.js";
import { aiLabel } from "./ai.js";
import { nowTs } from "../db/index.js";

const PLATFORM = "Adhyaksa ThreatLens";
export const finalVerdict = st => st.case.verdict === "auto" ? (st.risk ? st.risk.level : "-") : st.case.verdict;
const title = s => sourceByKey[s]?.title || s;

export function reportText(st) {
  const r = st.risk;
  if (!r) return "";
  const c = st.case;
  const L = [
    `# Laporan Investigasi ${PLATFORM} — ${c.code}${c.title ? ": " + c.title : ""}`,
    `Organisasi: ${c.org}`,
    `Dibuat: ${nowTs()} oleh Hermes Agent (${aiLabel()}), ditinjau petugas${c.approver ? ": " + c.approver : ""}`, "",
    "## Ringkasan",
    c.summary || "",
    `Skor risiko ${r.score}/100 — ${r.level}. Verdict final petugas: **${finalVerdict(st)}**.`,
    c.note ? `Catatan petugas: ${c.note}` : "", "",
    "## Bukti yang dianalisis"
  ];
  st.artifacts.forEach(a => L.push(`- ${a.parentId ? "  ↳ " : ""}${a.name} — ${a.kindLabel}, ${a.size} byte, ${a.verdict.toUpperCase()}${a.kind.endsWith("-list") ? "" : ` (sha256 ${a.sha256})`}`));
  L.push("", "## Temuan");
  st.evidence.forEach(e => L.push(`- [${e.result.toUpperCase()}] ${e.indicator} — ${e.detail} (sumber: ${title(e.source)}; ${e.reference}; ${e.timestamp})`));
  L.push("", "## IOC terkorelasi", ...(r.corr.length ? r.corr.map(x => `- ${x.ioc}: ${x.sources.map(title).join(", ")}`) : ["- (tidak ada)"]));
  L.push("", "## Netralisasi file (CDR)");
  const cd = st.artifacts.filter(a => a.cdr?.job);
  L.push(...(cd.length ? cd.map(a => `- ${a.name}: ${a.cdr.job.status === "clean"
    ? "BERSIH (dokumen ber-watermark diterbitkan) — " + a.cdr.job.removed.filter(x => x[1] === "dihapus" || x[1] === "di-defang").map(x => `${x[0]} [${x[1]}]`).join("; ")
    : "KARANTINA — " + a.cdr.job.reason} (${a.cdr.job.at})`) : ["- (belum ada file yang dinetralkan)"]));
  L.push("", "## Active Response (butuh otorisasi petugas)");
  L.push(...(st.responses.length ? st.responses.map(x => {
    const d = st.decisions[x.id];
    return `- ${x.action} — ${!d ? "menunggu keputusan" : d.decision === "approve" ? `DISETUJUI oleh ${d.authorizedBy} → ${x.cmd}. ${d.dispatch}` : `DITOLAK oleh ${d.authorizedBy}`}`;
  }) : ["- (tidak ada usulan: belum ada indikator malicious/suspicious)"]));
  L.push("", "## Audit trail", ...st.audit.map(a => `- ${a.at} [${a.actor}] ${a.message}`));
  return L.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n");
}

export function reportJSON(st) {
  const r = st.risk, c = st.case;
  return {
    platform: PLATFORM, case: c.code, title: c.title, summary: c.summary, organization: c.org, generated_at: nowTs(),
    generated_by: `Hermes Agent (${aiLabel()})`, reviewed_by: c.approver || null,
    risk: r && { score: r.score, level: r.level, evidence_confidence_pct: r.conf, correlated_iocs: r.corr, unknown: r.unknown },
    final_verdict: finalVerdict(st), analyst_note: c.note,
    artifacts: st.artifacts.map(a => ({ id: a.id, parent_id: a.parentId, source: a.source, name: a.name, type: a.kindLabel, size: a.size,
      sha256: a.sha256, sha1: a.sha1, md5: a.md5, verdict: a.verdict, analysis: a.details, cdr: a.cdr?.job || null })),
    evidence: st.evidence.map(({ id, ...e }) => e),
    active_response: st.responses.map(x => {
      const d = st.decisions[x.id];
      return { id: x.id, action: x.action, target: x.target, decision: d ? d.decision : "pending", authorized_by: d ? d.authorizedBy : null,
        command: d && d.decision === "approve" ? x.cmd : null, dispatch: d?.dispatch || null };
    }),
    audit_trail: st.audit
  };
}

export function reportPdf(st) {
  const e = process.env;
  return officialReportPdf(st, {
    org: e.ORG_NAME || st.case.org || "Tim SOC",
    unit: e.ORG_UNIT || "Unit Respons Insiden Siber",
    address: e.ORG_ADDRESS || "Security Operations Center (SOC)",
    city: e.ORG_CITY || "",
    ai: aiLabel(), now: nowTs()
  });
}

export function cleanDocText(a, plan, code) {
  return [
    `[DOKUMEN HASIL CDR - ${PLATFORM}]`,
    `Asal     : ${a.name} (${a.kindLabel})`,
    `SHA256   : ${a.sha256}`,
    `Format   : ${plan.kind}`,
    `Kasus    : ${code}   Waktu: ${a.cdr?.job?.at || nowTs()}`,
    "------------------------------------------------------------", "",
    plan.text
  ].join("\n");
}

export function cleanDocPdf(a, plan, code) {
  return makePdf({
    title: "Dokumen bersih (CDR) - " + a.name,
    body: cleanDocText(a, plan, code),
    watermark: a.cdr.job.watermark,
    footer: `${PLATFORM} | CDR | ${code} | sha256 asal ${a.sha256.slice(0, 16)}...`
  });
}
