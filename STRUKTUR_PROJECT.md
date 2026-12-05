# Struktur Project — Adhyaksa ThreatLens

Platform Blue Team berbasis AI Agent (Hermes & MCP) untuk deteksi phishing & malware, Content Disarm & Reconstruction (CDR),
dan pertahanan aktif endpoint (Hardware-Guard & Wazuh SIEM), dilengkapi Workstation SOC berbentuk sandbox interaktif.

**Teknologi:** Node.js ≥ 22.13 · Express 5 · SQLite bawaan Node (`node:sqlite`) · Vue 3 + Vite 7 + Pinia + Vue Router.
Satu-satunya dependensi runtime adalah `express`; semua analyzer file ditulis sendiri tanpa library luar.

---

## Gambaran umum

```
┌──────────────────────────── Browser (client/, Vue 3) ────────────────────────────┐
│  /               Halaman pembuka: logo, definisi singkat, tombol Mulai            │
│  /threatlens     Langkah 1 — kumpulkan bukti: unggah file / IOC, riwayat analisis │
│  /analisis/:id   Laporan per artefak (deteksi, detail, relasi, CDR)               │
│  /threatlens/kasus  Langkah 2 — stepper: bukti, Hermes, CDR, keputusan, laporan  │
│  /lab            Workstation SOC-WS01 sebagai sandbox interaktif + uji BadUSB     │
└───────────────────────────────┬──────────────────────────────────────────────────┘
                                │ REST /api/...
┌───────────────────────────────▼──────────── Server (server/, Express) ───────────┐
│  routes/api.js → services/cases.js → analysis/* (analyzer statis)                │
│                                  → services/hermes.js, playbook.js, report.js    │
│                                  → services/wazuhApi.js (opsional), ai.js (LLM)  │
│  db/ (SQLite: data/threatlens.db)                                                │
└──────────────────────────────────────────────────────────────────────────────────┘
          shared/ dipakai bersama oleh server & client (sumber bukti, skor, PDF, IOC)
```

---

## Pohon direktori

