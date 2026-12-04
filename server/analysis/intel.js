// Basis threat intel lokal (SQLite) + pemeriksaan nomor HP.
import { get, run, nowTs } from "../db/index.js";
import { normPhone } from "./ioc.js";

const OPERATORS = [
  [/^81[1-3]|^82[1-3]|^85[1-3]/, "Telkomsel"], [/^81[4-6]|^85[5-8]/, "Indosat Ooredoo"], [/^81[7-9]|^859|^87[78]/, "XL Axiata"],
  [/^83[1-3]|^838/, "Axis"], [/^89[5-9]/, "Tri (3)"], [/^88[1-9]/, "Smartfren"]
];

export function phoneInfo(raw) {
  const e164 = normPhone(raw);
  if (!e164) return null;
  const local = e164.slice(3);
  return { e164, operator: OPERATORS.find(([re]) => re.test(local))?.[1] || "tidak dikenal", digits: local.length + 1 };
}

/** Cari indikator di basis intel. Domain juga dicocokkan dengan domain induknya. */
export function lookup(type, value) {
  if (type === "domain") {
    const parts = value.toLowerCase().split(".");
    for (let i = 0; i < parts.length - 1; i++) {
      const d = parts.slice(i).join(".");
      const r = get("SELECT * FROM threat_intel WHERE type = 'domain' AND value = ?", d);
      if (r) return { ...r, matched: d };
    }
    return null;
  }
  return get("SELECT * FROM threat_intel WHERE type = ? AND value = ?", type, value) || null;
}

export function addIntel({ type, value, verdict, severity, confidence, source, detail }) {
  run(`INSERT INTO threat_intel (type, value, verdict, severity, confidence, source, detail, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (type, value) DO UPDATE SET verdict = excluded.verdict, severity = excluded.severity, confidence = excluded.confidence,
         source = excluded.source, detail = excluded.detail, updated_at = excluded.updated_at`,
    type, value, verdict, severity, confidence, source, detail, nowTs());
}

/** Hasil pemeriksaan satu IOC sebagai bukti (finding). type: domain | ip | hash | phone | usb-hid */
export function intelFinding(type, value) {
  if (type === "phone") {
    const p = phoneInfo(value);
    if (!p) return { indicator: String(value), type, result: "suspicious", severity: 40, confidence: 0.5, detail: "Format bukan nomor seluler Indonesia yang valid (kemungkinan nomor spoof/virtual).", reference: "TL phone-check" };
    const r = lookup("phone", p.e164);
    const base = `Format valid, operator ${p.operator}.`;
    return r
      ? { indicator: p.e164, type, result: r.verdict, severity: r.severity, confidence: r.confidence, detail: `${base} ${r.detail}`, reference: r.source }
      : { indicator: p.e164, type, result: "unknown", severity: 0, confidence: 0.3, detail: `${base} Tidak ada di watchlist. Unknown ≠ aman.`, reference: "Watchlist internal" };
  }
  const key = type === "hash" ? String(value).replace(/^sha256:/, "").toLowerCase() : String(value).toLowerCase();
  const indicator = type === "hash" ? "sha256:" + key : key;
  const r = lookup(type, key);
  if (r) return { indicator, type, result: r.verdict, severity: r.severity, confidence: r.confidence,
    detail: `${r.detail}${r.matched && r.matched !== key ? ` (cocok dengan domain induk ${r.matched})` : ""}`, reference: r.source };
  return { indicator, type, result: "unknown", severity: 0, confidence: 0.2, detail: "Tidak ditemukan di basis threat intel lokal. Unknown ≠ aman.", reference: "Threat intel lokal" };
}

/** Kenali jenis IOC dari teks bebas (satu baris). */
export function classifyIoc(s) {
  const v = s.trim().replace(/\[\.\]/g, ".").replace(/^hxxp/i, "http");
  if (!v) return null;
  if (/^(sha256:)?[a-f0-9]{64}$/i.test(v)) return { type: "hash", value: v.replace(/^sha256:/i, "").toLowerCase() };
  if (/^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(v)) return { type: "ip", value: v.split(":")[0] };
  if (/^\w+:\/\//.test(v)) { const host = /^\w+:\/\/([^/:?#]+)/.exec(v)?.[1]; return host ? (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? { type: "ip", value: host } : { type: "domain", value: host.toLowerCase() }) : null; }
  if (/^VID_[0-9A-F]{4}&PID_[0-9A-F]{4}$/i.test(v)) return { type: "usb-hid", value: v.toUpperCase() };
  if (normPhone(v)) return { type: "phone", value: normPhone(v) };
  if (/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(v)) return { type: "domain", value: v.toLowerCase() };
  return null;
}
