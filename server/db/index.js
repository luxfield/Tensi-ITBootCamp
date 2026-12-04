// Koneksi SQLite memakai modul bawaan Node (node:sqlite) - tanpa kompilasi native.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import INTEL from "../../shared/intel.js";

const DB_PATH = path.resolve(process.env.DB_PATH || "data/threatlens.db");
const VERSION = 2;
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

// Database versi lama (data skenario tetap) tidak kompatibel: buat ulang. Pengaturan AI dipertahankan.
const current = db.prepare("PRAGMA user_version").get().user_version;
if (current < VERSION) {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'settings'").all();
  db.exec("PRAGMA foreign_keys = OFF");
  tables.forEach(t => db.exec(`DROP TABLE IF EXISTS "${t.name}"`));
  db.exec("PRAGMA foreign_keys = ON");
}
db.exec(fs.readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
db.exec(`PRAGMA user_version = ${VERSION}`);

export const dbPath = DB_PATH;

/** Jalankan fn di dalam satu transaksi. */
export function tx(fn) {
  db.exec("BEGIN");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (e) { db.exec("ROLLBACK"); throw e; }
}

/** Waktu lokal server, format "YYYY-MM-DD HH:MM:SS". */
export const nowTs = () => {
  const d = new Date(), p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

export const all = (sql, ...params) => db.prepare(sql).all(...params);
export const get = (sql, ...params) => db.prepare(sql).get(...params);
export const run = (sql, ...params) => db.prepare(sql).run(...params);

/** Isi basis threat intel awal bila masih kosong. */
export function seedIntel() {
  if (get("SELECT COUNT(*) AS n FROM threat_intel").n) return false;
  tx(() => INTEL.forEach(i => run(
    "INSERT INTO threat_intel (type, value, verdict, severity, confidence, source, detail, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    i.type, i.value, i.verdict, i.severity, i.confidence, i.source, i.detail, nowTs())));
  return true;
}
seedIntel();
