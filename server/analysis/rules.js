// Aturan deteksi statis ThreatLens (TL-*). Mudah ditambah: cukup tambahkan entri baru.

/** Aturan phishing untuk teks pesan / isi email. Semua pola dalam `all` harus cocok. */
export const TEXT_RULES = [
  { id: "PH-001", name: "Urgensi + ancaman sanksi", result: "suspicious", severity: 60, confidence: 0.7,
    all: [/(\d+\s*(jam|menit)\b|segera|hari ini|batas waktu|urgent|mendesak|terakhir)/i, /(sanksi|denda|diblokir|dipidana|ditangkap|dinonaktifkan|dibekukan|panggilan paksa|dijemput)/i] },
  { id: "PH-004", name: "Mengaku instansi penegak hukum / pemerintah", result: "suspicious", severity: 65, confidence: 0.75,
    all: [/(kejaksaan|kejari|kejati|kepolisian|polri|pengadilan|\bkpk\b|surat panggilan|dipanggil sebagai saksi)/i] },
  { id: "PH-007", name: "Permintaan OTP / kredensial", result: "malicious", severity: 88, confidence: 0.9,
    all: [/(\botp\b|kode verifikasi|password|kata sandi|\bpin\b|kode akses)/i, /(masukkan|kirim|berikan|isi|verifikasi|login|ketik)/i] },
  { id: "PH-009", name: "Permintaan transfer dana", result: "suspicious", severity: 70, confidence: 0.7,
    all: [/(transfer|rekening|biaya administrasi|uang jaminan|uang titipan)/i] },
  { id: "PH-012", name: "Tautan pemendek URL", result: "suspicious", severity: 55, confidence: 0.6,
    all: [/\b(bit\.ly|s\.id|tinyurl\.com|cutt\.ly|shorturl\.at|rebrand\.ly|is\.gd)\//i] },
  { id: "PH-015", name: "Ajakan membuka lampiran / mengaktifkan makro", result: "suspicious", severity: 62, confidence: 0.7,
    all: [/(buka|unduh|download|install|aktifkan|enable)/i, /(lampiran|\.docm\b|\.xlsm\b|\.apk\b|\.exe\b|\.scr\b|enable content|aktifkan konten|makro|macro)/i] }
];

/** Pemicu eksekusi otomatis makro. */
export const MACRO_AUTOEXEC = /\b(AutoOpen|Auto_Open|Document_Open|DocumentOpen|AutoExec|AutoClose|Auto_Close|Workbook_Open|Document_Close|Document_New)\b/g;

/** Perilaku mencurigakan di kode makro / skrip. [nama, pola] */
export const CODE_SUSPICIOUS = [
  ["Menjalankan perintah sistem (Shell / WScript.Shell)", /\bShell\s*\(|WScript\.Shell|\.Run\s|\.Exec\s*\(|ShellExecute/i],
  ["Memanggil PowerShell", /powershell/i],
  ["PowerShell -EncodedCommand", /-e(nc(odedcommand)?)?\s+[A-Za-z0-9+/=]{16,}/i],
  ["Membuat objek COM (CreateObject)", /CreateObject\s*\(/i],
  ["Mengunduh file dari internet", /URLDownloadToFile|XMLHTTP|WinHttp|ADODB\.Stream|Net\.WebClient|DownloadString|DownloadFile|Invoke-WebRequest|\biwr\b|Start-BitsTransfer/i],
  ["Obfuskasi string (Chr/StrReverse/Base64)", /(Chr[BW]?\$?\s*\(\s*\d+\s*\)\s*[&+]){3,}|StrReverse|FromBase64String|Base64Decode/i],
  ["Menulis file ke disk", /\.SaveToFile|\.Write\s|Open\s+.+\s+For\s+(Output|Binary)|Out-File|Set-Content/i],
  ["Persistensi (Run key / scheduled task)", /CurrentVersion\\Run|schtasks|New-ScheduledTask|Startup\\/i]
];

/** Kata kunci PDF berisiko. [nama di PDF, deskripsi] */
export const PDF_KEYS = [
  ["/JavaScript", "JavaScript tertanam"], ["/JS", "kode JavaScript"], ["/OpenAction", "aksi otomatis saat dibuka"],
  ["/AA", "additional actions"], ["/Launch", "menjalankan program eksternal"], ["/EmbeddedFile", "file tertanam"],
  ["/URI", "tautan URI"], ["/SubmitForm", "mengirim data formulir"], ["/XFA", "formulir XFA"], ["/RichMedia", "konten Flash/RichMedia"],
  ["/AcroForm", "formulir interaktif"], ["/Encrypt", "dokumen terenkripsi"], ["/ObjStm", "object stream (bisa menyembunyikan objek)"]
];

/** API Windows yang sering dipakai malware (dicari sebagai string di file PE). */
export const PE_SUSPICIOUS_API = /VirtualAlloc(Ex)?|WriteProcessMemory|CreateRemoteThread|NtUnmapViewOfSection|SetWindowsHookEx|GetAsyncKeyState|URLDownloadToFile|InternetOpen(Url)?|WinExec|IsDebuggerPresent/g;

/** Ekstensi skrip yang langsung dieksekusi Windows. */
export const SCRIPT_EXT = /\.(ps1|psm1|vbs|vbe|js|jse|wsf|hta|bat|cmd|lnk|scr|reg)$/i;
