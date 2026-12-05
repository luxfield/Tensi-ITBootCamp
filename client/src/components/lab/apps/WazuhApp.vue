<template>
  <!-- Tampilan meniru Wazuh Dashboard 4.9: Overview, modul Endpoint security & Threat intelligence (Dashboard / Events), Agents. -->
  <div class="wz">
    <div class="wz-top">
      <button class="wz-burger" :title="navOpen ? 'Sembunyikan menu' : 'Tampilkan menu'" @click="navOpen = !navOpen">&#9776;</button>
      <span class="wz-logo">wazuh<i>.</i></span>
      <span class="wz-crumb"><a v-if="page !== 'overview'" @click="go('overview')">Home</a><template v-if="page !== 'overview'"> / </template><b>{{ cur.title }}</b><template v-if="agentSel"> / {{ agentSel }}</template></span>
      <span class="wz-sp"></span>
      <span class="wz-live" :class="{ new: fresh }" :title="'Alert baru masuk: ' + fresh">● {{ fresh ? fresh + " new" : "live" }}</span>
      <span class="wz-user" title="admin">A</span>
    </div>
    <div class="wz-body">
      <nav v-show="navOpen" class="wz-nav">
        <a :class="{ on: page === 'overview' }" @click="go('overview')">Overview</a>
        <template v-for="g in NAV" :key="g[0]">
          <small>{{ g[0] }}</small>
          <a v-for="k in g[1]" :key="k" :class="{ on: page === k }" @click="go(k)">{{ MODS[k].title }}<i v-if="MODS[k].q !== undefined && badge(k)" class="wz-nb">{{ badge(k) }}</i></a>
        </template>
      </nav>

      <div class="wz-main">
        <!-- ===== Overview ===== -->
        <template v-if="page === 'overview'">
          <div class="wz-row">
            <div class="wz-card"><h4>Agents summary</h4><div class="wz-agsum">
              <button @click="go('agents')"><b class="ok">{{ activeAgents }}</b>Active</button><button @click="go('agents')"><b class="bad">{{ AGENTS.length - activeAgents }}</b>Disconnected</button>
              <button @click="go('agents')"><b>0</b>Pending</button><button @click="go('agents')"><b>0</b>Never connected</button></div></div>
            <div class="wz-card grow"><h4>Last 24 hours alerts</h4><div class="wz-tiles">
              <button v-for="t in TILES" :key="t[0]" class="wz-tile" :class="t[0]" @click="go('hunting', t[3], 'events')"><b>{{ counts[t[0]] }}</b><span>{{ t[1] }}</span><small>{{ t[2] }}</small></button>
            </div></div>
          </div>
          <div v-if="malCount" class="wz-callout" @click="go('malware')">
            <b>⚠ {{ malCount }} deteksi malware</b> dari Tensi Endpoint Protection (NusaLoader). <u>Buka Malware Detection ›</u>
          </div>
          <div v-for="g in NAV.slice(0, 2)" :key="g[0]" class="wz-card"><h4>{{ g[0] }}</h4><div class="wz-mods">
            <button v-for="k in g[1]" :key="k" class="wz-mod" @click="go(k)"><b>{{ MODS[k].title }}</b><span>{{ MODS[k].desc }}</span>
              <em v-if="MODS[k].q !== undefined">{{ badge(k) }} alerts</em></button>
          </div></div>
        </template>

        <!-- ===== Agents ===== -->
        <template v-else-if="page === 'agents'">
          <div class="wz-card"><h4>Agents ({{ AGENTS.length }})</h4>
            <table class="wz-t"><tbody><tr><th>ID</th><th>Name</th><th>IP address</th><th>Group(s)</th><th>Operating system</th><th>Version</th><th>Status</th><th>Alerts</th><th></th></tr>
              <tr v-for="a in AGENTS" :key="a.id" class="wz-r" @click="openAgent(a.name)"><td>{{ a.id }}</td><td><b class="wz-a">{{ a.name }}</b></td><td>{{ a.ip }}</td><td>{{ a.group }}</td><td>{{ a.os }}</td><td>Wazuh v4.9.2</td>
                <td><span class="wz-st" :class="a.status"></span>{{ a.status }}</td><td>{{ ALERTS.filter(x => x.agent.name === a.name).length }}</td>
                <td><button class="wz-link" @click.stop="go('hunting', 'agent.name:' + a.name, 'events')">Events &rsaquo;</button></td></tr>
            </tbody></table>
          </div>
          <div v-if="agentSel" class="wz-card"><h4>{{ agentSel }} · ringkasan</h4>
            <div class="wz-kpis"><div v-for="k in agentKpi" :key="k[0]"><b :class="k[2]">{{ k[1] }}</b><span>{{ k[0] }}</span></div></div>
            <h5>Alert teratas</h5>
            <div class="wz-top5"><div v-for="r in topRules(ALERTS.filter(x => x.agent.name === agentSel))" :key="r.d" class="wz-bar5"><span>{{ r.d }}</span><i :style="{ width: r.p + '%' }"></i><b>{{ r.c }}</b></div></div>
          </div>
        </template>

        <!-- ===== Configuration Assessment (SCA) ===== -->
        <template v-else-if="page === 'sca'">
          <div class="wz-row">
            <div v-for="p in SCA" :key="p.agent" class="wz-card"><h4>{{ p.agent }}</h4><small class="wz-muted">{{ p.policy }}</small>
              <div class="wz-score"><div class="wz-ring" :style="{ '--p': p.score }"><b>{{ p.score }}%</b></div>
                <div><div><b class="ok">{{ p.pass }}</b> passed</div><div><b class="bad">{{ p.fail }}</b> failed</div><div><b>{{ p.na }}</b> not applicable</div></div></div>
            </div>
          </div>
          <div class="wz-card flush"><table class="wz-t"><tbody><tr><th>ID</th><th>Check</th><th>Agent</th><th>Result</th></tr>
            <tr v-for="c in SCA_CHECKS" :key="c[0] + c[2]"><td>{{ c[0] }}</td><td>{{ c[1] }}</td><td>{{ c[2] }}</td><td><span class="wz-res" :class="c[3]">{{ c[3] }}</span></td></tr>
          </tbody></table></div>
        </template>

        <!-- ===== Vulnerability Detection ===== -->
        <template v-else-if="page === 'vuln'">
          <div class="wz-row"><div v-for="k in VULN_KPI" :key="k[0]" class="wz-card wz-kpi"><b :class="k[2]">{{ k[1] }}</b><span>{{ k[0] }}</span></div></div>
          <div class="wz-card flush"><table class="wz-t"><tbody><tr><th>CVE</th><th>Package</th><th>Agent</th><th>Severity</th><th>Status</th></tr>
            <tr v-for="v in VULNS" :key="v[0] + v[2]"><td class="wz-mono">{{ v[0] }}</td><td>{{ v[1] }}</td><td>{{ v[2] }}</td><td><span class="wz-lv" :class="v[3]">{{ v[3] }}</span></td><td>{{ v[4] }}</td></tr>
          </tbody></table></div>
        </template>

        <!-- ===== MITRE ATT&CK ===== -->
        <template v-else-if="page === 'mitre'">
          <div class="wz-card"><h4>MITRE ATT&amp;CK · teknik yang terdeteksi</h4><p class="wz-muted">Klik teknik untuk melihat alert-nya.</p>
            <div class="wz-matrix">
              <div v-for="t in matrix" :key="t.tactic" class="wz-tac"><b>{{ t.tactic }}</b>
                <button v-for="x in t.techs" :key="x.id" class="wz-tech" :style="{ '--h': Math.min(1, x.c / 4) }" @click="go('hunting', 'rule.mitre.id:' + x.id, 'events')">
                  <span>{{ x.id }}</span>{{ x.name }}<i>{{ x.c }}</i></button>
              </div>
            </div>
          </div>
        </template>

        <!-- ===== Modul berbasis alert: Dashboard / Events ===== -->
        <template v-else>
          <div class="wz-mh"><h3>{{ cur.title }}</h3><p>{{ cur.desc }}</p>
            <div class="wz-tabs top"><button :class="{ on: view === 'dash' }" @click="view = 'dash'">Dashboard</button><button :class="{ on: view === 'events' }" @click="view = 'events'">Events</button></div>
          </div>
          <div class="wz-bar"><input v-model="qIn" class="wz-q" placeholder="Search (DQL), contoh: rule.level>=12 and agent.name:SLN-LT-0231" spellcheck="false" @keydown.enter="apply">
            <span class="wz-time">&#128197; Last 24 hours</span><button class="wz-btn" @click="apply">Refresh</button></div>
          <div class="wz-chips"><span v-if="cur.q" class="wz-fixed" :title="'Filter modul'">{{ cur.q }}</span><span>Filter cepat:</span>
            <button v-for="c in CHIPS" :key="c[0]" @click="setQ(c[0])" v-html="c[1]"></button></div>

          <template v-if="view === 'dash'">
            <div class="wz-row">
              <div class="wz-card wz-kpi"><b>{{ list.length }}</b><span>Total alerts</span></div>
              <div class="wz-card wz-kpi"><b class="bad">{{ list.filter(a => a.rule.level >= 12).length }}</b><span>Level 12 or above</span></div>
              <div class="wz-card wz-kpi"><b>{{ new Set(list.map(a => a.agent.name)).size }}</b><span>Agents</span></div>
              <div class="wz-card wz-kpi"><b>{{ new Set(list.map(a => a.rule.id)).size }}</b><span>Rules</span></div>
            </div>
            <div class="wz-card"><div class="wz-hh"><h4>Alerts evolution over time</h4><small>Nov 23, 2026 @ 08:00 &rarr; now</small></div>
              <div class="wz-hist"><div v-for="b in histogram" :key="b.lab" class="wz-col" :title="b.lab + ' - ' + b.c + ' alerts'" @click="view = 'events'"><i :style="{ height: b.h + '%' }"></i><span>{{ b.show ? b.lab : "" }}</span></div></div>
            </div>
            <div class="wz-row">
              <div class="wz-card grow"><h4>Top 5 alerts</h4>
                <div class="wz-top5"><div v-for="r in topRules(list)" :key="r.d" class="wz-bar5" @click="setQ('rule.id:' + r.id); view = 'events'"><span>{{ r.d }}</span><i :style="{ width: r.p + '%' }"></i><b>{{ r.c }}</b></div>
                  <p v-if="!list.length" class="wz-muted">No results</p></div>
              </div>
              <div class="wz-card"><h4>Alerts by agent</h4>
                <div class="wz-top5"><div v-for="r in byAgent" :key="r.d" class="wz-bar5 ag" @click="setQ('agent.name:' + r.d); view = 'events'"><span>{{ r.d }}</span><i :style="{ width: r.p + '%' }"></i><b>{{ r.c }}</b></div></div>
              </div>
            </div>
          </template>

          <div v-else class="wz-card flush"><div class="wz-hh pad"><h4>{{ list.length }} hits</h4><small>Klik baris untuk melihat detail (Table / JSON)</small></div>
            <table class="wz-t wz-ev"><tbody>
              <tr><th></th><th>timestamp</th><th>agent.name</th><th>rule.description</th><th>rule.level</th><th>rule.id</th></tr>
              <template v-for="a in list" :key="a._seq">
                <tr class="wz-r" :class="{ open: open.has(a._seq), fresh: a._live }" @click="toggle(a)">
                  <td class="wz-x" v-html="open.has(a._seq) ? '&#9662;' : '&#9656;'"></td><td>{{ fmtTs(a.timestamp) }}</td><td>{{ a.agent.name }}</td>
                  <td>{{ a.rule.description }}</td><td><span class="wz-lv" :class="sev(a.rule.level)">{{ a.rule.level }}</span></td><td>{{ a.rule.id }}</td>
                </tr>
                <tr v-if="open.has(a._seq)" class="wz-det"><td></td><td colspan="5">
                  <div class="wz-tabs">
                    <button :class="{ on: (tab[a._seq] || 'table') === 'table' }" @click.stop="tab[a._seq] = 'table'">Table</button>
                    <button :class="{ on: tab[a._seq] === 'json' }" @click.stop="tab[a._seq] = 'json'">JSON</button>
                  </div>
                  <pre v-if="tab[a._seq] === 'json'" class="wz-json">{{ JSON.stringify(clean(a), null, 2) }}</pre>
                  <table v-else class="wz-kv"><tbody><tr v-for="kv in flat(clean(a), '', [])" :key="kv[0]"><td>{{ kv[0] }}</td><td>{{ kv[1] }}</td></tr></tbody></table>
                </td></tr>
              </template>
              <tr v-if="!list.length"><td colspan="6" class="wz-empty">No results match your search criteria</td></tr>
            </tbody></table></div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { AGENTS, ALERTS, sorted, match, sev, fmtTs, flat, clean } from "@/lab/wazuhData.js";
