// Data & utilitas tampilan Wazuh (inti). 
import { reactive } from "vue";
import { EVENTS, VID, DOM, IP, HASH, labNow } from "./labData.js";

export const AGENTS = [
  { id: "000", name: "wazuh-manager", ip: "10.20.1.2", os: "Ubuntu 22.04.4 LTS", group: "-", status: "active" },
  { id: "001", name: "SOC-WS01", ip: "10.20.1.15", os: "Microsoft Windows 11 Pro", group: "default, soc", status: "active" },
  { id: "002", name: "SLN-LT-0231", ip: "10.20.4.31", os: "Microsoft Windows 11 Pro", group: "default, endpoint", status: "active" },
  { id: "003", name: "SLN-LT-0198", ip: "10.20.4.44", os: "Microsoft Windows 10 Pro", group: "default, endpoint", status: "disconnected" }
];
const AG = n => AGENTS.find(a => a.name === n);

/* ---------- alert ---------- */
let SEQ = 0;
function mk(time, agent, rule, extra, kind) {
  const a = AG(agent);
  return Object.assign({ _k: kind || "", _seq: SEQ++, timestamp: time,
    agent: { id: a.id, name: a.name, ip: a.ip },
    manager: { name: "wazuh-manager" }, rule: Object.assign({ firedtimes: 1, mail: rule.level >= 12 }, rule),
    decoder: { name: agent === "wazuh-manager" ? "ossec" : "windows_eventchannel" }, location: agent === "wazuh-manager" ? "wazuh-monitord" : "EventChannel",
    id: "1764" + String(100000 + SEQ * 7919).slice(-6) + "." + (300000 + SEQ * 131) }, extra);
}
const sys = (eid, ch, msg, hw) => { const o = { data: { win: { system: { eventID: String(eid), channel: ch } } }, full_log: msg }; if (hw) o.data.hwguard = hw; return o; };
const MITRE = (id, tac, tech) => ({ mitre: { id: [id], tactic: [tac], technique: [tech] } });
const T = s => "2026-11-23T" + s + ".000+07:00";
/* Deteksi antivirus Tensi (dikirim ke Wazuh lewat agent, grup "malware") */
const tensi = (name, file, act) => ({ data: { tensi: { threat: name, file, action: act, engine: "Tensi Endpoint Protection 3.2" } }, decoder: { name: "tensi" }, location: "Tensi", full_log: "Tensi: " + name + " terdeteksi pada " + file + " (tindakan: " + act + ")" });
/* File Integrity Monitoring (syscheck) */
const fim = (path, ev, sha) => ({ syscheck: { path, event: ev, sha256_after: sha || "", uname_after: "SLN\\bayu.f", mode: "realtime" }, decoder: { name: "syscheck_new_entry" }, location: "syscheck", full_log: "File '" + path + "' " + (ev === "added" ? "added" : "modified") });
export const STAGE2_SHA = "7b1f0e3c9a52d4e8f6a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5a6b";
export const ALERTS = reactive([
  mk(T("08:00:04"), "wazuh-manager", { id: "502", level: 3, description: "Wazuh server started.", groups: ["ossec"] }, { full_log: "ossec: Manager started." }),
  mk(T("08:05:12"), "SLN-LT-0231", { id: "100210", level: 3, description: "USB HID terhubung: VID_046D&PID_C52B (ada di whitelist)", groups: ["hardware_guard", "usb"] },
    sys(6416, "Security", "New external device recognized: Logitech Unifying Receiver VID_046D&PID_C52B", { vid_pid: "VID_046D&PID_C52B", whitelist: "true", typing_cps: "0" })),
  mk(T("09:41:30"), "SOC-WS01", { id: "60106", level: 3, description: "Windows logon success.", groups: ["windows", "authentication_success"] }, sys(4624, "Security", "An account was successfully logged on. SLN\\soc.analyst Logon Type 2")),
  mk(T("10:58:40"), "SLN-LT-0231", Object.assign({ id: "92213", level: 6, description: "Dokumen Office ber-makro diunduh dari internet (Zone 3) ke folder Downloads", groups: ["sysmon", "sysmon_eid11_detections"] }, MITRE("T1566.001", "Initial Access", "Spearphishing Attachment")),
    sys(11, "Microsoft-Windows-Sysmon/Operational", EVENTS[0][3])),
  mk(T("10:58:41"), "SLN-LT-0231", Object.assign({ id: "554", level: 7, description: "File added to the system: surat_panggilan_kejari.docm", groups: ["ossec", "syscheck", "syscheck_entry_added"] }, MITRE("T1566.001", "Initial Access", "Spearphishing Attachment")),
    fim("c:\\users\\bayu.f\\downloads\\surat_panggilan_kejari.docm", "added", HASH)),
  mk(T("10:58:43"), "SLN-LT-0231", Object.assign({ id: "100300", level: 12, description: "Tensi: TrojanDownloader:O97M/NusaLoader.B terdeteksi di lampiran .docm (tidak dikarantina, mode audit)", groups: ["tensi", "malware", "virus"] }, MITRE("T1204.002", "Execution", "Malicious File")),
    tensi("TrojanDownloader:O97M/NusaLoader.B", "C:\\Users\\bayu.f\\Downloads\\surat_panggilan_kejari.docm", "audit")),
  mk(T("10:59:02"), "SLN-LT-0231", Object.assign({ id: "92058", level: 7, description: "WINWORD.EXE membuka dokumen macro-enabled (.docm)", groups: ["sysmon", "sysmon_eid1_detections"] }, MITRE("T1204.002", "Execution", "Malicious File")),
    sys(1, "Microsoft-Windows-Sysmon/Operational", EVENTS[1][3])),
  mk(T("10:59:20"), "SLN-LT-0231", { id: "60106", level: 3, description: "Windows logon success.", groups: ["windows", "authentication_success"] }, sys(4624, "Security", EVENTS[2][3])),
  mk(T("11:02:11"), "SLN-LT-0231", Object.assign({ id: "100210", level: 12, description: "USB HID tak dikenal: " + VID + " tidak ada di whitelist, kecepatan ketik 1100 cps", groups: ["hardware_guard", "usb", "badusb"] }, MITRE("T1200", "Initial Access", "Hardware Additions")),
    sys(6416, "Security", EVENTS[3][3], { vid_pid: VID, vendor: "Arduino LLC", class: "Keyboard", whitelist: "false", typing_cps: "1100", human_cps: "8" }), "usb"),
  mk(T("11:02:14"), "SLN-LT-0231", Object.assign({ id: "100211", level: 13, description: "PowerShell encoded command dengan jendela tersembunyi, 3 detik setelah HID terpasang", groups: ["sysmon", "powershell", "badusb"] }, MITRE("T1059.001", "Execution", "PowerShell")),
    sys(1, "Microsoft-Windows-Sysmon/Operational", EVENTS[4][3]), "ps"),
  mk(T("11:02:16"), "SLN-LT-0231", Object.assign({ id: "100213", level: 8, description: "DNS query ke domain mencurigakan: " + DOM, groups: ["sysmon", "dns"] }, MITRE("T1071.004", "Command and Control", "DNS")),
    sys(22, "Microsoft-Windows-Sysmon/Operational", EVENTS[5][3]), "c2"),
  mk(T("11:02:17"), "SLN-LT-0231", Object.assign({ id: "100212", level: 10, description: "Koneksi keluar powershell.exe ke IP eksternal " + IP + ":443", groups: ["sysmon", "network", "c2"] }, MITRE("T1071.001", "Command and Control", "Web Protocols")),
    sys(3, "Microsoft-Windows-Sysmon/Operational", EVENTS[6][3]), "c2"),
  mk(T("11:02:19"), "SLN-LT-0231", Object.assign({ id: "554", level: 7, description: "File added to the system: stage2.ps1 (diunduh dari " + DOM + ")", groups: ["ossec", "syscheck", "syscheck_entry_added"] }, MITRE("T1105", "Command and Control", "Ingress Tool Transfer")),
    fim("c:\\users\\bayu.f\\appdata\\local\\temp\\stage2.ps1", "added", STAGE2_SHA)),
  mk(T("11:02:21"), "SLN-LT-0231", Object.assign({ id: "100301", level: 14, description: "Tensi: Trojan:PowerShell/NusaLoader.A aktif di memori (powershell.exe tersembunyi)", groups: ["tensi", "malware", "trojan"] }, MITRE("T1059.001", "Execution", "PowerShell")),
    tensi("Trojan:PowerShell/NusaLoader.A", "C:\\Users\\bayu.f\\AppData\\Local\\Temp\\stage2.ps1", "audit"))
]);

