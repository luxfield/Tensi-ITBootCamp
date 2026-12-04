// npm run db:reset  -> hapus database (semua kasus & threat intel), lalu buat ulang dengan threat intel awal (shared/intel.js).
// Pengaturan AI ikut terhapus.
import fs from "node:fs";
import path from "node:path";

try { process.loadEnvFile?.(); } catch { /* .env opsional */ }
const file = path.resolve(process.env.DB_PATH || "data/threatlens.db");
for (const f of [file, file + "-wal", file + "-shm"]) fs.rmSync(f, { force: true });
const { dbPath } = await import("../server/db/index.js");
console.log("Database direset:", dbPath);
