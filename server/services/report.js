// Laporan investigasi (teks, JSON, PDF) dan dokumen bersih CDR.
import { makePdf } from "../../shared/pdf.js";
import { officialReportPdf, reportBrief } from "./reportPdf.js";
import { aiLabel } from "./ai.js";
import { nowTs } from "../db/index.js";

const PLATFORM = "Adhyaksa ThreatLens";
export const finalVerdict = st => st.case.verdict === "auto" ? (st.risk ? st.risk.level : "-") : st.case.verdict;

export function reportJSON(st) {
  const r = st.risk, c = st.case;
  return {
    platform: PLATFORM, case: c.code, title: c.title, summary: c.summary, organization: c.org, generated_at: nowTs(),
    generated_by: `AI Adhyaksa ThreatLens (${aiLabel()})`, reviewed_by: c.approver || null,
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

/** Identitas kop surat (bisa diatur lewat .env). */
const reportMeta = st => {
  const e = process.env;
  return {
    org: e.ORG_NAME || st.case.org || "Tim SOC",
    unit: e.ORG_UNIT || "Unit Respons Insiden Siber",
    address: e.ORG_ADDRESS || "Security Operations Center (SOC)",
    city: e.ORG_CITY || "",
    ai: aiLabel(), now: nowTs()
  };
};
export const reportPdf = st => officialReportPdf(st, reportMeta(st));
/** Ringkasan laporan untuk pratinjau di halaman Laporan (isi sama dengan PDF). */
export const reportPreview = st => (st.risk ? reportBrief(st, reportMeta(st)) : null);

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
