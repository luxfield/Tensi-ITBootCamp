// Tensi Endpoint Protection: antivirus simulasi di SOC-WS01.
// Mencatat deteksi dari uji flashdisk, menjalankan pemindaian berprogres, dan membersihkan (karantina) NusaLoader.
import { reactive } from "vue";
import { MALWARE } from "./malware.js";
import { at, sb, sbThreat, sbEvent } from "./sandbox.js";
import { wazuhPush } from "./wazuhData.js";
import { markTask } from "./tasks.js";

const STAGE2 = "C:\\Users\\soc.analyst\\AppData\\Local\\Temp\\stage2.ps1";

export const tensi = reactive({
  realtime: true,
  detections: [],   // { at, name, where, level: mal|sus, status: aktif|diblokir|dikarantina }
  scan: null,       // { kind, progress, file, count, found }
  lastScan: null,   // { at, kind, count, found }
  alert: 0          // naik setiap ada deteksi baru (untuk animasi ikon)
});

const addDet = (name, where, level, status) => {
  if (tensi.detections.some(d => d.name === name && d.status === status)) return;
  tensi.detections.unshift({ at: at(), name, where, level, status });
  tensi.alert++;
};

/** Dipanggil simulasi USB. kind: device | blocked | payload | asr */
export function tensiDetect(kind, vid) {
  if (kind === "device") {
    addDet(MALWARE.device, "Perangkat USB " + vid, "mal", "aktif");
    wazuhPush(5001, { threat: MALWARE.device, file: "USB\\" + vid, act: "alert" });
  } else if (kind === "blocked") {
    addDet(MALWARE.device, "Perangkat USB " + vid, "sus", "diblokir");
  } else if (kind === "asr") {
    addDet(MALWARE.payload, "powershell.exe -enc (diblokir ASR)", "sus", "diblokir");
  } else if (kind === "payload") {
    addDet(MALWARE.payload, STAGE2, "mal", "aktif");
    wazuhPush(554, STAGE2);
    wazuhPush(5002, { threat: MALWARE.payload, file: STAGE2, act: "alert" });
  }
}

/** Ada malware yang masih aktif? */
export const infected = () => tensi.detections.some(d => d.status === "aktif") || sb.procs.some(p => p.flag === "mal" && p.state === "run");

const FILES = ["C:\\Windows\\System32\\drivers", "C:\\Windows\\System32\\config", "C:\\Program Files", "C:\\Program Files (x86)\\ossec-agent",
  "C:\\ProgramData\\Microsoft", "C:\\Users\\soc.analyst\\Documents", "C:\\Users\\soc.analyst\\Downloads", "C:\\Users\\soc.analyst\\AppData\\Local\\Temp",
  "C:\\IR\\evidence", "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", "Memori proses (" + "powershell.exe, explorer.exe)", "Perangkat USB terhubung"];

/** Pindai cepat (~4 dtk) atau penuh (~8 dtk) dengan progres. */
export async function runScan(kind) {
  if (tensi.scan) return;
  const total = kind === "full" ? 48213 : 6142, ms = kind === "full" ? 8000 : 4000, steps = 60;
  tensi.scan = { kind, progress: 0, file: FILES[0], count: 0, found: 0 };
  for (let i = 1; i <= steps; i++) {
    await new Promise(r => setTimeout(r, ms / steps));
    if (!tensi.scan) return;
    tensi.scan.progress = Math.round(i / steps * 100);
    tensi.scan.count = Math.round(total * i / steps);
    tensi.scan.file = FILES[Math.min(FILES.length - 1, Math.floor(i / steps * FILES.length))];
    if (i === Math.round(steps * 0.7) && infected()) tensi.scan.found = tensi.detections.filter(d => d.status === "aktif").length || 1;
  }
  const found = infected() ? tensi.scan.found || 1 : 0;
  tensi.lastScan = { at: at(), kind, count: total, found };
  tensi.scan = null;
  sbEvent(5007, "Tensi", "Pemindaian " + (kind === "full" ? "penuh" : "cepat") + " selesai: " + total + " objek, " + found + " ancaman", found ? "warn" : "info");
  markTask("scan");
  return found;
}
export const stopScan = () => { tensi.scan = null; };

/** Karantina & bersihkan: hentikan proses jahat, pindahkan file ke karantina, putus koneksi C2. */
export function cleanUp(unplug) {
  let n = 0;
  sb.procs.forEach(p => { if (p.flag === "mal" && p.state === "run") { p.state = "exit"; p.note = "Dihentikan Tensi (karantina)"; n++; } });
  tensi.detections.forEach(d => { if (d.status === "aktif") { d.status = "dikarantina"; n++; } });
  if (unplug) unplug();
  if (n) {
    sbThreat("info", "Tensi: " + MALWARE.family + " dikarantina", "Proses powershell.exe dihentikan, stage2.ps1 dipindahkan ke karantina, koneksi C2 diputus", "");
    wazuhPush(5003, { threat: MALWARE.payload, file: STAGE2, act: "quarantine" });
    markTask("clean");
  }
  return n;
}