/* Alert langsung dari uji flashdisk di SOC-WS01 (dipanggil usbSim.js) */
const LIVE_RULES = {
  6416: { id: "100210", level: 5, description: "Perangkat USB baru terhubung", groups: ["hardware_guard", "usb"] },
  6423: { id: "100220", level: 7, description: "Instalasi perangkat USB diblokir kebijakan (Device Installation Restrictions)", groups: ["hardware_guard", "usb", "policy"] },
  4101: Object.assign({ id: "100221", level: 12, description: "Keystroke injection terdeteksi, keyboard baru dinonaktifkan", groups: ["hardware_guard", "badusb"] }, MITRE("T1200", "Initial Access", "Hardware Additions")),
  1121: Object.assign({ id: "92950", level: 10, description: "Defender ASR memblokir PowerShell -EncodedCommand", groups: ["windows_defender", "asr"] }, MITRE("T1059.001", "Execution", "PowerShell")),
  1: Object.assign({ id: "100211", level: 13, description: "PowerShell encoded command dengan jendela tersembunyi", groups: ["sysmon", "powershell", "badusb"] }, MITRE("T1059.001", "Execution", "PowerShell")),
  22: Object.assign({ id: "100213", level: 8, description: "DNS query ke domain mencurigakan: " + DOM, groups: ["sysmon", "dns"] }, MITRE("T1071.004", "Command and Control", "DNS")),
  3: Object.assign({ id: "100212", level: 10, description: "Koneksi keluar powershell.exe ke IP eksternal " + IP + ":443", groups: ["sysmon", "network", "c2"] }, MITRE("T1071.001", "Command and Control", "Web Protocols")),
  5001: Object.assign({ id: "100302", level: 12, description: "Tensi: HackTool:HID/RubberDucky terdeteksi (flashdisk mengaku keyboard)", groups: ["tensi", "malware", "badusb"] }, MITRE("T1200", "Initial Access", "Hardware Additions")),
  5002: Object.assign({ id: "100301", level: 14, description: "Tensi: Trojan:PowerShell/NusaLoader.A aktif di memori", groups: ["tensi", "malware", "trojan"] }, MITRE("T1059.001", "Execution", "PowerShell")),
  5003: { id: "100303", level: 5, description: "Tensi: ancaman dikarantina / dibersihkan", groups: ["tensi", "malware", "remediation"] },
  554: Object.assign({ id: "554", level: 7, description: "File added to the system: stage2.ps1", groups: ["ossec", "syscheck", "syscheck_entry_added"] }, MITRE("T1105", "Command and Control", "Ingress Tool Transfer"))
};
export function wazuhPush(eid, msg, vid) {
  const r = LIVE_RULES[eid]; if (!r) return;
  const n = labNow(), p = x => String(x).padStart(2, "0"), w = new Date(n.getTime() + 7 * 3600000);
  const ts = "2026-11-23T" + p(w.getUTCHours()) + ":" + p(w.getUTCMinutes()) + ":" + p(w.getUTCSeconds()) + ".000+07:00";
  const rule = Object.assign({}, r); if (eid === 6416 && vid === VID) { rule.level = 10; rule.description = "USB HID tak dikenal terhubung: " + vid; }
  const extra = eid >= 5000 && eid < 5100 ? tensi(msg.threat, msg.file, msg.act) : eid === 554 ? fim(msg, "added", STAGE2_SHA)
    : sys(eid, eid === 1121 ? "Microsoft-Windows-Windows Defender/Operational" : eid < 100 ? "Microsoft-Windows-Sysmon/Operational" : "Security", msg);
  const x = mk(ts, "SOC-WS01", rule, extra);
  if (vid) x.data.hwguard = { vid_pid: vid };
  x._live = true;
  ALERTS.push(x);
}

