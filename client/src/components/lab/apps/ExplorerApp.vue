<template>
  <!-- File Explorer Windows 11 (sederhana): navigasi folder, buka file teks di Notepad, bukti di C:\IR\evidence. -->
  <div class="fx">
    <div class="fx-bar">
      <button title="Back" :disabled="hist.length < 2" @click="back">&larr;</button>
      <button title="Up" :disabled="!parent" @click="go(parent)">&uarr;</button>
      <div class="fx-path">{{ cur }}</div>
      <input v-model="q" class="fx-q" placeholder="Search" spellcheck="false">
    </div>
    <div class="fx-body">
      <nav class="fx-side">
        <a v-for="p in PINS" :key="p[0]" :class="{ on: cur === p[0] }" @click="go(p[0])"><span>{{ p[1] }}</span>{{ p[0].split("\\").pop() || p[0] }}</a>
      </nav>
      <div class="fx-main">
        <table class="fx-t"><thead><tr><th>Name</th><th>Date modified</th><th>Type</th><th>Size</th></tr></thead>
          <tbody>
            <tr v-for="it in items" :key="it.n" :class="{ sel: sel === it.n, bad: it.bad }" @click="sel = it.n" @dblclick="openItem(it)">
              <td><span class="fx-ic">{{ it.dir ? "📁" : it.drive ? "💽" : ICON[ext(it.n)] || "📄" }}</span>{{ it.n }}</td>
              <td>{{ it.d || "" }}</td><td>{{ it.dir ? "File folder" : it.drive ? "Local Disk" : TYPE[ext(it.n)] || "File" }}</td><td>{{ it.s || "" }}</td>
            </tr>
            <tr v-if="!items.length"><td colspan="4" class="fx-empty">This folder is empty.</td></tr>
          </tbody></table>
      </div>
    </div>
    <div class="fx-sb">{{ items.length }} items<template v-if="sel"> · 1 item selected · klik dua kali untuk membuka</template></div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { lab, openApp, closeApp, toast } from "@/lab/labStore.js";
import { usb } from "@/lab/usbSim.js";

const PINS = [["This PC", "💻"], ["C:\\Users\\soc.analyst\\Desktop", "🖥️"], ["C:\\Users\\soc.analyst\\Documents", "📄"], ["C:\\Users\\soc.analyst\\Downloads", "⬇️"], ["C:\\IR\\evidence", "🧪"]];
const ICON = { txt: "📝", docm: "📘", eml: "✉️", pdf: "📕", json: "🧾", ps1: "⚙️", xlsx: "📗" };
const TYPE = { txt: "Text Document", docm: "Word Macro-Enabled Document", eml: "E-mail message", pdf: "PDF Document", json: "JSON File", ps1: "Windows PowerShell Script", xlsx: "Excel Worksheet" };
const ext = n => (n.split(".").pop() || "").toLowerCase();

const cur = ref("This PC"), hist = ref(["This PC"]), sel = ref(""), q = ref("");

const tree = computed(() => ({
  "This PC": [{ n: "Local Disk (C:)", drive: true, to: "C:" }].concat(usb.plugged && usb.plugged.state === "ok" && usb.plugged.dev.kind === "storage" ? [{ n: "SLN-USB-0117 (E:)", drive: true, to: "E:" }] : []),
  "C:": [{ n: "IR", dir: 1 }, { n: "Program Files", dir: 1 }, { n: "Users", dir: 1 }, { n: "Windows", dir: 1 }],
  "C:\\IR": [{ n: "evidence", dir: 1 }],
  "C:\\Users": [{ n: "soc.analyst", dir: 1 }],
  "C:\\Users\\soc.analyst": [{ n: "Desktop", dir: 1 }, { n: "Documents", dir: 1 }, { n: "Downloads", dir: 1 }],
  "C:\\Program Files": [{ n: "Tensi", dir: 1 }, { n: "Windows Defender", dir: 1 }],
  "C:\\Program Files\\Tensi": [{ n: "TensiUI.exe", d: "02/11/2026 08:00", s: "4.218 KB", app: "tensi" }],
  "C:\\Windows": [{ n: "System32", dir: 1 }],
  "C:\\Windows\\System32": [{ n: "notepad.exe", app: "notes", s: "352 KB" }, { n: "taskmgr.exe", app: "taskmgr", s: "1.512 KB" }, { n: "calc.exe", app: "calc", s: "27 KB" }],
  "C:\\Users\\soc.analyst\\Desktop": [{ n: "IR-notes.txt", d: "23/11/2026 11:10", s: "1 KB" }],
  "C:\\Users\\soc.analyst\\Documents": Object.keys(lab.np.files).map(n => ({ n, d: "23/11/2026", s: Math.max(1, Math.ceil(lab.np.files[n].length / 1024)) + " KB" })),
  "C:\\Users\\soc.analyst\\Downloads": [],
  "C:\\IR\\evidence": [
    { n: "surat_panggilan_kejari.docm", d: "23/11/2026 11:08", s: "48 KB", bad: true },
    { n: "phishing_surat_panggilan.eml", d: "23/11/2026 11:08", s: "66 KB" },
    { n: "wazuh_alerts_WKS-ARS-07.json", d: "23/11/2026 11:05", s: "12 KB" },
    { n: "README.txt", d: "23/11/2026 11:09", s: "1 KB", text: "Folder bukti INC-2026-1201-003.\r\nJANGAN membuka .docm di Word. Gunakan PowerShell:\r\n  Get-FileHash surat_panggilan_kejari.docm\r\n  olevba surat_panggilan_kejari.docm\r\n" }
  ],
  "E:": [{ n: "SOP_Backup_2026.pdf", d: "10/11/2026", s: "320 KB" }]
}));
const items = computed(() => (tree.value[cur.value] || []).filter(it => !q.value || it.n.toLowerCase().includes(q.value.toLowerCase())));
const parent = computed(() => cur.value === "This PC" ? "" : /^[A-Z]:$/.test(cur.value) ? "This PC" : cur.value.split("\\").slice(0, -1).join("\\"));

function go(p) { if (!p) return; cur.value = p; sel.value = ""; q.value = ""; hist.value.push(p); }
function back() { hist.value.pop(); cur.value = hist.value[hist.value.length - 1]; sel.value = ""; }
function openItem(it) {
  if (it.drive) return go(it.to);
  if (it.dir) return go((cur.value === "This PC" ? "" : cur.value + "\\") + it.n);
  if (it.app) return openApp(it.app);
  const e = ext(it.n);
  if (e === "docm") { toast("Diblokir: dokumen bermakro dari internet. Analisis dengan PowerShell (olevba)."); openApp("ps"); return; }
  if (e === "eml") { openApp("mail"); return; }
  if (e === "json") { openApp("wazuh", "hunting"); toast("Alert ini sudah diimpor ke Wazuh (Threat Hunting)."); return; }
  const text = it.text ?? lab.np.files[it.n];
  if (e === "txt" && text != null) {
    Object.assign(lab.np, { name: it.n, text, saved: text });
    closeApp("notes"); setTimeout(() => openApp("notes"));
    return;
  }
  toast("Membuka " + it.n + " (pratinjau tidak tersedia di workstation investigasi)");
}
</script>
