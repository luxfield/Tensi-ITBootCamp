// Daftar tugas IR Lab (13 tugas) + jawaban IOC. Tugas tercentang otomatis saat peserta melakukan aksinya di desktop.
import { reactive, computed } from "vue";
import { HASH, DOM, IP, VID } from "@shared/iocs.js";

const KEY = "irlab_tasks_v2";

/** Fase -> tugas. `do` = langkah singkat, `cmd` = perintah yang bisa disalin. */
export const PHASES = [
  { title: "Masuk & baca laporan", tasks: [
    { id: "login", title: "Masuk ke komputer analis", do: "Ketik password di layar login lalu tekan Enter.", cmd: "Soc@2026!" },
    { id: "mail", title: "Buka email phishing yang dilaporkan", do: "Di Zimbra Mail, klik email “[URGENT] Surat Panggilan Saksi”. Perhatikan nada mendesak dan tautannya." },
    { id: "header", title: "Periksa header email (Show Original)", do: "Saat email terbuka: Actions → Show Original. Cari spf=fail, Return-Path yang berbeda, dan IP pengirim." }
  ] },
  { title: "Periksa lampiran", tasks: [
    { id: "hash", title: "Hitung hash SHA256 lampiran", do: "Buka PowerShell dari desktop, lalu jalankan:", cmd: "Get-FileHash C:\\IR\\evidence\\surat_panggilan_kejari.docm" },
    { id: "macro", title: "Bongkar makro di dokumen Word", do: "Masih di PowerShell, lihat isi makro tanpa membuka Word:", cmd: "olevba C:\\IR\\evidence\\surat_panggilan_kejari.docm" }
  ] },
  { title: "Remote ke laptop korban", tasks: [
    { id: "remote", title: "Masuk ke laptop korban dari jarak jauh", do: "Hubungkan PowerShell ke laptop Bayu:", cmd: "Enter-PSSession SLN-LT-0231" },
    { id: "net", title: "Cari koneksi ke server penyerang", do: "Di sesi remote, lihat koneksi jaringan aktif dan catat IP asing yang dihubungi:", cmd: "netstat -ano" }
  ] },
  { title: "Pantau SIEM", tasks: [
    { id: "wazuh", title: "Buka dashboard Wazuh", do: "Klik ikon Wazuh di desktop. Cari alert USB (Hardware-Guard) dan Sysmon dari laptop korban." }
  ] },
  { title: "Uji flashdisk berbahaya", tasks: [
    { id: "usb", title: "Colokkan flashdisk “DATA GAJI 2026”", do: "Seret flashdisk ke port USB (atau tombol Colokkan) dan amati apa yang terjadi di layar." },
    { id: "guard", title: "Buka aplikasi USB Guard", do: "Klik ikon USB Guard di desktop untuk melihat kebijakan perangkat." },
    { id: "policy", title: "Terapkan kebijakan pertahanan", do: "Di USB Guard, aktifkan whitelist perangkat (dan/atau deteksi keystroke), lalu tekan Terapkan." },
    { id: "blocked", title: "Uji ulang sampai serangan tercegah", do: "Cabut flashdisk, lalu colokkan lagi. Tugas selesai jika serangan dihentikan oleh pertahanan." }
  ] },
  { title: "Lanjut ke ThreatLens", tasks: [
    { id: "tl", title: "Buka ThreatLens untuk merangkum bukti", do: "Klik ikon Adhyaksa ThreatLens di desktop (atau menu ThreatLens di navbar)." }
  ] }
];
export const TASKS = PHASES.flatMap(p => p.tasks);

/** Pertanyaan IOC. `ok` membandingkan jawaban yang sudah dinormalisasi. */
const norm = s => String(s || "").trim().toLowerCase().replace(/\[\.\]/g, ".").replace(/^hxxps?:\/\//, "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\s+/g, "");
export const IOCS = [
  { id: "dom", label: "Domain phishing", ph: "contoh: nama-domain.example", hint: "Ada di tautan email dan header From.", ok: v => norm(v) === DOM },
  { id: "ip", label: "IP server penyerang (C2)", ph: "contoh: 203.0.113.x", hint: "Lihat header Received, netstat di laptop korban, atau Wazuh.", ok: v => norm(v) === IP },
  { id: "hash", label: "SHA256 lampiran .docm", ph: "64 karakter heksadesimal", hint: "Hasil Get-FileHash.", ok: v => norm(v) === HASH },
  { id: "vid", label: "VID/PID flashdisk palsu", ph: "contoh: VID_xxxx&PID_xxxx", hint: "Muncul saat flashdisk dicolok (Timeline USB / Event 6416).", ok: v => norm(v).toUpperCase() === VID.toUpperCase() },
  { id: "verdict", label: "Kesimpulan insiden", choices: ["Aman (false positive)", "Mencurigakan", "Berbahaya"], ok: v => v === "Berbahaya" }
];

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
const saved = load();

export const tasks = reactive({
  done: saved.done || {},           // id -> jam selesai
  answers: saved.answers || {},     // id -> jawaban
  checked: saved.checked || {},     // id -> true/false (hasil periksa terakhir)
  open: false,                      // panel Tugas terbuka
  justDone: null,                   // id tugas yang baru selesai (untuk animasi & toast)
  seq: 0
});

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify({ done: tasks.done, answers: tasks.answers, checked: tasks.checked })); } catch { /* abaikan */ }
}

let clearT;
/** Tandai tugas selesai (sekali saja). */
export function markTask(id) {
  if (tasks.done[id] || !TASKS.some(t => t.id === id)) return;
  const d = new Date(), p = n => String(n).padStart(2, "0");
  tasks.done[id] = p(d.getHours()) + ":" + p(d.getMinutes());
  tasks.justDone = id; tasks.seq++;
  clearTimeout(clearT); clearT = setTimeout(() => { tasks.justDone = null; }, 3200);
  persist();
}

/** Tandai tugas dari perintah PowerShell yang dijalankan. */
export function markPs(line) {
  const c = line.toLowerCase();
  if (/get-filehash\b.*\.docm|get-filehash\b/.test(c)) markTask("hash");
  if (/\bolevba\b/.test(c)) markTask("macro");
  if (/enter-pssession\b.*sln-lt-0231|invoke-command\b.*sln-lt-0231/.test(c)) markTask("remote");
  if ((/\bnetstat\b|get-nettcpconnection/.test(c)) && tasks.done.remote) markTask("net");
}

export function checkIocs() {
  IOCS.forEach(q => { tasks.checked[q.id] = !!q.ok(tasks.answers[q.id]); });
  persist();
  return IOCS.every(q => tasks.checked[q.id]);
}
export const saveAnswers = persist;

export function resetTasks() {
  tasks.done = {}; tasks.answers = {}; tasks.checked = {}; tasks.justDone = null;
  persist();
}

export const doneCount = computed(() => TASKS.filter(t => tasks.done[t.id]).length);
export const nextTask = computed(() => TASKS.find(t => !tasks.done[t.id]) || null);
export const iocScore = computed(() => IOCS.filter(q => tasks.checked[q.id]).length);
