<template>
  <!-- Pohon proses live (kartu bertingkat dengan penghitung file/registry/jaringan). -->
  <div class="pt">
    <div class="pt-h">
      <b>Proses</b>
      <input v-model="q" placeholder="Filter PID atau nama" spellcheck="false">
      <label class="pt-f"><input v-model="onlyUser" type="checkbox"> Hanya penting</label>
    </div>
    <div class="pt-list">
      <div v-for="r in rows" :key="r.p.pid" class="pt-card" :class="[r.p.flag, { exit: r.p.state === 'exit', on: sb.sel === r.p.pid }]" :style="{ marginLeft: r.d * 14 + 'px' }" @click="sb.sel = sb.sel === r.p.pid ? null : r.p.pid">
        <div class="pt-top">
          <button v-if="r.kids" class="pt-tog" :class="{ shut: shut.has(r.p.pid) }" @click.stop="toggle(r.p.pid)">&#x25BE;</button>
          <span class="pt-pid">{{ r.p.pid }}</span>
          <span class="pt-ic" :style="{ background: icon(r.p.name).c }">{{ icon(r.p.name).l }}</span>
          <span class="pt-n">{{ r.p.name }}</span>
          <span class="pt-cmd">{{ args(r.p) }}</span>
        </div>
        <div class="pt-bot">
          <span v-if="r.p.flag === 'mal'" class="pt-b mal">berbahaya</span>
          <span v-else-if="r.p.flag === 'sus'" class="pt-b sus">mencurigakan</span>
          <span v-if="r.p.state === 'exit'" class="pt-b ex">berakhir</span>
          <span class="pt-sp"></span>
          <span class="pt-cnt" title="Aktivitas file"><svg viewBox="0 0 16 16"><path d="M3 1h7l3 3v11H3z" /></svg>{{ r.p.files }}</span>
          <span class="pt-cnt" title="Aktivitas registry"><svg viewBox="0 0 16 16"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" /></svg>{{ r.p.reg }}</span>
          <span class="pt-cnt" :class="{ hot: r.p.net && r.p.flag }" title="Koneksi jaringan"><svg viewBox="0 0 16 16"><circle cx="4" cy="12" r="2" /><circle cx="12" cy="4" r="2" /><path d="M5.5 10.5l5-5" /></svg>{{ r.p.net }}</span>
        </div>
        <table v-if="sb.sel === r.p.pid" class="pt-d"><tbody>
          <tr><th>Parent</th><td>{{ parentOf(r.p) }}</td></tr>
          <tr><th>Pengguna</th><td>{{ r.p.user }}</td></tr>
          <tr><th>Mulai</th><td>{{ r.p.at }}</td></tr>
          <tr v-if="r.p.note"><th>Catatan</th><td :class="r.p.flag">{{ r.p.note }}</td></tr>
          <tr><th>Command line</th><td><code>{{ r.p.cmd || "-" }}</code></td></tr>
        </tbody></table>
      </div>
      <p v-if="!rows.length" class="pt-empty">Tidak ada proses yang cocok.</p>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from "vue";
import { sb } from "@/lab/sandbox.js";

const onlyUser = ref(true), q = ref(""), shut = reactive(new Set());
const ICONS = {
  "msedge.exe": ["#1a7fd6", "e"], "powershell.exe": ["#012456", ">_"], "notepad.exe": ["#2f6fc9", "N"], "explorer.exe": ["#e0a526", "E"],
  "UsbGuard.exe": ["#0e7a4f", "U"], "userinit.exe": ["#5b6b85", "u"], "wazuh-agent.exe": ["#1f7a8c", "W"], "Sysmon64.exe": ["#6b4fbb", "S"], "MsMpEng.exe": ["#2c6e49", "D"]
};
const icon = n => { const x = ICONS[n]; return x ? { c: x[0], l: x[1] } : { c: "#3c5f7a", l: n[0].toUpperCase() }; };
/** Argumen command line tanpa path program (seperti tampilan sandbox). */
const args = p => p.cmd.replace(/^"[^"]*"\s*|^\S+\s*/, "").slice(0, 120);
const toggle = pid => shut.has(pid) ? shut.delete(pid) : shut.add(pid);
const parentOf = p => { const x = sb.procs.find(y => y.pid === p.ppid); return x ? x.name + " (" + x.pid + ")" : "-"; };

const rows = computed(() => {
  let list = onlyUser.value ? sb.procs.filter(p => p.user !== "SYSTEM") : sb.procs;
  const f = q.value.trim().toLowerCase();
  if (f) return list.filter(p => String(p.pid).includes(f) || p.name.toLowerCase().includes(f)).map(p => ({ p, d: 0, kids: false }));
  const pids = new Set(list.map(p => p.pid)), out = [];
  const walk = (pp, d) => list.filter(p => p.ppid === pp).forEach(p => {
    const kids = list.some(c => c.ppid === p.pid);
    out.push({ p, d, kids });
    if (!shut.has(p.pid)) walk(p.pid, d + 1);
  });
  list.filter(p => !pids.has(p.ppid)).forEach(p => {
    const kids = list.some(c => c.ppid === p.pid);
    out.push({ p, d: 0, kids });
    if (!shut.has(p.pid)) walk(p.pid, 1);
  });
  return out;
});
</script>
