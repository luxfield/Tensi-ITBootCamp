// Pemantau sandbox interaktif: proses, koneksi, DNS, HTTP, ancaman, dan event di SOC-WS01.
// Diisi langsung oleh simulasi (aplikasi dibuka/ditutup, uji BadUSB) sehingga panel ikut berubah secara live.
import { reactive } from "vue";
import { labNow } from "./labData.js";

/** Proses yang dijalankan aplikasi desktop (id aplikasi -> image & command line). */
const APP_PROC = {
  mail: ["msedge.exe", '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --app=https://mail.samudra-logistik.example'],
  wazuh: ["msedge.exe", '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --app=https://wazuh.soc.samudra-logistik.example'],
  tl: ["msedge.exe", '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --app=https://threatlens.soc.samudra-logistik.example'],
  notes: ["notepad.exe", '"C:\\Windows\\system32\\notepad.exe"'],
  ps: ["powershell.exe", '"C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"'],
  usbguard: ["UsbGuard.exe", '"C:\\Program Files\\SLN\\UsbGuard\\UsbGuard.exe"']
};

export const sb = reactive({
  t0: Date.now(),
  procs: [],     // { pid, ppid, name, cmd, user, state: run|exit, flag: ""|sus|mal, note, at, app }
  conns: [],     // { at, pid, proc, ip, port, proto, domain, flag }
  dns: [],       // { at, domain, ips, flag }
  http: [],      // { at, pid, proc, method, url, status, size, flag }
  threats: [],   // { at, flag: mal|sus|info, name, detail, mitre }
  events: [],    // { at, id, src, msg, lvl }
  sel: null,     // pid proses yang dipilih
  tab: "http",   // tab panel bawah yang terbuka
  // Progres serangan USB Rubber Ducky: stage 0 = belum ada, 1 colok .. 5 C2; blockedAt = tahap yang dihentikan
  duck: { stage: 0, blockedAt: 0, by: "", at: "" }
});

let nextPid = 4312;
const newPid = () => (nextPid += 4 + Math.floor(Math.random() * 60) * 4);
export const at = () => { const d = labNow(), p = n => String(n).padStart(2, "0"); return p((d.getUTCHours() + 7) % 24) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()); };
/** Timeshift ala sandbox: milidetik sejak sesi dimulai. */
export const ms = () => Date.now() - sb.t0;
const explorer = () => sb.procs.find(p => p.name === "explorer.exe" && p.state === "run");

/** Proses inti Windows yang berjalan sejak boot. */
function boot() {
  sb.procs = [
    { pid: 4, ppid: 0, name: "System", cmd: "", user: "SYSTEM" },
    { pid: 620, ppid: 4, name: "smss.exe", cmd: "\\SystemRoot\\System32\\smss.exe", user: "SYSTEM" },
    { pid: 812, ppid: 620, name: "wininit.exe", cmd: "wininit.exe", user: "SYSTEM" },
    { pid: 884, ppid: 812, name: "services.exe", cmd: "C:\\Windows\\system32\\services.exe", user: "SYSTEM" },
    { pid: 904, ppid: 812, name: "lsass.exe", cmd: "C:\\Windows\\system32\\lsass.exe", user: "SYSTEM" },
    { pid: 1236, ppid: 884, name: "svchost.exe", cmd: "C:\\Windows\\system32\\svchost.exe -k netsvcs -p", user: "SYSTEM" },
    { pid: 2148, ppid: 884, name: "wazuh-agent.exe", cmd: '"C:\\Program Files (x86)\\ossec-agent\\wazuh-agent.exe"', user: "SYSTEM" },
    { pid: 2216, ppid: 884, name: "Sysmon64.exe", cmd: "C:\\Windows\\Sysmon64.exe", user: "SYSTEM" },
    { pid: 2380, ppid: 884, name: "MsMpEng.exe", cmd: '"C:\\ProgramData\\Microsoft\\Windows Defender\\platform\\MsMpEng.exe"', user: "SYSTEM" },
    { pid: 3020, ppid: 812, name: "winlogon.exe", cmd: "winlogon.exe", user: "SYSTEM" }
  ].map(p => ({ state: "run", flag: "", note: "", at: "08:00:02", app: null, files: 0, reg: 0, net: 0, ...p }));
  // Lalu lintas latar normal: Windows Update & agen Wazuh
  const svc = sb.procs.find(p => p.pid === 1236), wz = sb.procs.find(p => p.pid === 2148);
  svc.net = 3; wz.net = 1; svc.files = 41; svc.reg = 212; wz.files = 18; wz.reg = 37;
  sb.dns = [{ ms: 2210, at: "08:00:04", domain: "ctldl.windowsupdate.com", ips: ["93.184.221.240"], flag: "" }];
  sb.conns = [
    { ms: 1830, at: "08:00:03", pid: 2148, proc: "wazuh-agent.exe", ip: "10.20.1.2", port: 1514, proto: "TCP", domain: "wazuh-manager", flag: "" },
    { ms: 2260, at: "08:00:04", pid: 1236, proc: "svchost.exe", ip: "93.184.221.240", port: 80, proto: "TCP", domain: "ctldl.windowsupdate.com", flag: "" }
  ];
  sb.http = [
    { ms: 2301, at: "08:00:04", pid: 1236, proc: "svchost.exe", method: "GET", url: "http://ctldl.windowsupdate.com/msdownload/update/v3/static/trustedr/en/disallowedcertstl.cab", status: 304, size: "-", type: "", flag: "" },
    { ms: 2297, at: "08:00:04", pid: 1236, proc: "svchost.exe", method: "GET", url: "http://ctldl.windowsupdate.com/msdownload/update/v3/static/trustedr/en/authrootstl.cab", status: 200, size: "7.61 Kb", type: "compressed", flag: "" }
  ];
}
boot();