```
Tim3-OtwKejagung/
├── package.json              skrip npm & dependensi
├── vite.config.js            root Vite = client/, alias @ → client/src, @shared → shared/, output → dist/
├── .env.example              contoh konfigurasi (PORT, DB_PATH, AI_*, ORG_NAME, WAZUH_API_*)
├── .gitignore                node_modules/, dist/, data/, .env
├── README.md                 cara menjalankan & alur kerja
├── STRUKTUR_PROJECT.md       dokumen ini
├── Penjelasan_Alur_ThreatLens_IRLab.docx   dokumen penjelasan alur (non-kode)
│
├── server/                   backend Express
│   ├── index.js              entry; mode --dev memakai Vite middleware (satu port), produksi menyajikan dist/
│   ├── routes/
│   │   └── api.js            semua endpoint REST /api/... (lihat tabel API di bawah)
│   ├── db/
│   │   ├── schema.sql        skema tabel (versi via PRAGMA user_version)
│   │   └── index.js          koneksi SQLite, migrasi versi, seed threat intel, helper tx/all/get/run
│   ├── analysis/             analyzer statis — mengubah file/teks menjadi temuan (evidence)
│   │   ├── index.js          deteksi jenis file dari magic bytes (pick), analyze(), analyzePasted(), konversi ke bukti
│   │   ├── zip.js            pembaca/penulis ZIP (untuk OOXML & arsip)
│   │   ├── ovba.js           dekompresi makro VBA (MS-OVBA)
│   │   ├── office.js         OOXML (.docx/.docm/...): makro, AutoOpen, relasi eksternal, OLE, DDE; OLE lama
│   │   ├── pdf.js            /JS, /OpenAction, /Launch, /URI, ekstraksi teks (Flate)
│   │   ├── email.js          parser .eml (MIME), SPF/DKIM/DMARC, From vs Return-Path; lampiran → artefak turunan
│   │   ├── text.js           aturan phishing PH-xxx untuk pesan WhatsApp/SMS/email
│   │   ├── binary.js         EICAR, PE (API berisiko), skrip, arsip, gambar, file tak dikenal
│   │   ├── wazuh.js          alert Wazuh (Hardware-Guard USB HID, Sysmon EID 1/3/22)
│   │   ├── ioc.js            ekstraksi URL/domain/IP/nomor HP, defang, deteksi domain tiruan
│   │   ├── intel.js          threat intel lokal & pemeriksaan nomor HP
│   │   └── rules.js          kumpulan aturan deteksi (phishing, makro, PDF, PE) — tambah aturan di sini
│   └── services/
│       ├── cases.js          logika kasus: kirim bukti, enrichment, investigasi, CDR, keputusan, ekspor, audit
│       ├── hermes.js         orkestrasi "MCP tools" Hermes + jawaban chat (LLM atau mesin aturan lokal)
│       ├── playbook.js       usulan Active Response dari bukti (blokir IP/domain/USB, karantina hash, isolasi host)
│       ├── report.js         laporan investigasi PDF/JSON + dokumen bersih CDR ber-watermark
│       ├── wazuhApi.js       kirim Active Response yang diotorisasi ke Wazuh manager (opsional)
│       └── ai.js             proxy LLM (OpenAI-compatible, Anthropic, Gemini); API key tetap di server
│
├── shared/                   modul yang dipakai server & client
│   ├── sources.js            5 sumber bukti (endpoint, file, content, phone, osint) & MCP tool-nya
│   ├── scoring.js            normalisasi indikator, korelasi IOC (≥2 sumber), skor risiko
│   ├── intel.js              isi awal tabel threat_intel
│   ├── iocs.js               IOC skenario workstation (hash, domain, IP, VID USB)
│   └── pdf.js                penulis PDF minimal + watermark
│
├── client/                   frontend Vue 3
│   ├── index.html
│   └── src/
│       ├── main.js           router: / (LandingView), /threatlens (ThreatLensView: Home, analisis/:id, kasus), /lab (LabView)
│       ├── App.vue           <RouterView />
│       ├── stores/
│       │   └── caseStore.js  Pinia store: kasus aktif, unggah, investigasi, CDR, keputusan, unduh laporan
│       ├── lib/
│       │   ├── notify.js     modal notifikasi (ok/warn/fail) + progres pemeriksaan bertahap
│       │   ├── api.js        wrapper fetch (get/post/patch/del/upload)
│       │   └── verdict.js    label verdict, rasio deteksi, tag artefak, format ukuran
│       ├── views/
│       │   ├── ThreatLensView.vue  kerangka aplikasi ThreatLens (TopBar + halaman anak)
│       │   ├── HomeView.vue        beranda: tab FILE / URL·IP·DOMAIN·HASH / PESAN / ENDPOINT / NOMOR HP
│       │   ├── ArtifactView.vue    laporan artefak: cincin deteksi, tab DETEKSI/DETAIL/RELASI/CDR
│       │   ├── CaseView.vue        investigasi kasus: Hermes & risiko, bukti, CDR, Active Response, laporan & audit
│       │   ├── LabView.vue         IR Lab: navbar atas, VM (mode laptop saat layar penuh), rak USB 3D
│       │   └── LandingView.vue     halaman pembuka
│       ├── components/
│       │   ├── threatlens/   komponen portal analisis
│       │   │   ├── TopBar.vue            logo, pencarian hash/IOC, pemilih kasus, koneksi AI
│       │   │   ├── BrandMark.vue         logo Adhyaksa ThreatLens (SVG)
│       │   │   ├── Gauge.vue             cincin rasio deteksi / skor
│       │   │   ├── KvTable.vue           tabel properti rekursif untuk hasil analisis
│       │   │   ├── CdrBox.vue, CdrPanel.vue   CDR per artefak / per kasus
│       │   │   ├── HermesPanel.vue       log agen Hermes + chat
│       │   │   ├── RiskPanel.vue         skor risiko & korelasi
│       │   │   ├── ResponsePanel.vue     usulan & otorisasi Active Response
│       │   │   ├── ReviewPanel.vue       koreksi verdict, laporan PDF/JSON, audit trail
│       │   │   ├── AiSettingsDialog.vue, aiState.js   pengaturan koneksi LLM
│       │   └── lab/          komponen Workstation SOC (sandbox)
│       │       ├── VmScreen.vue          isi layar VM: login / desktop / power + popup Keamanan Windows
│       │       ├── LoginScreen.vue, DesktopShell.vue, StartMenu.vue, WindowFrame.vue, ZIcon.vue
│       │       ├── apps/                 aplikasi di desktop VM
│       │       │   ├── MailApp.vue       Zimbra webmail (email phishing)
│       │       │   ├── WazuhApp.vue      dashboard Wazuh (alert)
│       │       │   ├── ThreatLensApp.vue ThreatLens dalam iframe (/threatlens?embed=1)
│       │       │   ├── PowerShellApp.vue terminal PowerShell (psEngine)
│       │       │   ├── UsbGuardApp.vue   kebijakan USB: whitelist, deteksi keystroke, ASR
│       │       │   └── NotepadApp.vue
│       │       ├── ProcTree.vue          panel Processes (kartu bertingkat + penghitung file/registry/jaringan)
│       │       ├── ActivityPanel.vue     panel bawah: JARINGAN (HTTP/Connections/DNS/Threats),
│       │       │                         PERANGKAT (USB, Timeline, Event), EDUKASI (Alur Ducky)
│       │       ├── DuckFlow.vue          penjelasan visual 5 langkah serangan USB Rubber Ducky untuk pemula
│       │       ├── UsbDesk.vue           daftar flashdisk uji (colok/cabut) + hasil uji
│       │       └── FdStick.vue           gambar flashdisk (bisa diseret ke port USB)
│       ├── lab/              state & simulasi Workstation SOC (JS murni, reaktif)
│       │   ├── tasks.js      tugas IR Lab (7 fase) + jawaban IOC (tercentang otomatis dari aksi di desktop)
│       │   ├── labStore.js   layar, jendela aplikasi, toast, login/kunci/restart
│       │   ├── sandbox.js    pemantau sandbox: proses, HTTP, koneksi, DNS, ancaman, event, progres serangan Ducky
│       │   ├── usbSim.js     simulasi BadUSB: colok/cabut, enumerasi, injeksi ketikan, lapis pertahanan
│       │   ├── psEngine.js   mesin perintah PowerShell simulasi
│       │   ├── wazuhData.js  data alert & agen Wazuh, filter query
│       │   ├── labData.js    email, event Windows, string dokumen, jam lab
│       │   ├── apps.js       daftar aplikasi desktop (tambah aplikasi baru di sini)
│       │   └── uiConst.js    ikon & konstanta UI
│       ├── components/ui/    SpaceBg.vue (latar luar angkasa), NotifyLayer.vue (modal & progres)
│       └── styles/
│           ├── theme.css       tema bersama: warna, tombol neon, modal, progres
│           ├── lab.css         navbar IR Lab, laptop, USB 3D, panel Tugas, alert virus, login
│           ├── threatlens.css  tema portal analisis (terang)
│           ├── sandbox.css     tata letak sandbox interaktif (sidebar, VM, proses, panel aktivitas, status bar, Alur Ducky)
│           ├── vm.css          isi layar VM (login, desktop, jendela, taskbar)
│           ├── usb.css         flashdisk, popup di dalam VM, aplikasi Tensi (tab Kontrol USB)
│           └── wazuh.css       tampilan aplikasi Wazuh
│
├── scripts/
│   ├── make-bahan-uji.js     membuat file uji di bahan-uji/ (npm run bahan-uji)
│   └── db-reset.js           menghapus database & mengisi ulang threat intel (npm run db:reset)
│
├── bahan-uji/                file uji (hasil npm run bahan-uji)
│   ├── surat_panggilan_kejari.docm      Word ber-makro AutoOpen + PowerShell
│   ├── undangan_rapat_kejari.pdf        PDF ber-JavaScript
│   ├── laporan_q3.pdf                   PDF bersih (hasil "tidak terdeteksi")
│   ├── phishing_surat_panggilan.eml     email phishing + lampiran .docm
│   ├── pesan_whatsapp.txt               pesan phishing
│   ├── wazuh_alerts_WKS-ARS-07.json     alert BadUSB & Sysmon
│   ├── ioc_tambahan.txt                 daftar IOC
│   └── eicar_dummy.com                  file uji antivirus EICAR (bisa dikarantina Defender — normal)
│
├── sample/                   (tidak di-commit) referensi visual desain
├── assets_identity/          (tidak di-commit) aset sumber logo & catatan desain
├── data/                     (tidak di-commit) database SQLite threatlens.db
├── dist/                     (tidak di-commit) hasil npm run build
└── node_modules/             (tidak di-commit)
```

