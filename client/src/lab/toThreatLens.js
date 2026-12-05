// Langkah 10: kirim hasil investigasi IR Lab ke kasus ThreatLens, lalu buka halaman Analisis & keputusan.
// Yang dikirim: alert Wazuh lab (termasuk alert live dari uji flashdisk), daftar IOC, dan email phishing.
import { api } from "@/lib/api.js";
import { withProgress, notify } from "@/lib/notify.js";
import { ALERTS, clean } from "./wazuhData.js";
import { HASH, DOM, IP, EML1 } from "./labData.js";
import { STAGE2_SHA } from "./wazuhData.js";
import { tensi } from "./tensi.js";
import { MALWARE } from "./malware.js";
import { markTask } from "./tasks.js";

const SENT_KEY = id => "irlab_sent_" + id;

/** Ringkasan isi kiriman (ditampilkan sebelum dikirim). */
export const payloadSummary = () => [
  ["Alert Wazuh", ALERTS.length + " alert (laptop korban + komputer ini)"],
  ["Alamat penyerang", DOM + ", " + IP + ", hash lampiran & stage2.ps1"],
  ["Email phishing", "“Surat Panggilan Saksi” beserta header-nya"],
  ["Temuan Tensi", tensi.detections.length ? tensi.detections.length + " deteksi " + MALWARE.family : "belum ada (colokkan flashdisk merah dulu)"]
];

/** @param store useCaseStore() yang sudah di-init */
export async function sendLabToCase(store) {
  if (!store.st) await store.init();
  // Bukti lab dikirim ke kasus tersendiri agar tidak tercampur dengan analisis lain.
  const sentHere = (() => { try { return localStorage.getItem(SENT_KEY(store.caseId)) === "1"; } catch { return false; } })();
  if (!sentHere) await store.fresh();
  const id = store.caseId;
  const already = (() => { try { return localStorage.getItem(SENT_KEY(id)) === "1"; } catch { return false; } })();

  const ok = await withProgress("Mengirim hasil investigasi ke ThreatLens", ["Tensi sedang mengirim alert Wazuh…", "Tensi sedang mengirim alamat penyerang…", "Tensi sedang mengirim email phishing…", "Tensi sedang menganalisis semua bukti…", "Tensi sedang membuka halaman Analisis & keputusan…"], async () => {
    if (!already) {
      const ndjson = ALERTS.map(a => JSON.stringify(clean(a))).join("\n");
      await api.upload(`/cases/${id}/artifacts/upload?source=endpoint`, new File([ndjson], "wazuh_alerts_IR-Lab.json", { type: "application/json" }));
      await api.post(`/cases/${id}/artifacts`, { source: "osint", text: [DOM, IP, HASH, STAGE2_SHA].join("\n") });
      await api.post(`/cases/${id}/artifacts`, { source: "content", text: EML1 });
      const st = store.st;
      if (!st.case.title) await api.patch(`/cases/${id}`, { title: "Flashdisk BadUSB + phishing “Surat Panggilan” (" + MALWARE.family + ")" });
      if (!st.case.summary) await api.patch(`/cases/${id}`, { summary: "Hasil IR Lab SOC-WS01: flashdisk merah “DATA GAJI 2026” mengaku keyboard (USB Rubber Ducky) dan memasang " + MALWARE.payload + ". Email phishing “Surat Panggilan Saksi” memakai domain dan IP penyerang yang sama." });
      try { localStorage.setItem(SENT_KEY(id), "1"); } catch { /* abaikan */ }
    }
    await api.post(`/cases/${id}/investigate`);
    return true;
  }).catch(e => { notify("fail", "Gagal mengirim", e.message); return false; });

  if (!ok) return false;
  markTask("tl");
  location.href = "/threatlens/kasus";
  return true;
}
