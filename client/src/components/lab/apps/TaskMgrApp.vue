<template>
  <!-- Task Manager: proses yang sedang berjalan di SOC-WS01 (dari sandbox). Proses berbahaya bisa dihentikan. -->
  <div class="tm">
    <div class="tm-h"><b>Processes</b><input v-model="q" placeholder="Type a name or PID to search" spellcheck="false">
      <button class="tm-end" :disabled="!selP" @click="endTask">End task</button></div>
    <table class="tm-t"><thead><tr><th>Name</th><th>PID</th><th>Status</th><th>User</th><th>CPU</th><th>Memory</th></tr></thead>
      <tbody>
        <tr v-for="p in procs" :key="p.pid" :class="{ sel: sel === p.pid, mal: p.flag === 'mal', sus: p.flag === 'sus' }" @click="sel = p.pid">
          <td><b>{{ p.name }}</b><small v-if="p.flag" class="tm-flag">{{ p.flag === "mal" ? "Berbahaya" : "Mencurigakan" }}</small><div class="tm-cmd">{{ p.cmd }}</div></td>
          <td>{{ p.pid }}</td><td>Running</td><td>{{ p.user }}</td><td>{{ cpu(p) }}%</td><td>{{ mem(p) }} MB</td>
        </tr>
      </tbody></table>
    <p class="tm-tip">Tip: proses <b>powershell.exe</b> dengan argumen <code>-w hidden -enc</code> adalah tanda NusaLoader. Pilih lalu tekan <b>End task</b>, atau bersihkan lewat Tensi.</p>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { sb, sbThreat } from "@/lab/sandbox.js";
import { toast } from "@/lab/labStore.js";

const q = ref(""), sel = ref(null), tick = ref(0);
const timer = setInterval(() => tick.value++, 1500);
onBeforeUnmount(() => clearInterval(timer));

const procs = computed(() => sb.procs.filter(p => p.state === "run" && (!q.value || (p.name + " " + p.pid).toLowerCase().includes(q.value.toLowerCase()))));
const selP = computed(() => procs.value.find(p => p.pid === sel.value));
const rnd = (p, k) => { void tick.value; const x = Math.sin(p.pid * 9.7 + tick.value * k) * 10000; return x - Math.floor(x); };
const cpu = p => p.flag === "mal" ? (18 + rnd(p, 1.3) * 12).toFixed(1) : p.user === "SYSTEM" ? (rnd(p, .7) * 0.6).toFixed(1) : (rnd(p, 1.1) * 2.5).toFixed(1);
const mem = p => (p.files * 1.7 + p.reg * 0.2 + 4).toFixed(1);

function endTask() {
  const p = selP.value; if (!p) return;
  if (p.user === "SYSTEM") { toast("Access is denied. " + p.name + " adalah proses sistem."); return; }
  p.state = "exit"; p.note = "Dihentikan dari Task Manager"; sel.value = null;
  if (p.flag === "mal") { sbThreat("info", "Proses jahat dihentikan manual", p.name + " (PID " + p.pid + ") dihentikan lewat Task Manager. File stage2.ps1 masih ada: bersihkan dengan Tensi.", ""); toast(p.name + " dihentikan. Jalankan pemindaian Tensi untuk membersihkan sisa file."); }
  else toast(p.name + " ditutup.");
}
</script>