import { openStage } from "@/lab/labStore.js";
import { labNow } from "@/lab/labData.js";
import { markTask } from "@/lab/tasks.js";

/* Modul. q = filter dasar (undefined = bukan modul alert). */
const MODS = {
  overview: { title: "Overview" },
  agents: { title: "Agents", desc: "Status, sistem operasi dan versi setiap agent." },
  sca: { title: "Configuration Assessment", desc: "Pemeriksaan konfigurasi (CIS Benchmark) setiap endpoint." },
  malware: { title: "Malware Detection", q: "rule.groups:malware", desc: "Deteksi malware dari Tensi Endpoint Protection dan rootcheck." },
  fim: { title: "File Integrity Monitoring", q: "rule.groups:syscheck", desc: "File yang dibuat, diubah, atau dihapus di folder yang dipantau." },
  hunting: { title: "Threat Hunting", q: "", desc: "Telusuri semua alert keamanan untuk menemukan ancaman di lingkungan Anda." },
  vuln: { title: "Vulnerability Detection", desc: "Kerentanan (CVE) pada paket yang terpasang di agent." },
  mitre: { title: "MITRE ATT&CK", desc: "Petakan alert ke taktik dan teknik penyerang." },
  usb: { title: "Hardware-Guard (USB)", q: "rule.groups:usb", desc: "Perangkat USB yang terhubung, diblokir, dan serangan BadUSB." }
};
const NAV = [["Endpoint security", ["sca", "malware", "fim", "usb"]], ["Threat intelligence", ["hunting", "vuln", "mitre"]], ["Agents management", ["agents"]]];
const TILES = [["crit", "Critical severity", "Rule level 15 or higher", "rule.level>=15"], ["high", "High severity", "Rule level 12 to 14", "rule.level>=12 and rule.level<=14"],
  ["med", "Medium severity", "Rule level 7 to 11", "rule.level>=7 and rule.level<=11"], ["low", "Low severity", "Rule level 0 to 6", "rule.level<=6"]];
