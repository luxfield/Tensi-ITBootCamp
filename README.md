# Adhyaksa ThreatLens

Platform Blue Team berbasis AI Agent (Hermes & MCP) untuk deteksi phishing & malware, netralisasi file berbahaya (CDR),
serta pertahanan aktif endpoint (Hardware-Guard & Wazuh SIEM).

- **Bahan pengujian** (`bahan-uji/`, dibuat dengan `npm run bahan-uji`): dummy malware EICAR, dokumen bermuatan skrip
  (.docm ber-makro, PDF ber-JavaScript), email & pesan phishing, alert BadUSB/Sysmon dari Wazuh, nomor HP uji.
- **Output:** laporan investigasi (PDF/JSON), dokumen bersih ber-watermark, Active Response terotorisasi.

## Menjalankan

Butuh Node.js 22.13+ (memakai SQLite bawaan Node, `node:sqlite`, tanpa kompilasi native).

```bash
npm install
npm run dev          # pengembangan: http://localhost:5173 (hot reload)
# atau
npm run build && npm start   # produksi: menyajikan dist/
npm run bahan-uji    # buat ulang file bahan uji di bahan-uji/
npm run db:reset     # hapus semua kasus, threat intel kembali ke isi awal (shared/intel.js)
```

Halaman: `/` = halaman pembuka (tombol Mulai), `/lab` = IR Lab / Workstation SOC-WS01 (login `SLN\soc.analyst`, password `Soc@2026!`; daftar tugas bertahap di menu **Tugas**), `/threatlens` = ThreatLens (`/threatlens/kasus` untuk analisis & keputusan).
**Akses dari perangkat lain di WiFi yang sama:** server mendengarkan di semua jaringan (`HOST=0.0.0.0`). Saat dijalankan, terminal menampilkan alamat `Jaringan`, mis. `http://192.168.1.99:5173`; buka alamat itu dari HP/laptop lain. Jika tidak bisa dibuka: izinkan Node.js di Windows Firewall (muncul saat pertama kali dijalankan), dan pastikan WiFi tidak memakai *client isolation* (biasa pada WiFi tamu/publik). Untuk membatasi ke komputer ini saja, set `HOST=127.0.0.1` di `.env`.
Database: `data/threatlens.db`. Konfigurasi opsional lewat `.env` (lihat `.env.example`): nama organisasi, LLM, Wazuh API.

> Antivirus Windows bisa langsung mengarantina `bahan-uji/eicar_dummy.com` — itu perilaku normal file uji EICAR.

## Alur kerja

1. **Kirim bukti** ke salah satu dari 5 sumber. Server menganalisis isinya (jenis file dikenali dari isi, bukan ekstensi):

   | Sumber | Input | Analisis |
   |---|---|---|
   | Endpoint | ekspor alert Wazuh (`alerts.json` / NDJSON) | event Hardware-Guard (USB HID, kecepatan ketik, whitelist), Sysmon EID 1/3/22 → indikator per host |
   | File | file apa pun (maks 25 MB) | SHA256/SHA1/MD5; OOXML: dekompresi makro VBA (MS-OVBA), AutoOpen, Shell/PowerShell, relasi eksternal, OLE, DDE; PDF: /JS, /OpenAction, /Launch, /URI; PE; skrip; arsip ZIP (isi dianalisis); signature EICAR |
   | Pesan / Email | teks tempel atau `.eml` | SPF/DKIM/DMARC, From ≠ Return-Path/Reply-To, domain tiruan, aturan phishing PH-xxx; lampiran dianalisis sebagai file |
   | Nomor HP | satu nomor per baris | normalisasi E.164, operator, watchlist |
   | Threat intel | URL/IP/domain/hash per baris | basis threat intel lokal (tabel `threat_intel`) |

2. **Hermes** memeriksa otomatis IOC yang belum dicek ke threat intel/watchlist, menghitung skor & korelasi
   (indikator yang dinilai malicious/suspicious oleh ≥2 sumber), lalu meringkas (LLM opsional).
3. **CDR**: teks asli diekstrak dan dibangun ulang menjadi PDF datar ber-watermark; makro/JS/OLE/lampiran dibuang,
   tautan di-defang. Executable, skrip, dan format tak dikenal dikarantina.
