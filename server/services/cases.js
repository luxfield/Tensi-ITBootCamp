// Layanan kasus investigasi: semua baca/tulis SQLite untuk satu kasus ada di sini.
import { all, get, run, tx, nowTs } from "../db/index.js";
import { analyze, analyzePasted } from "../analysis/index.js";
import { intelFinding, classifyIoc, addIntel } from "../analysis/intel.js";
import { proposeResponses } from "./playbook.js";
import { sendActiveResponse } from "./wazuhApi.js";
import { reportPreview, cleanDocText, cleanDocPdf } from "./report.js";
import { orchestrate } from "./hermes.js";
import { norm } from "../../shared/scoring.js";
import { sourceByKey } from "../../shared/sources.js";
import crypto from "node:crypto";

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const orgName = () => process.env.ORG_NAME || "Tim SOC";
const VERDICTS = ["auto", "Kritis", "Tinggi", "Sedang", "Rendah", "False positive"];
const RANK = { malicious: 3, suspicious: 2, unknown: 1, benign: 0 };
const worst = list => list.reduce((a, f) => (RANK[f.result] > RANK[a] ? f.result : a), "benign");

export function audit(caseId, actor, message) {
  run("INSERT INTO audit_log (case_id, actor, message, created_at) VALUES (?, ?, ?, ?)", caseId, String(actor).slice(0, 80), String(message).slice(0, 500), nowTs());
}

function requireCase(id) {
  const c = get("SELECT * FROM cases WHERE id = ?", Number(id));
  if (!c) throw new HttpError(404, "Kasus tidak ditemukan");
  return c;
}
const resetAgent = id => run("UPDATE cases SET agent_done = 0, risk_json = NULL, agent_log = NULL WHERE id = ?", id);

// ---------- daftar & buat ----------
export function listCases() {
  return all(`SELECT c.id, c.code, c.title, c.created_at AS createdAt, c.risk_json,
                (SELECT COUNT(*) FROM evidence e WHERE e.case_id = c.id) AS evidenceCount
              FROM cases c ORDER BY c.id DESC LIMIT 100`)
    .map(({ risk_json, ...c }) => ({ ...c, risk: risk_json ? JSON.parse(risk_json).level : null }));
}

export function createCase() {
  const day = nowTs().slice(0, 10).replace(/-/g, "");
  const n = get("SELECT COUNT(*) AS n FROM cases WHERE code LIKE ?", `INC-${day}-%`).n + 1;
  const code = `INC-${day}-${String(n).padStart(3, "0")}`;
  const id = Number(run("INSERT INTO cases (code, created_at) VALUES (?, ?)", code, nowTs()).lastInsertRowid);
  audit(id, "sistem", `Kasus ${code} dibuka`);
  return id;
}

// ---------- state lengkap ----------
function artifactView(a, code) {
  const plan = a.cdr_plan_json ? JSON.parse(a.cdr_plan_json) : null;
  let job = null;
  if (plan && a.cdr_at) {
    job = plan.blocked
      ? { status: "quarantine", reason: plan.blocked, at: a.cdr_at }
      : { status: "clean", kind: plan.kind, removed: plan.removed, watermark: watermark(code), at: a.cdr_at, downloadedAt: a.cdr_downloaded_at };
  }
  return {
    id: a.id, parentId: a.parent_id, source: a.source_key, name: a.name, kind: a.kind, kindLabel: a.kind_label, size: a.size,
    sha256: a.sha256, sha1: a.sha1, md5: a.md5, verdict: a.verdict, details: JSON.parse(a.details_json), createdAt: a.created_at,
    cdr: plan ? { possible: !plan.blocked, kind: plan.kind || null, blocked: plan.blocked || null, job } : null
  };
}
export const watermark = code => `BERSIH - CDR ADHYAKSA THREATLENS - ${code}`;