---

## Skrip npm

| Perintah | Fungsi |
|---|---|
| `npm run dev` | server + Vite middleware (hot reload) di satu port (default 5173) |
| `npm run build` | build frontend ke `dist/` |
| `npm start` | server produksi, menyajikan `dist/` |
| `npm run bahan-uji` | membuat ulang file di `bahan-uji/` |
| `npm run db:reset` | menghapus semua kasus; threat intel kembali ke isi awal |

## Endpoint API (`server/routes/api.js`)

| Metode & path | Fungsi |
|---|---|
| `GET /api/meta` | sumber bukti, nama organisasi, status Wazuh API, batas unggah |
| `GET/POST /api/cases` | daftar kasus / buat kasus baru |
| `GET/PATCH /api/cases/:id` | state lengkap kasus / ubah judul, ringkasan, verdict, catatan, petugas |
| `POST /api/cases/:id/artifacts/upload?source=` | unggah file (body mentah, nama di header `X-Filename`) |
| `POST /api/cases/:id/artifacts` | kirim teks (pesan, daftar IOC, nomor HP) |
| `DELETE /api/cases/:id/artifacts/:aid` | hapus artefak beserta temuannya |
| `POST /api/cases/:id/investigate` | jalankan Hermes (enrichment, skor, korelasi, usulan respons) |
| `POST /api/cases/:id/hermes/chat` | tanya Hermes |
| `POST /api/cases/:id/cdr/:aid` · `GET …/cdr/:aid/document.pdf` | jalankan CDR / unduh dokumen bersih |
| `POST /api/cases/:id/responses/:rid` | otorisasi / tolak Active Response |
| `GET /api/cases/:id/report.pdf` · `report.json` | unduh laporan investigasi |
| `POST /api/cases/:id/audit` | catat tindakan dari Workstation SOC |
| `GET/PUT /api/ai/config` · `POST /api/ai/test` | konfigurasi & uji koneksi LLM |

