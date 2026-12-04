<template>
  <!-- Tampilan mirip Wazuh Dashboard (inti saja): Overview, Agents, Threat Hunting -->
  <div class="wz">
    <div class="wz-top"><span class="wz-burger">&#9776;</span><span class="wz-logo">wazuh<i>.</i></span><span class="wz-crumb">{{ TITLES[page] }}</span>
      <span class="wz-sp"></span><span class="wz-user">admin</span></div>
    <div class="wz-body">
      <nav class="wz-nav">
        <small>Endpoint security</small><a :class="{ on: page === 'overview' }" @click="go('overview')">Overview</a>
        <small>Threat intelligence</small><a :class="{ on: page === 'hunting' }" @click="go('hunting')">Threat Hunting</a>
        <small>Agents management</small><a :class="{ on: page === 'agents' }" @click="go('agents')">Summary</a>
      </nav>
      <div class="wz-main">
        <!-- Overview -->
        <template v-if="page === 'overview'">
          <div class="wz-row">
            <div class="wz-card"><h4>Agents summary</h4><div class="wz-agsum">
              <button @click="go('agents')"><b class="ok">{{ activeAgents }}</b>Active</button><button @click="go('agents')"><b class="bad">{{ AGENTS.length - activeAgents }}</b>Disconnected</button>
              <button><b>0</b>Pending</button><button><b>0</b>Never connected</button></div></div>
            <div class="wz-card grow"><h4>Last 24 hours alerts</h4><div class="wz-tiles">
              <button v-for="t in TILES" :key="t[0]" class="wz-tile" :class="t[0]" @click="go('hunting', t[3])"><b>{{ counts[t[0]] }}</b><span>{{ t[1] }}</span><small>{{ t[2] }}</small></button>
            </div></div>
          </div>
          <div class="wz-card"><h4>Endpoint security &amp; threat intelligence</h4><div class="wz-mods">
            <button class="wz-mod" @click="go('hunting')"><b>Threat Hunting</b><span>Browse through your security alerts, identifying issues and threats in your environment.</span></button>
            <button class="wz-mod" @click="go('agents')"><b>Agents</b><span>Status, sistem operasi dan versi setiap agent yang terdaftar.</span></button>
            <div class="wz-mod off"><b>Malware Detection</b><span>Tidak diaktifkan di lab ini.</span></div>
            <div class="wz-mod off"><b>File Integrity Monitoring</b><span>Tidak diaktifkan di lab ini.</span></div>
          </div></div>
        </template>

        <!-- Agents -->
        <div v-else-if="page === 'agents'" class="wz-card"><h4>Agents ({{ AGENTS.length }})</h4>
          <table class="wz-t"><tbody><tr><th>ID</th><th>Name</th><th>IP address</th><th>Group(s)</th><th>Operating system</th><th>Version</th><th>Status</th><th></th></tr>
            <tr v-for="a in AGENTS" :key="a.id"><td>{{ a.id }}</td><td><b>{{ a.name }}</b></td><td>{{ a.ip }}</td><td>{{ a.group }}</td><td>{{ a.os }}</td><td>Wazuh v4.9.2</td>
              <td><span class="wz-st" :class="a.status"></span>{{ a.status }}</td><td><button class="wz-link" @click="go('hunting', 'agent.name:' + a.name)">Alerts &rsaquo;</button></td></tr>
          </tbody></table>
        </div>

        <!-- Threat Hunting -->
        <template v-else>
          <div class="wz-bar"><input v-model="qIn" class="wz-q" placeholder="Search (DQL), contoh: rule.level>=12 and agent.name:SLN-LT-0231" spellcheck="false" @keydown.enter="apply">
            <span class="wz-time">&#128197; Last 24 hours</span><button class="wz-btn" @click="apply">Refresh</button></div>
          <div class="wz-chips"><span>Filter cepat:</span>
            <button v-for="c in CHIPS" :key="c[0]" @click="go('hunting', c[0])" v-html="c[1]"></button></div>
          <div class="wz-card"><div class="wz-hh"><h4>{{ list.length }} hits</h4><small>Nov 23, 2026 @ 08:00:00.000 &rarr; now</small></div>
            <div class="wz-hist"><div v-for="b in histogram" :key="b.lab" class="wz-col" :title="b.lab + ' - ' + b.c + ' alerts'"><i :style="{ height: b.h + '%' }"></i><span>{{ b.show ? b.lab : "" }}</span></div></div>
          </div>
          <div class="wz-card np"><table class="wz-t wz-ev"><tbody>
            <tr><th></th><th>timestamp</th><th>agent.name</th><th>rule.description</th><th>rule.level</th><th>rule.id</th></tr>
            <template v-for="a in list" :key="a._seq">
              <tr class="wz-r" :class="{ open: open.has(a._seq) }" @click="toggle(a)">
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
import { computed, reactive, ref } from "vue";
import { AGENTS, ALERTS, sorted, match, sev, fmtTs, flat, clean } from "@/lab/wazuhData.js";

const TITLES = { overview: "Overview", agents: "Agents", hunting: "Threat Hunting" };
const TILES = [["crit", "Critical severity", "Rule level 15 or higher", "rule.level>=15"], ["high", "High severity", "Rule level 12 to 14", "rule.level>=12 and rule.level<=14"],
  ["med", "Medium severity", "Rule level 7 to 11", "rule.level>=7 and rule.level<=11"], ["low", "Low severity", "Rule level 0 to 6", "rule.level<=6"]];
const CHIPS = [["rule.level>=12", "rule.level &ge; 12"], ["agent.name:SLN-LT-0231", "agent.name: SLN-LT-0231"], ["agent.name:SOC-WS01", "agent.name: SOC-WS01"], ["rule.groups:usb", "rule.groups: usb"], ["", "Hapus filter"]];

const page = ref("overview"), q = ref(""), qIn = ref("");
const open = reactive(new Set()), tab = reactive({});

const activeAgents = AGENTS.filter(a => a.status === "active").length;
const counts = computed(() => { const c = { crit: 0, high: 0, med: 0, low: 0 }; ALERTS.forEach(a => c[sev(a.rule.level)]++); return c; });
const list = computed(() => sorted().filter(a => match(a, q.value)));
const histogram = computed(() => {
  const start = 8 * 60, step = 15, n = 18, cnt = new Array(n).fill(0);
  list.value.forEach(a => { const m = /T(\d+):(\d+)/.exec(a.timestamp), i = Math.floor((+m[1] * 60 + +m[2] - start) / step); if (i >= 0 && i < n) cnt[i]++; });
  const max = Math.max(1, ...cnt);
  return cnt.map((c, i) => { const t = start + i * step; return { c, show: i % 2 === 0, h: c ? Math.max(4, c / max * 100) : 0, lab: String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0") }; });
});

function go(p, query) { page.value = p; if (query != null) { q.value = query; qIn.value = query; } open.clear(); }
function apply() { q.value = qIn.value; open.clear(); }
function toggle(a) {
  if (open.has(a._seq)) open.delete(a._seq);
  else open.add(a._seq);
}
</script>
