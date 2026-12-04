// Sumber bukti dan MCP tool yang dipakai Hermes untuk masing-masing. Dipakai server & klien.
//   input: file  = unggah file
//          text  = tempel teks (boleh juga unggah file .eml/.txt)
//          lines = satu nilai per baris
export const SOURCES = [
  { key: "endpoint", title: "Endpoint Windows", icon: "🖥️", tool: "wazuh_get_alerts", input: "file", accept: ".json,.ndjson,.log,.txt",
    stage: "Hardware-Guard + Sysmon → Wazuh", hint: "Unggah ekspor alert Wazuh (alerts.json / NDJSON)." },
  { key: "file", title: "File / Lampiran", icon: "📄", tool: "malware_scan", input: "file", accept: "",
    stage: "Hash + analisis statis (makro VBA, PDF-JS, PE, EICAR) → CDR", hint: "Unggah dokumen, PDF, executable, arsip, atau dummy malware." },
  { key: "content", title: "Pesan / Email", icon: "💬", tool: "content_scan", input: "text", accept: ".eml,.txt",
    stage: "Parser .eml (SPF/DKIM/DMARC) + aturan phishing", hint: "Tempel pesan WhatsApp/SMS, atau unggah email .eml." },
  { key: "phone", title: "Nomor HP", icon: "📱", tool: "phone_check", input: "lines", accept: "",
    stage: "Normalisasi E.164 + operator + watchlist", hint: "Satu nomor per baris, mis. 0812-5550-0142." },
  { key: "osint", title: "Threat intel (URL / IP / Domain / Hash)", icon: "🌐", tool: "osint_lookup", input: "lines", accept: "",
    stage: "Basis threat intel lokal (feed MISP / CERT / AbuseIPDB)", hint: "Satu IOC per baris. IOC dari bukti lain diperiksa otomatis oleh Hermes." }
];

export const sourceByKey = Object.fromEntries(SOURCES.map(s => [s.key, s]));