export function getState(id, { withReport = true } = {}) {
  const c = requireCase(id);
  const artifacts = all("SELECT * FROM artifacts WHERE case_id = ? ORDER BY id", c.id).map(a => artifactView(a, c.code));
  if (withReport) artifacts.forEach(a => { if (a.cdr?.job?.status === "clean") a.cdr.job.preview = cleanDocText(a, planOf(a.id), c.code); });
  const evidence = all("SELECT * FROM evidence WHERE case_id = ? ORDER BY id", c.id).map(e => ({
    id: e.id, artifact: e.artifact_id, source: e.source_key, host: e.host, indicator: e.indicator, type: e.type, result: e.result,
    severity: e.severity, confidence: e.confidence, detail: e.detail, reference: e.reference, timestamp: e.created_at
  }));
  const decisions = {};
  all("SELECT * FROM decisions WHERE case_id = ? ORDER BY created_at", c.id).forEach(d => {
    decisions[d.response_id] = { decision: d.decision, authorizedBy: d.authorized_by, at: d.created_at, dispatch: d.dispatch, action: d.action, target: d.target, cmd: d.cmd };
  });
  const responses = proposeResponses(evidence);
  for (const [rid, d] of Object.entries(decisions)) {
    if (!responses.some(r => r.id === rid)) responses.push({ id: rid, kind: rid.split(":")[0], action: d.action, target: d.target, cmd: d.cmd, ar: null, why: "Bukti pendukung sudah dihapus dari kasus.", confirmed: false, evidence: [] });
  }
  const st = {
    case: { id: c.id, code: c.code, title: c.title, summary: c.summary, org: orgName(), createdAt: c.created_at, verdict: c.verdict, note: c.note, approver: c.approver, agentDone: !!c.agent_done },
    artifacts, evidence,
    risk: c.risk_json ? JSON.parse(c.risk_json) : null,
    // log lama masih memakai nama "Hermes": rapikan saat ditampilkan
    agentLog: c.agent_log ? JSON.parse(c.agent_log).map(l => l.text ? { ...l, text: l.text.replace(/^Hermes: /, "") } : l) : [],
    decisions, responses,
    audit: all("SELECT CASE actor WHEN 'hermes' THEN 'AI' ELSE actor END AS actor, message, created_at AS at FROM audit_log WHERE case_id = ? ORDER BY id", c.id),
    exports: all("SELECT DISTINCT kind FROM exports WHERE case_id = ?", c.id).map(r => r.kind)
  };
  if (withReport) st.brief = reportPreview(st);
  return st;
}

const planOf = aid => { const r = get("SELECT cdr_plan_json FROM artifacts WHERE id = ?", aid); return r?.cdr_plan_json ? JSON.parse(r.cdr_plan_json) : null; };

