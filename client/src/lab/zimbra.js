// State Zimbra Mail di SOC-WS01 (bertahan selama sesi): folder, pesan terkirim/draf, kontak, kalender, tugas, briefcase, preferensi.
import { reactive } from "vue";
import { MAILS, DOM } from "./labData.js";

export const zm = reactive({
  mails: MAILS.map(m => ({ ...m, folder: "inbox" })),
  unread: { 1: 1, 3: 1 },
  seq: 100,
  contacts: [
    { n: "Bayu Firmansyah", e: "bayu.firmansyah@samudra-logistik.example", t: "Staf Logistik · pelapor insiden", p: "0812-0000-0231" },
    { n: "Dewi Lestari", e: "dewi@samudra-logistik.example", t: "Finance", p: "0812-0000-0145" },
    { n: "HR Samudra", e: "hr@samudra-logistik.example", t: "Human Resources", p: "ext. 210" },
    { n: "Tim SOC", e: "soc@samudra-logistik.example", t: "Security Operations Center", p: "ext. 911" },
    { n: "Rudi Hartono", e: "rudi.hartono@samudra-logistik.example", t: "Admin TI · pengelola Tensi", p: "0812-0000-0077" },
    { n: "Layanan Saksi (PALSU)", e: "layanan-saksi@" + DOM, t: "⚠ Pengirim phishing — jangan dibalas", p: "-", bad: true }
  ],
  appts: [
    { d: 23, t: "11:00", s: "Respons insiden INC-2026-1201-003", c: "#d13438" },
    { d: 23, t: "15:00", s: "Laporan awal ke CISO", c: "#0f5aa8" },
    { d: 24, t: "09:00", s: "Rapat koordinasi (Dewi, Finance)", c: "#0e7a4f" },
    { d: 25, t: "13:30", s: "Sosialisasi bahaya flashdisk temuan", c: "#7a3fd1" },
    { d: 27, t: "10:00", s: "Review kebijakan USB di Tensi", c: "#0e7a4f" },
    { d: 18, t: "14:00", s: "Patch Tuesday — rollout", c: "#5b6b7f" }
  ],
  tasks: [
    { s: "Kumpulkan bukti email phishing (header + lampiran)", done: false, due: "23 Nov" },
    { s: "Isolasi laptop SLN-LT-0231 dari jaringan", done: false, due: "23 Nov" },
    { s: "Blokir domain " + DOM + " di DNS", done: false, due: "23 Nov" },
    { s: "Terapkan whitelist USB di semua endpoint", done: false, due: "25 Nov" }
  ],
  files: [
    { n: "surat_panggilan_kejari.docm", s: "48 KB", d: "23 Nov 2026", k: "W", c: "#2b579a", note: "Barang bukti. Jangan dibuka di Word — analisis lewat PowerShell (olevba).", bad: true },
    { n: "SOP_Respons_Insiden_v3.pdf", s: "212 KB", d: "02 Okt 2026", k: "PDF", c: "#d13438", note: "Prosedur: identifikasi → penahanan → pemberantasan → pemulihan → pelajaran." },
    { n: "Daftar_Perangkat_USB_Resmi.xlsx", s: "18 KB", d: "15 Nov 2026", k: "X", c: "#217346", note: "Whitelist resmi: VID_0781&PID_5583 (SanDisk, SLN-USB-0117), VID_046D&PID_C52B (Logitech)." },
    { n: "Kontak_Darurat_SOC.txt", s: "1 KB", d: "01 Nov 2026", k: "TXT", c: "#5b6b7f", note: "SOC ext. 911 · Admin TI ext. 077 · CISO ext. 100" }
  ],
  prefs: { pane: "bottom", sig: "Salam,\nSOC Analyst — PT Samudra Nusantara Logistik", warnExt: true, preview: true }
});

export function sendMail(m) {
  const d = new Date(), p = n => String(n).padStart(2, "0");
  zm.mails.unshift({ id: ++zm.seq, from: "SOC Analyst <soc.analyst@samudra-logistik.example>", to: m.to, subj: m.subj || "(no subject)", body: m.body, att: "", folder: m.draft ? "drafts" : "sent",
    time: "Mon 23 Nov 2026 " + p(d.getHours()) + ":" + p(d.getMinutes()), hdr: [] });
}
