<template>
  <!-- Panel bawah sandbox: grup vertikal (JARINGAN / PERANGKAT / EDUKASI) + tab bernomor + filter. -->
  <div class="ap" :class="{ min }">
    <div class="ap-groups">
      <button v-for="g in GROUPS" :key="g.key" :class="{ on: group === g.key }" @click="sb.tab = g.tabs[0]; min = false">{{ g.label }}</button>
    </div>
    <div class="ap-main">
      <nav class="ap-tabs">
        <button class="ap-min" :title="min ? 'Buka panel' : 'Kecilkan panel'" @click="min = !min">{{ min ? "▲" : "▼" }}</button>
        <button v-for="t in tabs" :key="t.key" :class="{ on: sb.tab === t.key, hot: t.hot }" @click="sb.tab = t.key; min = false">{{ t.label }}<i v-if="t.n !== null">{{ t.n }}</i></button>
        <input v-if="filterable" v-model="q" class="ap-q" placeholder="Filter PID, nama, atau URL" spellcheck="false">
      </nav>
      <div v-show="!min" class="ap-body">
        <DuckFlow v-if="sb.tab === 'flow'" />
        <div v-else-if="sb.tab === 'usb'" class="ap-usb"><UsbDesk /></div>

        <table v-else-if="sb.tab === 'http'" class="ap-t">
          <thead><tr><th>Timeshift</th><th>Headers</th><th>Rep</th><th>PID</th><th>Process name</th><th>URL</th><th>Content</th></tr></thead>
          <tbody><tr v-for="(x, i) in rows" :key="i">
            <td class="ts">{{ x.ms }} ms</td>
            <td class="hdr" :class="x.flag || x.status >= 400 ? 'bad' : 'good'"><b>{{ x.method }}</b><span>{{ x.status }}: {{ STATUS[x.status] || "" }}</span></td>
            <td><Rep :f="x.flag" /></td><td>{{ x.pid }}</td><td>{{ x.proc }}</td>
            <td class="url" :title="x.url">{{ x.url }}</td>
            <td class="cnt" :class="x.size === '-' ? 'none' : x.flag || /script|binary|compressed/.test(x.type) ? 'warn' : 'good'">{{ x.size === "-" ? "—" : x.size + " ↓ " + (x.type || "data") }}</td>
          </tr></tbody>
        </table>

        <table v-else-if="sb.tab === 'conn'" class="ap-t">
          <thead><tr><th>Timeshift</th><th>Rep</th><th>PID</th><th>Process name</th><th>IP</th><th>Port</th><th>Domain</th></tr></thead>
          <tbody><tr v-for="(x, i) in rows" :key="i"><td class="ts">{{ x.ms }} ms</td><td><Rep :f="x.flag" /></td><td>{{ x.pid }}</td><td>{{ x.proc }}</td><td class="mono">{{ x.ip }}</td><td>{{ x.port }}</td><td class="mono">{{ x.domain }}</td></tr></tbody>
        </table>

        <table v-else-if="sb.tab === 'dns'" class="ap-t">
          <thead><tr><th>Timeshift</th><th>Rep</th><th>Domain</th><th>IP</th></tr></thead>
          <tbody><tr v-for="(x, i) in rows" :key="i"><td class="ts">{{ x.ms }} ms</td><td><Rep :f="x.flag" /></td><td class="mono">{{ x.domain }}</td><td class="mono">{{ x.ips.join(", ") }}</td></tr></tbody>
        </table>

        <table v-else-if="sb.tab === 'threat'" class="ap-t">
          <thead><tr><th>Timeshift</th><th>Kelas</th><th>PID</th><th>Process name</th><th>Pesan</th><th>MITRE ATT&amp;CK</th></tr></thead>
          <tbody><tr v-for="(x, i) in rows" :key="i">
            <td class="ts">{{ x.ms }} ms</td>
            <td><span class="ap-cls" :class="x.flag">{{ x.flag === "mal" ? "Bahaya" : x.flag === "sus" ? "Peringatan" : "Info" }}</span></td>
            <td>{{ x.pid || "—" }}</td><td>{{ x.proc || "—" }}</td>
            <td><b>{{ x.name }}</b><br><small>{{ x.detail }}</small></td><td class="mono nowrap">{{ x.mitre || "—" }}</td>
          </tr></tbody>
        </table>

        <table v-else-if="sb.tab === 'event'" class="ap-t">
          <thead><tr><th>Timeshift</th><th>Event ID</th><th>Sumber</th><th>Pesan</th></tr></thead>
          <tbody><tr v-for="(x, i) in rows" :key="i"><td class="ts">{{ x.ms }} ms</td><td>{{ x.id }}</td><td>{{ x.src }}</td><td class="mono">{{ x.msg }}</td></tr></tbody>
        </table>

        <ol v-else-if="sb.tab === 'tl'" class="ap-tl">
          <li v-for="(x, i) in usb.tl" :key="i" :class="x.cls"><span>+{{ x.s }}s</span>{{ x.msg }}</li>
        </ol>

        <p v-if="filterable && !rows.length" class="ap-empty">{{ q ? "Tidak ada yang cocok dengan filter." : EMPTY[sb.tab] }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, h, ref } from "vue";
