// REST API Adhyaksa ThreatLens. Semua respons JSON kecuali unduhan laporan/dokumen.
import express, { Router } from "express";
import * as Cases from "../services/cases.js";
import * as AI from "../services/ai.js";
import * as Hermes from "../services/hermes.js";
import { reportJSON, reportPdf } from "../services/report.js";
import { wazuhConfigured } from "../services/wazuhApi.js";
import { SOURCES } from "../../shared/sources.js";

export const api = Router();
export const MAX_UPLOAD_MB = 25;

const state = id => Cases.getState(id);
const sendFile = (res, filename, type, body) => {
  res.set("Content-Type", type);
  res.set("Content-Disposition", `attachment; filename="${filename.replace(/[^\w.-]+/g, "_")}"`);
  res.send(body);
};

// ---------- konfigurasi aplikasi ----------
api.get("/meta", (req, res) => res.json({ sources: SOURCES, org: Cases.orgName(), wazuh: wazuhConfigured(), maxUploadMb: MAX_UPLOAD_MB }));

// ---------- kasus ----------
api.get("/cases", (req, res) => res.json(Cases.listCases()));
api.post("/cases", (req, res) => { const id = Cases.createCase(); res.status(201).json(state(id)); });
api.get("/cases/:id", (req, res) => res.json(state(req.params.id)));
api.patch("/cases/:id", (req, res) => { Cases.updateCase(req.params.id, req.body || {}); res.json(state(req.params.id)); });

// ---------- 1. bukti ----------
// Unggah file: body mentah (application/octet-stream), nama file di header X-Filename (URI-encoded).
api.post("/cases/:id/artifacts/upload", express.raw({ type: () => true, limit: `${MAX_UPLOAD_MB}mb` }), (req, res) => {
  const name = decodeURIComponent(req.get("x-filename") || "file");
  Cases.submitFile(req.params.id, req.query.source, name, Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
  res.status(201).json(state(req.params.id));
});
// Teks: pesan yang ditempel, daftar nomor HP, atau daftar IOC.
api.post("/cases/:id/artifacts", (req, res) => {
  Cases.submitText(req.params.id, req.body?.source, req.body?.text);
  res.status(201).json(state(req.params.id));
});
api.delete("/cases/:id/artifacts/:aid", (req, res) => { Cases.deleteArtifact(req.params.id, req.params.aid); res.json(state(req.params.id)); });

// ---------- 3. Analisis AI (chat) ----------
api.post("/cases/:id/investigate", async (req, res) => { await Cases.investigate(req.params.id); res.json(state(req.params.id)); });
api.post("/cases/:id/hermes/chat", async (req, res) => {
  const q = String(req.body?.question || "").trim();
  if (!q) return res.status(400).json({ error: "Pertanyaan kosong" });
  res.json(await Hermes.answer(q.slice(0, 2000), req.body?.history, Cases.getState(req.params.id, { withReport: false })));
});

// ---------- 5. CDR ----------
api.post("/cases/:id/cdr/:aid", (req, res) => { Cases.runCdr(req.params.id, req.params.aid); res.json(state(req.params.id)); });
api.get("/cases/:id/cdr/:aid/document.pdf", (req, res) => {
  const d = Cases.cdrDocument(req.params.id, req.params.aid);
  sendFile(res, d.filename, "application/pdf", d.content);
});

// ---------- 6. Active Response & laporan ----------
api.post("/cases/:id/responses/:rid", async (req, res) => { await Cases.decide(req.params.id, req.params.rid, req.body?.decision); res.json(state(req.params.id)); });

api.get("/cases/:id/report.:kind", (req, res) => {
  const kind = req.params.kind;
  if (!["pdf", "json"].includes(kind)) return res.status(404).json({ error: "Format tidak dikenal" });
  Cases.recordExport(req.params.id, kind);
  const st = Cases.getState(req.params.id), name = `${st.case.code}.${kind}`;
  if (kind === "pdf") return sendFile(res, name, "application/pdf", reportPdf(st));
  sendFile(res, name, "application/json", JSON.stringify(reportJSON(st), null, 2));
});

// ---------- workstation SOC ----------
api.post("/cases/:id/audit", (req, res) => { Cases.workstationAudit(req.params.id, String(req.body?.message || "")); res.status(204).end(); });

// ---------- konfigurasi AI (key tidak pernah dikirim ke browser) ----------
api.get("/ai/config", (req, res) => res.json(AI.publicConfig()));
api.put("/ai/config", (req, res) => { AI.saveConfig(req.body || {}); res.json(AI.publicConfig()); });
api.post("/ai/test", async (req, res) => {
  const old = AI.getConfig(), b = req.body || {};
  const cfg = { provider: b.provider, baseUrl: b.baseUrl, model: b.model, apiKey: b.apiKey || (b.provider === old.provider ? old.apiKey : ""), enabled: true };
  if (!AI.enabled(cfg)) return res.status(400).json({ ok: false, error: "Lengkapi penyedia, URL, model, dan API key" });
  try { const a = await AI.chat("Balas satu kata: OK", [{ role: "user", content: "ping" }], cfg); res.json({ ok: true, reply: a.slice(0, 60) }); }
  catch (e) { res.status(502).json({ ok: false, error: e.message }); }
});

// ---------- asisten Tensi AI di IR Lab ----------
// Klien mengirim konteks studi kasus + riwayat singkat. Bila AI belum diatur, klien memakai jawaban lokal.
api.post("/lab/assist", async (req, res) => {
  if (!AI.enabled()) return res.json({ mode: "local" });
  const b = req.body || {};
  const system = String(b.context || "").slice(0, 4000);
  const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-8)
    .filter(m => m && (m.role === "user" || m.role === "assistant"))
    .map(m => ({ role: m.role, content: String(m.content || "").slice(0, 2000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return res.status(400).json({ error: "Pertanyaan kosong" });
  try { res.json({ mode: "llm", model: AI.aiLabel(), answer: await AI.chat(system, messages) }); }
  catch (e) { res.json({ mode: "local", error: e.message }); }
});

// ---------- error ----------
api.use((req, res) => res.status(404).json({ error: "Endpoint tidak ditemukan" }));
api.use((err, req, res, next) => {
  const status = err.status || (err.type === "entity.parse.failed" ? 400 : err.type === "entity.too.large" ? 413 : 500);
  if (status >= 500) console.error(err);
  const msg = status === 413 ? `File terlalu besar (maks ${MAX_UPLOAD_MB} MB)` : status >= 500 ? "Kesalahan server: " + err.message : err.message;
  res.status(status).json({ error: msg });
});
