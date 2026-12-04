// Server Adhyaksa ThreatLens: REST API + SQLite, dan menyajikan aplikasi Vue.
//   npm run dev   -> Vite dalam mode middleware (hot reload) di port yang sama
//   npm start     -> menyajikan hasil build (dist/)
import express from "express";
import path from "node:path";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { dbPath } from "./db/index.js";
import { api } from "./routes/api.js";

try { process.loadEnvFile?.(); } catch { /* .env opsional */ }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEV = process.argv.includes("--dev");
const PORT = Number(process.env.PORT) || 5173;
// HOST=0.0.0.0 (bawaan): bisa dibuka dari perangkat lain di WiFi/LAN yang sama. HOST=127.0.0.1: hanya komputer ini.
const HOST = process.env.HOST || "0.0.0.0";

const app = express();
const server = http.createServer(app);
app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use("/api", api);

if (DEV) {
  const { createServer } = await import("vite");
  const vite = await createServer({ configFile: path.join(ROOT, "vite.config.js"), server: { middlewareMode: true, hmr: { server } }, appType: "spa" });
  app.use(vite.middlewares);
} else {
  const dist = path.join(ROOT, "dist");
  if (!fs.existsSync(path.join(dist, "index.html"))) {
    console.error("Folder dist/ belum ada. Jalankan: npm run build  (atau npm run dev untuk mode pengembangan)");
    process.exit(1);
  }
  app.use(express.static(dist, { index: false }));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, "index.html")));
}

/** Alamat IPv4 jaringan lokal (WiFi/LAN) komputer ini. */
function lanAddrs() {
  return Object.entries(os.networkInterfaces()).flatMap(([name, list]) =>
    (list || []).filter(a => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")).map(a => ({ name, ip: a.address })));
}

server.listen(PORT, HOST, () => {
  console.log(`Adhyaksa ThreatLens berjalan (${DEV ? "dev" : "produksi"})`);
  console.log(`  Komputer ini : http://localhost:${PORT}`);
  if (HOST === "0.0.0.0" || HOST === "::") {
    for (const a of lanAddrs()) console.log(`  Jaringan     : http://${a.ip}:${PORT}   (${a.name})`);
    console.log("  Buka alamat 'Jaringan' dari HP/laptop lain di WiFi yang sama.");
  }
  console.log(`Database SQLite: ${dbPath}`);
});