import { sb } from "@/lab/sandbox.js";
import { usb } from "@/lab/usbSim.js";
import DuckFlow from "./DuckFlow.vue";
import UsbDesk from "./UsbDesk.vue";

/* Reputasi: "?" belum dikenal, "!" berbahaya. */
const Rep = props => h("span", { class: "ap-rep " + (props.f || "unk"), title: { mal: "berbahaya", sus: "mencurigakan", info: "info" }[props.f] || "tidak dikenal" }, props.f === "mal" || props.f === "sus" ? "!" : "?");
Rep.props = ["f"];

const STATUS = { 200: "OK", 204: "No Content", 301: "Moved", 302: "Found", 304: "Not Modified", 400: "Bad Request", 403: "Forbidden", 404: "Not Found", 502: "Bad Gateway" };
const GROUPS = [
  { key: "net", label: "JARINGAN", tabs: ["http", "conn", "dns", "threat"] },
  { key: "dev", label: "PERANGKAT", tabs: ["usb", "tl", "event"] },
  { key: "edu", label: "EDUKASI", tabs: ["flow"] }
];
const LABELS = { http: "HTTP Requests", conn: "Connections", dns: "DNS Requests", threat: "Threats", usb: "Perangkat USB", tl: "Timeline USB", event: "Event Windows", flow: "Alur Rubber Ducky" };
const DATA = { http: () => sb.http, conn: () => sb.conns, dns: () => sb.dns, threat: () => sb.threats, event: () => sb.events, tl: () => usb.tl };
const EMPTY = {
  http: "Belum ada permintaan HTTP.", conn: "Belum ada koneksi.", dns: "Belum ada kueri DNS.",
  threat: "Belum ada ancaman. Colokkan flashdisk \"DATA GAJI 2026\" ke port USB.", event: "Belum ada event keamanan baru.", tl: "Belum ada aktivitas perangkat."
};

const q = ref(""), min = ref(false);
const group = computed(() => GROUPS.find(g => g.tabs.includes(sb.tab)).key);
const filterable = computed(() => !!DATA[sb.tab] && sb.tab !== "tl");
const rows = computed(() => {
  const list = DATA[sb.tab]?.() || [], f = q.value.trim().toLowerCase();
  return f ? list.filter(x => JSON.stringify(x).toLowerCase().includes(f)) : list;
});
const tabs = computed(() => GROUPS.find(g => g.key === group.value).tabs.map(k => ({
  key: k, label: LABELS[k],
  n: k === "flow" ? (sb.duck.stage ? sb.duck.stage + "/5" : null) : k === "usb" ? (usb.plugged ? 1 : null) : DATA[k]().length,
  hot: k === "threat" ? sb.threats.some(t => t.flag === "mal") : k === "flow" && sb.duck.stage >= 5
})));
</script>