## Tabel database (`server/db/schema.sql`)

| Tabel | Isi |
|---|---|
| `cases` | kode INC-YYYYMMDD-NNN, judul, ringkasan, verdict, catatan, petugas, skor, log Hermes |
| `artifacts` | file/teks yang dianalisis (hash, jenis, verdict, detail, rencana & status CDR); lampiran = turunan (`parent_id`) |
| `evidence` | temuan per artefak (indikator, hasil, severity, keyakinan, referensi) |
| `decisions` | keputusan Active Response, petugas, hasil pengiriman ke Wazuh |
| `threat_intel` | domain/IP/hash/nomor/USB beserta verdict & sumber |
| `audit_log`, `exports` | audit trail & riwayat ekspor laporan |
| `settings` | konfigurasi AI (API key tidak dikirim ke browser) |

File asli **tidak disimpan** — hanya hash, hasil analisis, dan rencana CDR.

---

## Alur data

1. **Kirim bukti** (beranda `/` atau pencarian di TopBar) → `caseStore.uploadFile/submitText`
   → `POST /api/cases/:id/artifacts…` → `cases.submitFile` → `analysis/index.js` memilih analyzer → hasil disimpan
   ke `artifacts` + `evidence` → browser diarahkan ke `/analisis/:id`.
2. **Investigasi** (`/threatlens/kasus`) → `hermes.orchestrate`: cek IOC ke threat intel, `shared/scoring.js` menghitung skor &
   korelasi, `playbook.js` mengusulkan Active Response.
3. **CDR** → `report.cleanDocPdf` membangun ulang teks menjadi PDF datar ber-watermark.
4. **Active Response** → petugas mengotorisasi → `wazuhApi.sendActiveResponse` (jika dikonfigurasi) + indikator
   dicatat malicious di `threat_intel`.
5. **Laporan** → `report.reportPdf / reportJSON`.

## Workstation SOC / sandbox (`/lab`)

```
┌──────┬───────────────────────────────────┬──┬──────────────────────────┐
│ side │  layar VM (VmScreen, 1280px       │t │ Win11 · host · tag       │
│ bar  │  virtual, diskalakan)             │o │ timer · verdict · tracker│
│      │                                   │o │ CPU / RAM                │
│      ├───────────────────────────────────┤l │ Processes (ProcTree)     │
│      │ ActivityPanel: JARINGAN/PERANGKAT/│s │                          │
│      │ EDUKASI (DuckFlow)                │+ │                          │
│      │                                   │USB                          │
├──────┴───────────────────────────────────┴──┴──────────────────────────┤
│ status bar: kejadian penting terakhir                                   │
└─────────────────────────────────────────────────────────────────────────┘
```

- Aplikasi di desktop VM membuka/menutup proses di `sandbox.js` (`sbAppOpen/sbAppClose`), lengkap dengan lalu lintas jaringannya.
- `usbSim.js` menjalankan uji BadUSB dan mengisi `sandbox.js` (proses PowerShell, DNS, koneksi C2, ancaman, MITRE)
  serta progres 5 langkah serangan (`sbDuck`) yang divisualkan `DuckFlow.vue`.
- Event keamanan juga dikirim ke data Wazuh (`wazuhPush`) sehingga muncul di aplikasi Wazuh di dalam VM.

## Menambah kemampuan

| Ingin menambah | Lokasi |
|---|---|
| Aturan deteksi | `server/analysis/rules.js` |
| Format file baru | analyzer baru di `server/analysis/`, daftarkan di `pick()` pada `server/analysis/index.js` |
| Isi awal threat intel | `shared/intel.js` |
| Sumber bukti baru | `shared/sources.js` |
| Aplikasi di desktop VM | komponen di `client/src/components/lab/apps/`, daftarkan di `client/src/lab/apps.js` (dan proses di `APP_PROC` pada `client/src/lab/sandbox.js`) |
| Langkah / penjelasan serangan USB | `STEPS` di `client/src/components/lab/DuckFlow.vue`, pemicu di `client/src/lab/usbSim.js` |
