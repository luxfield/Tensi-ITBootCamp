// Daftar tugas IR Lab + jawaban IOC. Tugas tercentang otomatis saat peserta melakukan aksinya di desktop.
import { reactive, computed } from "vue";
import { HASH, DOM, IP, VID } from "@shared/iocs.js";

const KEY = "irlab_tasks_v4";

/** Fase -> tugas. `do` = langkah singkat, `cmd` = perintah yang bisa disalin. */
export const PHASES = [
  { title: "1 · Masuk ke komputer", tasks: [
    { id: "login", title: "Login ke komputer analis", do: "Ketik password di layar login, lalu tekan Enter.", cmd: "Soc@2026!" }
  ] },
  { title: "2 · Colokkan flashdisk gaji", tasks: [
    { id: "usb", title: "Colokkan flashdisk merah “DATA GAJI 2026”", do: "Buka menu Perangkat USB (atau Layar penuh). Seret flashdisk merah ke port USB, atau tekan Colokkan. Lihat apa yang terjadi." },
    { id: "tensi", title: "Buka Tensi", do: "Tensi menemukan ancaman. Klik ikon Tensi di desktop, atau tombol “Buka Tensi” di peringatan. Catat nama malware-nya." }
  ] },
  { title: "3 · Cek log perangkat", tasks: [
    { id: "guard", title: "Cek log perangkat di Tensi", do: "Di Tensi, buka tab Kontrol USB. Cari Event 6416: flashdisk merah tercatat sebagai Keyboard, bukan penyimpanan." }
  ] },
  { title: "4 · Cek Wazuh", tasks: [
    { id: "wazuh", title: "Buka dashboard Wazuh", do: "Klik ikon Wazuh di desktop. Halaman Overview menunjukkan jumlah alert dan tingkat bahayanya." },
    { id: "malmod", title: "Temukan alert malware", do: "Di Wazuh, klik menu Malware Detection. Di sana ada alert Tensi tentang NusaLoader dari komputer ini dan laptop korban." }
  ] },
  { title: "5 · Pindai dengan Tensi", tasks: [
    { id: "scan", title: "Jalankan pindai cepat", do: "Di Tensi, tab Perlindungan, tekan Pindai cepat. Tunggu sampai 100%." }
  ] },
  { title: "6 · Tanya Tensi AI", tasks: [
    { id: "ask", title: "Minta instruksi dari Tensi AI", do: "Di Tensi, tab Asisten AI. Pilih pertanyaan, misalnya “Bagaimana cara mendeteksi malware ini?”, atau ketik sendiri." }
  ] },
  { title: "7 · Pelajari solusinya", tasks: [
    { id: "learn", title: "Baca tab Belajar", do: "Di Tensi, tab Belajar: cara mendeteksi, solusi, serta jenis-jenis malware dan cirinya." }
  ] },
  { title: "8 · Cegah serangan berikutnya", tasks: [
    { id: "policy", title: "Terapkan pelindung USB", do: "Di Tensi, tab Kontrol USB. Centang “Hanya izinkan USB yang terdaftar” dan/atau “Matikan keyboard yang mengetik terlalu cepat”, lalu tekan Terapkan pelindung." }
  ] },
  { title: "9 · Uji lagi", tasks: [
    { id: "blocked", title: "Colokkan flashdisk merah lagi", do: "Cabut flashdisk merah, lalu colokkan lagi. Kalau pelindung bekerja, virusnya tidak bisa masuk." }
  ] },
  { title: "10 · Investigasi lanjutan", tasks: [
    { id: "mail", title: "Buka email phishing yang dilaporkan", do: "Di Zimbra Mail, klik email “[URGENT] Surat Panggilan Saksi”. Perhatikan nada mendesak dan tautannya." },
    { id: "header", title: "Periksa header email (Show Original)", do: "Saat email terbuka: Actions → Show Original. Cari spf=fail, Return-Path yang berbeda, dan IP pengirim." },
    { id: "hash", title: "Hitung hash SHA256 lampiran", do: "Buka PowerShell dari desktop, lalu jalankan:", cmd: "Get-FileHash C:\\IR\\evidence\\surat_panggilan_kejari.docm" },
    { id: "macro", title: "Bongkar makro di dokumen Word", do: "Masih di PowerShell, lihat isi makro tanpa membuka Word:", cmd: "olevba C:\\IR\\evidence\\surat_panggilan_kejari.docm" },
    { id: "remote", title: "Masuk ke laptop korban dari jarak jauh", do: "Hubungkan PowerShell ke laptop Bayu:", cmd: "Enter-PSSession SLN-LT-0231" },
    { id: "net", title: "Cari koneksi ke server penyerang", do: "Di sesi remote, lihat koneksi jaringan aktif dan catat IP asing yang dihubungi:", cmd: "netstat -ano" },
    { id: "tl", title: "Kirim hasil ke ThreatLens", do: "Buka Adhyaksa ThreatLens di desktop, lalu tekan “Kirim & buka Analisis”. Bukti dari lab ini (alert Wazuh, alamat penyerang, email phishing) masuk ke kasus dan Anda langsung dibawa ke halaman Analisis & keputusan." }
  ] }
];
export const TASKS = PHASES.flatMap(p => p.tasks);

/** Pertanyaan IOC. `ok` membandingkan jawaban yang sudah dinormalisasi. */
const norm = s => String(s || "").trim().toLowerCase().replace(/\[\.\]/g, ".").replace(/^hxxps?:\/\//, "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\s+/g, "");
export const IOCS = [
  { id: "dom", label: "Domain phishing", ph: "contoh: nama-domain.example", hint: "Ada di tautan email dan header From.", ok: v => norm(v) === DOM },
  { id: "ip", label: "IP server penyerang", ph: "contoh: 203.0.113.x", hint: "Lihat header Received, netstat di laptop korban, atau Wazuh.", ok: v => norm(v) === IP },
  { id: "hash", label: "SHA256 lampiran .docm", ph: "64 karakter heksadesimal", hint: "Hasil Get-FileHash.", ok: v => norm(v) === HASH },
  { id: "vid", label: "VID/PID flashdisk palsu", ph: "contoh: VID_xxxx&PID_xxxx", hint: "Muncul saat flashdisk dicolok. Lihat tab Kontrol USB di Tensi (Event 6416).", ok: v => norm(v).toUpperCase() === VID.toUpperCase() },
  { id: "mal", label: "Nama keluarga malware", ph: "lihat peringatan Tensi", hint: "Muncul di peringatan Tensi dan menu Malware Detection di Wazuh.", ok: v => /nusa\s*loader/i.test(String(v || "")) },
  { id: "verdict", label: "Kesimpulan insiden", choices: ["Aman (salah deteksi)", "Mencurigakan", "Berbahaya"], ok: v => v === "Berbahaya" }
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