const CHIPS = [["rule.level>=12", "rule.level &ge; 12"], ["agent.name:SLN-LT-0231", "agent.name: SLN-LT-0231"], ["agent.name:SOC-WS01", "agent.name: SOC-WS01"], ["NusaLoader", "NusaLoader"], ["", "Hapus filter"]];

const SCA = [
  { agent: "SOC-WS01", policy: "CIS Microsoft Windows 11 Enterprise Benchmark v3.0.0", score: 71, pass: 284, fail: 116, na: 12 },
  { agent: "SLN-LT-0231", policy: "CIS Microsoft Windows 11 Enterprise Benchmark v3.0.0", score: 48, pass: 193, fail: 207, na: 12 }
];
const SCA_CHECKS = [
  ["26015", "Ensure 'Prevent installation of devices not described by other policy settings' is set to 'Enabled'", "SLN-LT-0231", "failed"],
  ["26016", "Ensure 'Prevent installation of devices that match any of these device IDs' is configured", "SLN-LT-0231", "failed"],
  ["26210", "Ensure 'Block Office applications from creating child processes' (ASR) is set to 'Block'", "SLN-LT-0231", "failed"],
  ["26211", "Ensure 'Block execution of potentially obfuscated scripts' (ASR) is set to 'Block'", "SOC-WS01", "failed"],
  ["26300", "Ensure 'VBA macros from the internet' are blocked", "SLN-LT-0231", "failed"],
  ["26012", "Ensure 'Turn off Autoplay' is set to 'Enabled: All drives'", "SOC-WS01", "passed"],
  ["26100", "Ensure 'Interactive logon: Machine inactivity limit' is set to 900 or fewer seconds", "SOC-WS01", "passed"],
  ["26400", "Ensure 'Turn on PowerShell Script Block Logging' is set to 'Enabled'", "SOC-WS01", "passed"]
];
const VULNS = [
  ["CVE-2022-30190", "Microsoft Office 2019 (MSDT 'Follina')", "SLN-LT-0231", "high", "Active"],
  ["CVE-2023-36884", "Microsoft Office 2019", "SLN-LT-0231", "high", "Active"],
  ["CVE-2024-21412", "Windows SmartScreen", "SLN-LT-0231", "high", "Active"],
  ["CVE-2024-38063", "Windows TCP/IP", "SOC-WS01", "crit", "Solved"],
  ["CVE-2023-4863", "Google Chrome 116", "SLN-LT-0198", "high", "Active"],
  ["CVE-2024-3094", "xz-utils 5.6.0", "wazuh-manager", "crit", "Solved"]
];
const VULN_KPI = [["Critical", 2, "bad"], ["High", 4, "warn"], ["Medium", 11, ""], ["Low", 23, ""]];