/* ---------- util ---------- */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmtTs = t => { const m = /(\d+)-(\d+)-(\d+)T([\d:.]+)/.exec(t); return MON[+m[2] - 1] + " " + +m[3] + ", " + m[1] + " @ " + m[4]; };
export const get = (o, path) => path.split(".").reduce((v, k) => v == null ? v : v[k], o);
export const sev = l => l >= 15 ? "crit" : l >= 12 ? "high" : l >= 7 ? "med" : "low";
export const sorted = () => ALERTS.slice().sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b._seq - a._seq);
export function flat(o, pre, out) {
  Object.keys(o).forEach(k => { if (k[0] === "_") return; const v = o[k], p = pre ? pre + "." + k : k;
    if (v && typeof v === "object" && !Array.isArray(v)) flat(v, p, out); else out.push([p, Array.isArray(v) ? v.join(", ") : String(v)]); });
  return out;
}
export const clean = o => JSON.parse(JSON.stringify(o, (k, v) => k[0] === "_" ? undefined : v));
/* DQL sederhana: field:nilai, field>=n, digabung "and"; selain itu teks bebas */
export function match(a, q) {
  q = q.trim(); if (!q) return true;
  return q.split(/\s+and\s+/i).every(term => {
    const m = /^([\w.]+)\s*(>=|<=|>|<|:)\s*"?([^"]*?)"?$/.exec(term.trim());
    if (!m) return JSON.stringify(clean(a)).toLowerCase().includes(term.trim().toLowerCase());
    let v = get(a, m[1]); if (v == null) return false; if (Array.isArray(v)) v = v.join(" ");
    const want = m[3].replace(/\*/g, "").toLowerCase();
    if (m[2] === ":") return String(v).toLowerCase().includes(want);
    const n = +v, t = +m[3]; return m[2] === ">=" ? n >= t : m[2] === "<=" ? n <= t : m[2] === ">" ? n > t : n < t;
  });
}

