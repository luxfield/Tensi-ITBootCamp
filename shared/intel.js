// Isi awal basis threat intel lokal (tabel threat_intel). Dimuat saat database dibuat / npm run db:reset.
// Dalam operasi nyata tabel ini diisi dari feed (MISP, CERT, AbuseIPDB) dan dari keputusan Active Response
// yang disetujui petugas. IP memakai rentang dokumentasi (RFC 5737), domain memakai TLD .example.
export default [
  { type: "domain", value: "kejaksaan-sipp-verifikasi.example", verdict: "malicious", severity: 85, confidence: 0.85,
    source: "MISP komunitas (CERT internal)", detail: "12 laporan phishing kredensial pegawai; domain didaftarkan 2 hari sebelum kampanye." },
  { type: "ip", value: "203.0.113.47", verdict: "malicious", severity: 88, confidence: 0.85,
    source: "Feed AbuseIPDB (impor harian)", detail: "Confidence 91%, 212 laporan C2/phishing hosting." },
  { type: "phone", value: "+6281255500142", verdict: "malicious", severity: 75, confidence: 0.8,
    source: "Watchlist internal nomor penipuan", detail: "14 laporan penipuan mengatasnamakan kejaksaan." },
  { type: "domain", value: "kejaksaan.go.id", verdict: "benign", severity: 0, confidence: 0.95,
    source: "Allowlist instansi", detail: "Domain resmi." },
  { type: "usb-hid", value: "VID_046D&PID_C52B", verdict: "benign", severity: 5, confidence: 0.95,
    source: "Whitelist USB Hardware-Guard", detail: "Logitech Unifying Receiver (perangkat standar kantor)." }
];
