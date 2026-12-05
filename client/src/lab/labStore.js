// State reaktif workstation SOC-WS01 (layar, jendela, notifikasi).
import { reactive, markRaw } from "vue";
import { configurePs } from "./psEngine.js";
import { EVENTS, HASH, DOM, IP, VID, EML1, DOCM_STRINGS, labNow } from "./labData.js";
import { sbAppOpen, sbAppClose, sbSignIn, sbLock, sbReboot } from "./sandbox.js";
import { markTask } from "./tasks.js";

/** Workstation analis. psState (sesi PowerShell) disimpan di objek ini agar bertahan saat jendela ditutup. */
export const machine = markRaw({ id: "soc", name: "SOC-WS01", sub: "Analyst workstation - Windows 11", user: "SOC Analyst", acct: "SLN\\soc.analyst", pass: "Soc@2026!" });

export const lab = reactive({
  screen: "login",          // login | desktop | power
  power: null,              // { cls, text, spin, logo, off }
  wins: {},                 // id -> { hidden, max, x, y, z, inst }
  z: 10,
  active: null,
  startOpen: false,
  toast: "", toastOn: false,
  full: false,
  clock: "",
  // Notepad (bertahan selama sesi, seperti file yang belum ditutup)
  np: { name: "Untitled", text: "", saved: "", zoom: 100, wrap: true, sb: true, q: "", font: 0, dark: false,
    files: { "IR-notes.txt": "Catatan IR INC-2026-1201-003\r\n- pelapor: Bayu Firmansyah\r\n- host: SLN-LT-0231\r\n", "catatan.txt": "belanja ATK, jadwal printer\r\n" } },
  // Efek di dalam layar (dipicu uji BadUSB)
  notices: [], av: null, run: null, flash: false,
  safe: null,                // layar "Selamat, virus tidak bisa masuk" setelah pelindung bekerja
  loginFails: 0,             // percobaan password salah (untuk animasi peringatan)
  login: { inject: null, submitTick: 0 }
});

let inst = 0;

// ---------- toast ----------
let toastTimer;
export function toast(m) {
  lab.toast = m; lab.toastOn = true;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { lab.toastOn = false; }, 2600);
}

/** Hubungkan workstation dengan store kasus & mesin PowerShell. Dipanggil sekali oleh LabView. */
export function initLab(store, localPnp) {
  configurePs({
    EVENTS, HASH, DOM, IP, VID, EML1, DOCM_STRINGS, now: labNow, localPnp,
    audit: msg => { toast("Respons dicatat: " + msg); store.workstationAudit(msg); }
  });
}

// ---------- jendela ----------
export function focusWin(id) { const w = lab.wins[id]; if (!w) return; w.z = ++lab.z; lab.active = id; }
const APP_TASK = { wazuh: "wazuh" };
export const openStage = reactive({}); // halaman awal yang diminta saat membuka aplikasi, mis. { tensi: "learn" }
export function openApp(id, page) {
  if (page) openStage[id] = page;
  if (APP_TASK[id]) markTask(APP_TASK[id]);
  const w = lab.wins[id];
  if (w) { w.hidden = false; focusWin(id); return; }
  sbAppOpen(id);
  const n = Object.keys(lab.wins).length;
  lab.wins[id] = { hidden: false, max: false, x: 90 + n * 28, y: 24 + n * 24, z: ++lab.z, inst: ++inst };
  lab.active = id;
}
export function closeApp(id) { delete lab.wins[id]; sbAppClose(id); }
export function toggleApp(id) {
  const w = lab.wins[id];
  if (!w) return openApp(id);
  if (w.hidden) { w.hidden = false; focusWin(id); }
  else if (w.z === lab.z) w.hidden = true;
  else focusWin(id);
}

// ---------- layar ----------
export function lockScreen() { sbLock(); lab.screen = "login"; lab.wins = {}; lab.startOpen = false; lab.notices = []; lab.run = null; lab.flash = false; }
export function signIn() { markTask("login"); lab.loginFails = 0; lab.screen = "desktop"; lab.wins = {}; sbSignIn(); openApp("mail"); }

/** Restart / Shut down meniru Windows 11. */
let powerRun = 0;
export function powerCycle(restart) {
  const id = ++powerRun;
  const later = (ms, fn) => setTimeout(() => { if (id === powerRun) fn(); }, ms);
  // Catatan Notepad yang belum disimpan hilang, seperti komputer asli.
  if (lab.np.text !== lab.np.saved) { lab.np.text = lab.np.saved; if (!lab.np.saved) lab.np.name = "Untitled"; }
  sbLock(); lab.wins = {}; lab.startOpen = false; lab.notices = []; lab.run = null;
  lab.screen = "power";
  lab.power = { cls: "pwr bye", text: restart ? "Restarting" : "Shutting down", spin: true };
  const boot = () => {
    lab.power = { cls: "pwr black" }; sbReboot();
    later(1300, () => { lab.power = { cls: "pwr boot", logo: true, spin: true }; });
    later(5200, () => { lab.power = { cls: "pwr black" }; });
    later(5700, () => { lab.power = null; lockScreen(); });
  };
  lab.bootNow = boot;
  later(3200, () => { if (restart) boot(); else lab.power = { cls: "pwr black off", off: true }; });
}