4. **Active Response** diusulkan dari bukti (blokir IP/domain/USB, karantina hash, isolasi host, watchlist nomor).
   Bukti "unknown" tidak pernah diusulkan untuk diblokir. Setelah petugas mengotorisasi, perintah dikirim ke Wazuh API
   (bila dikonfigurasi) dan indikatornya dicatat sebagai malicious di threat intel lokal.

File asli **tidak disimpan** di server — hanya hash, hasil analisis, dan rencana CDR — supaya malware tidak tersimpan di disk.

## Struktur

Penjelasan lengkap per folder, endpoint API, alur data, dan tata letak sandbox ada di [STRUKTUR_PROJECT.md](STRUKTUR_PROJECT.md).

```
server/
  index.js              entry; mode dev memakai Vite middleware (satu port)
  routes/api.js         REST API (/api/...); unggah file = body mentah + header X-Filename
  db/schema.sql         skema tabel; db/index.js membuat ulang DB versi lama otomatis
  analysis/             analyzer statis (tanpa dependensi luar)
    index.js            deteksi jenis file + konversi hasil ke bukti
    office.js ovba.js zip.js   dokumen Office & makro VBA
    pdf.js email.js text.js binary.js wazuh.js
    ioc.js              ekstraksi URL/domain/IP/nomor HP + defang
    rules.js            aturan deteksi (phishing, makro, PDF, PE) — tambah aturan di sini
    intel.js            threat intel lokal & pemeriksaan nomor HP
  services/
    cases.js            semua baca/tulis kasus: bukti, Hermes, CDR, otorisasi, ekspor, audit
    playbook.js         usulan Active Response dari bukti
    wazuhApi.js         kirim Active Response ke Wazuh manager (opsional)
    hermes.js           orkestrasi MCP tools + jawaban chat (LLM / mesin aturan lokal)
    ai.js               proxy LLM (OpenAI-compatible, Anthropic, Gemini); API key tetap di server
    report.js           laporan JSON/PDF + dokumen bersih CDR
shared/
  sources.js            5 sumber bukti & MCP tool-nya
  intel.js              isi awal threat intel
  scoring.js            korelasi IOC & skor risiko
  pdf.js                penulis PDF minimal + watermark
  iocs.js               IOC data Workstation SOC
scripts/                db-reset.js, make-bahan-uji.js
client/                 Vue 3 + Vite + Pinia + Vue Router
  src/views/            HomeView (unggah & cari), ArtifactView (laporan per artefak: deteksi/detail/relasi/CDR),
                        CaseView (Hermes, risiko, bukti, CDR, Active Response, laporan), LabView
  src/components/threatlens/      TopBar, Gauge (cincin deteksi), KvTable, CdrBox, panel Hermes/risiko/respons/laporan
  src/components/lab/, src/lab/   Workstation SOC sebagai sandbox interaktif (proses, jaringan, uji BadUSB, Alur Ducky)
```

## Tabel SQLite

| Tabel | Isi |
|---|---|
| `cases` | kasus: kode INC-YYYYMMDD-NNN, judul, ringkasan, verdict, catatan, petugas otorisasi, skor, log Hermes |
| `artifacts` | file/teks yang dianalisis (hash, jenis, verdict, detail analisis, rencana & status CDR); lampiran sebagai turunan |
| `evidence` | temuan per artefak (indikator, hasil, severity, keyakinan, referensi) |
| `decisions` | keputusan Active Response, petugas, hasil pengiriman ke Wazuh |
| `threat_intel` | domain/IP/hash/nomor/USB beserta verdict & sumbernya |
| `audit_log`, `exports` | audit trail & riwayat ekspor |
| `settings` | koneksi AI (API key tidak pernah dikirim ke browser) |

## Menambah kemampuan

- **Aturan deteksi baru:** tambah entri di `server/analysis/rules.js`.
- **Format file baru:** buat analyzer di `server/analysis/` lalu daftarkan di `pick()` pada `server/analysis/index.js`.
- **Threat intel:** isi awal di `shared/intel.js`; selama dipakai tabel `threat_intel` bertambah dari keputusan Active Response.
- **Aplikasi baru di workstation:** komponen di `client/src/components/lab/apps/` lalu daftarkan di `client/src/lab/apps.js`.