// ---------- 1. kirim bukti ----------
function insertArtifact(caseId, source, r, parentId = null) {
  const at = nowTs();
  const id = Number(run(
    `INSERT INTO artifacts (case_id, parent_id, source_key, name, kind, kind_label, size, sha256, sha1, md5, verdict, details_json, cdr_plan_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    caseId, parentId, source, r.name, r.kind, r.kindLabel, r.size, r.hashes.sha256, r.hashes.sha1, r.hashes.md5,
    worst(r.findings), JSON.stringify(r.details || {}), r.cdr ? JSON.stringify(r.cdr) : null, at).lastInsertRowid);
  for (const f of r.findings) {
    run(`INSERT INTO evidence (case_id, artifact_id, source_key, host, indicator, type, result, severity, confidence, detail, reference, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      caseId, id, source, f.host || "-", String(f.indicator).slice(0, 300), f.type, f.result, Math.round(f.severity), f.confidence,
      String(f.detail).slice(0, 1000), String(f.reference).slice(0, 200), f.timestamp ? String(f.timestamp).replace("T", " ").slice(0, 19) : at);
  }
  for (const ch of r.children || []) insertArtifact(caseId, "file", ch, id);
  return id;
}

const count = r => r.findings.length + (r.children || []).reduce((a, ch) => a + count(ch), 0);

function store(c, source, r, actor = "analis") {
  const id = tx(() => { const id = insertArtifact(c.id, source, r); resetAgent(c.id); return id; });
  const kids = r.children?.length ? `, ${r.children.length} file turunan (${r.children.map(x => x.name).join(", ")})` : "";
  audit(c.id, actor, `${sourceByKey[source].title}: ${r.name} [${r.kindLabel}] → ${worst(r.findings).toUpperCase()}, ${count(r)} temuan${kids}`);
  return id;
}

const pseudo = (name, kind, kindLabel, findings, details) => {
  const buf = Buffer.from(JSON.stringify(details));
  const h = a => crypto.createHash(a).update(buf).digest("hex");
  return { name, kind, kindLabel, size: buf.length, hashes: { sha256: h("sha256"), sha1: h("sha1"), md5: h("md5") }, findings, details, cdr: null, children: [] };
};

function lookupLines(source, text) {
  const lines = String(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0, 200);
  if (!lines.length) throw new HttpError(400, "Isi minimal satu baris");
  if (source === "phone") return pseudo(lines.length === 1 ? lines[0] : `${lines.length} nomor`, "phone-list", "Daftar nomor HP", lines.map(l => intelFinding("phone", l)), { input: lines });
  const bad = [], found = [];
  for (const l of lines) { const x = classifyIoc(l); if (x) found.push(intelFinding(x.type, x.value)); else bad.push(l); }
  if (bad.length) throw new HttpError(400, `Tidak dikenali sebagai URL/IP/domain/hash: ${bad.slice(0, 5).join(", ")}`);
  return pseudo(lines.length === 1 ? lines[0] : `${lines.length} IOC`, "ioc-list", "Daftar IOC", found, { input: lines });
}

export function submitFile(caseId, source, name, buf) {
  const c = requireCase(caseId), src = sourceByKey[source];
  if (!src) throw new HttpError(400, "Sumber tidak dikenal");
  if (!buf?.length) throw new HttpError(400, "File kosong");
  if (src.input === "lines") return store(c, source, lookupLines(source, buf.toString("utf8")));
  return store(c, source, analyze({ name: String(name || "file").slice(0, 200), buf, source }));
}

export function submitText(caseId, source, text) {
  const c = requireCase(caseId), src = sourceByKey[source];
  if (!src) throw new HttpError(400, "Sumber tidak dikenal");
  const t = String(text || "").trim();
  if (!t) throw new HttpError(400, "Teks kosong");
  if (src.input === "lines") return store(c, source, lookupLines(source, t));
  if (source !== "content") throw new HttpError(400, "Sumber ini menerima unggahan file, bukan teks");
  return store(c, source, analyzePasted(t.slice(0, 200_000)));
}

export function deleteArtifact(caseId, aid) {
  const c = requireCase(caseId);
  const a = get("SELECT * FROM artifacts WHERE id = ? AND case_id = ?", Number(aid), c.id);
  if (!a) throw new HttpError(404, "Bukti tidak ditemukan");
  tx(() => { run("DELETE FROM artifacts WHERE id = ?", a.id); resetAgent(c.id); });
  audit(c.id, "analis", `Menghapus bukti: ${a.name}`);
}

// ---------- pengecekan IOC otomatis (dipanggil saat analisis AI) ----------
/** Periksa IOC dari bukti lain ke threat intel / watchlist. @returns {{tool, indicator, result}[]} */
export function enrich(caseId) {
  const c = requireCase(caseId);
  const ev = all("SELECT source_key, indicator, type FROM evidence WHERE case_id = ?", c.id);
  const checked = new Set(ev.filter(e => e.source_key === "osint" || e.source_key === "phone").map(e => e.type + "|" + norm(e.indicator)));
  const todo = new Map();
  for (const e of ev) {
    if (e.source_key === "osint" || e.source_key === "phone" || !["domain", "ip", "hash", "phone"].includes(e.type)) continue;
    const v = norm(e.indicator);
    if (!checked.has(e.type + "|" + v)) todo.set(e.type + "|" + v, { type: e.type, value: v });
  }
  const osint = [], phone = [];
  for (const x of [...todo.values()].slice(0, 60)) (x.type === "phone" ? phone : osint).push(intelFinding(x.type, x.value));
  if (osint.length) store(c, "osint", pseudo(`Pengecekan otomatis (${osint.length} alamat)`, "ioc-list", "Dicek otomatis oleh sistem", osint, { input: osint.map(f => f.indicator) }), "AI");
  if (phone.length) store(c, "phone", pseudo(`Pengecekan otomatis (${phone.length} nomor)`, "phone-list", "Dicek otomatis oleh sistem", phone, { input: phone.map(f => f.indicator) }), "AI");
  return [...osint.map(f => ({ tool: "osint_lookup", ...f })), ...phone.map(f => ({ tool: "phone_check", ...f }))];
}

// ---------- 3. Analisis AI ----------
export async function investigate(caseId) {
  const c = requireCase(caseId);
  if (!get("SELECT 1 FROM evidence WHERE case_id = ?", c.id)) throw new HttpError(400, "Kirim minimal satu bukti dulu.");
  audit(c.id, "AI", "Mulai menganalisis bukti");
  const enriched = enrich(c.id);
  const st = getState(c.id, { withReport: false });
  const { log, risk } = await orchestrate(st, enriched);
  run("UPDATE cases SET agent_done = 1, risk_json = ?, agent_log = ? WHERE id = ?", JSON.stringify(risk), JSON.stringify(log), c.id);
  audit(c.id, "AI", `Analisis selesai: skor ${risk.score} (${risk.level}), ${st.responses.length} usulan tindakan`);
}

// ---------- 5. CDR ----------
export function runCdr(caseId, aid) {
  const c = requireCase(caseId);
  const a = get("SELECT * FROM artifacts WHERE id = ? AND case_id = ?", Number(aid), c.id);
  if (!a || !a.cdr_plan_json) throw new HttpError(400, "File ini tidak dapat diproses CDR");
  const plan = JSON.parse(a.cdr_plan_json);
  run("UPDATE artifacts SET cdr_at = ?, cdr_downloaded_at = NULL WHERE id = ?", nowTs(), a.id);
  audit(c.id, "cdr_sanitize", plan.blocked
    ? `${a.name} → KARANTINA (${plan.blocked.split(".")[0]})`
    : `${a.name} → dokumen bersih (${plan.removed.filter(x => x[1] === "dihapus" || x[1] === "di-defang").length} elemen aktif dinetralkan)`);
}

export function cdrDocument(caseId, aid) {
  const c = requireCase(caseId);
  const a = get("SELECT * FROM artifacts WHERE id = ? AND case_id = ?", Number(aid), c.id);
  if (!a?.cdr_at) throw new HttpError(404, "Jalankan CDR untuk file ini dulu");
  const plan = JSON.parse(a.cdr_plan_json);
  if (plan.blocked) throw new HttpError(409, "File dikarantina, tidak ada dokumen bersih");
  run("UPDATE artifacts SET cdr_downloaded_at = ? WHERE id = ?", nowTs(), a.id);
  audit(c.id, "petugas", `Mengunduh dokumen bersih: ${a.name}`);
  const view = artifactView({ ...a, cdr_downloaded_at: nowTs() }, c.code);
  return { filename: a.name.replace(/\.[^.]+$/, "") + "_CLEAN.pdf", content: cleanDocPdf(view, plan, c.code) };
}

// ---------- 6. review, otorisasi, ekspor ----------
export function updateCase(caseId, body) {
  const c = requireCase(caseId);
  if (body.verdict !== undefined) {
    if (!VERDICTS.includes(body.verdict)) throw new HttpError(400, "Verdict tidak valid");
    if (body.verdict !== c.verdict) {
      run("UPDATE cases SET verdict = ? WHERE id = ?", body.verdict, c.id);
      const r = c.risk_json ? JSON.parse(c.risk_json).level : "-";
      audit(c.id, "petugas", `Mengoreksi verdict → ${body.verdict === "auto" ? r : body.verdict}`);
    }
  }
  for (const [k, max] of [["title", 200], ["summary", 4000], ["note", 4000], ["approver", 120]]) {
    if (body[k] !== undefined) run(`UPDATE cases SET ${k} = ? WHERE id = ?`, String(body[k]).trim().slice(0, max), c.id);
  }
}

const INTEL_TYPE = { ip: "ip", domain: "domain", "usb-hid": "usb-hid", hash: "hash", phone: "phone" };

export async function decide(caseId, responseId, decision) {
  const c = requireCase(caseId);
  if (!["approve", "reject"].includes(decision)) throw new HttpError(400, "Keputusan harus approve atau reject");
  if (!c.agent_done) throw new HttpError(409, "Jalankan analisis AI dulu sebelum memutuskan tindakan");
  const x = getState(c.id, { withReport: false }).responses.find(r => r.id === responseId);
  if (!x) throw new HttpError(404, "Usulan Active Response tidak ditemukan");
  if (get("SELECT 1 FROM decisions WHERE case_id = ? AND response_id = ?", c.id, x.id)) throw new HttpError(409, "Keputusan untuk tindakan ini sudah dicatat");
  if (decision === "approve" && !c.approver) throw new HttpError(400, "Isi nama/NIP petugas pemberi otorisasi dulu");
  const by = c.approver || "petugas";
  let dispatch = "";
  if (decision === "approve") {
    dispatch = await sendActiveResponse(x.ar);
    if (INTEL_TYPE[x.kind]) {
      addIntel({ type: INTEL_TYPE[x.kind], value: x.kind === "hash" ? x.target.replace(/^sha256:/, "") : x.target, verdict: "malicious", severity: 85, confidence: 0.85,
        source: `Keputusan ${c.code}`, detail: `Diblokir lewat Active Response yang diotorisasi ${by}.` });
      dispatch += " Basis threat intel lokal diperbarui.";
    }
  }
  run(`INSERT INTO decisions (case_id, response_id, action, target, cmd, decision, authorized_by, dispatch, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    c.id, x.id, x.action, x.target, x.cmd, decision, by, dispatch.trim(), nowTs());
  audit(c.id, by, `${decision === "approve" ? "MENGOTORISASI" : "MENOLAK"} Active Response: ${x.action}${decision === "approve" ? " → " + dispatch.trim() : ""}`);
}

export function recordExport(caseId, kind) {
  const c = requireCase(caseId);
  if (!c.risk_json) throw new HttpError(409, "Jalankan analisis AI dulu supaya laporan terisi");
  run("INSERT INTO exports (case_id, kind, created_at) VALUES (?, ?, ?)", c.id, kind, nowTs());
  audit(c.id, "petugas", `Mengekspor laporan ${kind.toUpperCase()}`);
}

// ---------- tindakan dari workstation SOC ----------
export function workstationAudit(caseId, message) {
  audit(requireCase(caseId).id, "SOC-WS01", message);
}