const page = ref("overview"), view = ref("dash"), q = ref(""), qIn = ref(""), navOpen = ref(true), agentSel = ref("");
const open = reactive(new Set()), tab = reactive({});
const seen = ref(ALERTS.length);

const cur = computed(() => MODS[page.value]);
const activeAgents = AGENTS.filter(a => a.status === "active").length;
const counts = computed(() => { const c = { crit: 0, high: 0, med: 0, low: 0 }; ALERTS.forEach(a => c[sev(a.rule.level)]++); return c; });
const malCount = computed(() => ALERTS.filter(a => match(a, MODS.malware.q)).length);
const badge = k => ALERTS.filter(a => match(a, MODS[k].q || "")).length;
const fresh = computed(() => Math.max(0, ALERTS.length - seen.value));
const list = computed(() => sorted().filter(a => match(a, cur.value.q || "") && match(a, q.value)));

const histogram = computed(() => {
  const n = labNow(), endMin = Math.max(12 * 60, ((n.getUTCHours() + 7) % 24) * 60 + n.getUTCMinutes() + 15);
  const start = 8 * 60, buckets = 24, step = Math.ceil((endMin - start) / buckets), cnt = new Array(buckets).fill(0);
  list.value.forEach(a => { const m = /T(\d+):(\d+)/.exec(a.timestamp), i = Math.floor((+m[1] * 60 + +m[2] - start) / step); if (i >= 0 && i < buckets) cnt[i]++; });
  const max = Math.max(1, ...cnt);
  return cnt.map((c, i) => { const t = start + i * step; return { c, show: i % 3 === 0, h: c ? Math.max(5, c / max * 100) : 0, lab: String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0") }; });
});
function topRules(arr) {
  const m = new Map(); arr.forEach(a => { const k = a.rule.description; const x = m.get(k) || { d: k, id: a.rule.id, c: 0 }; x.c++; m.set(k, x); });
  const top = [...m.values()].sort((a, b) => b.c - a.c).slice(0, 5), max = Math.max(1, ...top.map(x => x.c));
  return top.map(x => ({ ...x, p: x.c / max * 100 }));
}
const byAgent = computed(() => {
  const m = {}; list.value.forEach(a => { m[a.agent.name] = (m[a.agent.name] || 0) + 1; });
  const max = Math.max(1, ...Object.values(m));
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([d, c]) => ({ d, c, p: c / max * 100 }));
});
const agentKpi = computed(() => {
  const a = ALERTS.filter(x => x.agent.name === agentSel.value);
  return [["Total alerts", a.length, ""], ["Level ≥ 12", a.filter(x => x.rule.level >= 12).length, "bad"], ["Malware", a.filter(x => match(x, MODS.malware.q)).length, "bad"], ["FIM", a.filter(x => match(x, MODS.fim.q)).length, ""]];
});
const matrix = computed(() => {
  const tac = new Map();
  ALERTS.forEach(a => { const m = a.rule.mitre; if (!m) return; m.tactic.forEach((t, i) => {
    const row = tac.get(t) || new Map(); const id = m.id[i] || m.id[0]; const x = row.get(id) || { id, name: m.technique[i] || m.technique[0], c: 0 }; x.c++; row.set(id, x); tac.set(t, row);
  }); });
  const ORDER = ["Initial Access", "Execution", "Persistence", "Defense Evasion", "Command and Control", "Exfiltration"];
  return [...tac.entries()].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])).map(([tactic, row]) => ({ tactic, techs: [...row.values()] }));
});

function go(p, query, v) {
  page.value = p; agentSel.value = ""; open.clear();
  q.value = query || ""; qIn.value = query || ""; view.value = v || "dash";
  if (p === "malware") markTask("malmod");
  seen.value = ALERTS.length;
}
const setQ = s => { q.value = s; qIn.value = s; open.clear(); };
function apply() { q.value = qIn.value; open.clear(); seen.value = ALERTS.length; }
function toggle(a) { if (open.has(a._seq)) open.delete(a._seq); else open.add(a._seq); }
function openAgent(n) { agentSel.value = agentSel.value === n ? "" : n; }

watch(() => openStage.wazuh, p => { if (p) { go(p); openStage.wazuh = null; } }, { immediate: true });
</script>