function spawn(p) {
  const x = reactive({ pid: newPid(), ppid: 0, cmd: "", user: "SLN\\soc.analyst", state: "run", flag: "", note: "", at: at(), app: null,
    files: 5 + Math.floor(Math.random() * 60), reg: 20 + Math.floor(Math.random() * 180), net: 0, ...p });
  sb.procs.push(x);
  return x;
}

// ---------- siklus sesi ----------
export function sbSignIn() {
  if (explorer()) return;
  const ui = spawn({ ppid: 3020, name: "userinit.exe", cmd: "C:\\Windows\\system32\\userinit.exe" });
  spawn({ ppid: ui.pid, name: "explorer.exe", cmd: "C:\\Windows\\Explorer.EXE" });
  ui.state = "exit";
}
export function sbLock() { sb.procs.forEach(p => { if (p.app) p.state = "exit"; }); }
export function sbReboot() { boot(); sb.sel = null; }

export function sbAppOpen(id) {
  const m = APP_PROC[id]; if (!m) return;
  if (sb.procs.some(p => p.app === id && p.state === "run")) return;
  const pr = spawn({ ppid: explorer()?.pid || 3020, name: m[0], cmd: m[1], app: id });
  const host = (/https:\/\/([^\s"]+)/.exec(m[1]) || [])[1];
  if (host) {
    pr.net++;
    sbDns(host, ["10.20.1.8"], "");
    sbConn(pr, "10.20.1.8", 443, host, "");
    sbHttp(pr, "GET", "https://" + host + "/", 200, (20 + Math.floor(Math.random() * 80)) + " Kb", "html", "");
  }
}
export function sbAppClose(id) { sb.procs.forEach(p => { if (p.app === id) p.state = "exit"; }); }

// ---------- aktivitas ----------
export function sbProc(name, cmd, flag, note, opts = {}) {
  return spawn({ ppid: opts.ppid || explorer()?.pid || 3020, name, cmd, flag: flag || "", note: note || "", user: opts.user || "SLN\\soc.analyst" });
}
export const sbDns = (domain, ips, flag) => sb.dns.unshift({ ms: ms(), at: at(), domain, ips, flag: flag || "" });
export const sbConn = (proc, ip, port, domain, flag) => sb.conns.unshift({ ms: ms(), at: at(), pid: proc?.pid, proc: proc?.name || "-", ip, port, proto: "TCP", domain, flag: flag || "" });
export const sbHttp = (proc, method, url, status, size, type, flag) => sb.http.unshift({ ms: ms(), at: at(), pid: proc?.pid, proc: proc?.name || "-", method, url, status, size, type: type || "", flag: flag || "" });
export const sbThreat = (flag, name, detail, mitre, pid, proc) => sb.threats.unshift({ ms: ms(), at: at(), flag, name, detail, mitre: mitre || "", pid, proc });
export const sbEvent = (id, src, msg, lvl) => sb.events.unshift({ ms: ms(), at: at(), id, src, msg, lvl: lvl || "info" });

/** Catat kemajuan serangan Ducky. block = nama lapis pertahanan yang menghentikan di tahap ini. */
export function sbDuck(stage, block) {
  if (stage === 1) Object.assign(sb.duck, { blockedAt: 0, by: "", at: at() });
  sb.duck.stage = stage;
  if (block) { sb.duck.blockedAt = stage; sb.duck.by = block; }
}

/** Verdict sesi ala sandbox: berbahaya > mencurigakan > tidak ada ancaman. */
export function sbVerdict() {
  if (sb.threats.some(t => t.flag === "mal")) return { cls: "mal", label: "Aktivitas berbahaya" };
  if (sb.threats.some(t => t.flag === "sus")) return { cls: "sus", label: "Aktivitas mencurigakan" };
  return { cls: "ok", label: "Tidak ada ancaman terdeteksi" };
}

/** Tag otomatis dari temuan (ditampilkan di bilah atas). */
export function sbTags() {
  const t = new Set();
  sb.threats.forEach(x => {
    if (/Ducky|HID/i.test(x.name)) { t.add("badusb"); t.add("rubberducky"); }
    if (/PowerShell/i.test(x.name + x.detail)) t.add("powershell");
    if (/C2|server penyerang/i.test(x.name + x.detail)) t.add("c2");
    if (/ASR|diblokir|dinonaktifkan/i.test(x.name + x.detail)) t.add("blocked");
  });
  return [...t];
}
