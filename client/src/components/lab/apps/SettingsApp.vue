<template>
  <!-- Settings Windows 11: System, Bluetooth & devices (USB), Privacy & security (Tensi), Accounts, Time & language. -->
  <div class="st">
    <nav class="st-nav">
      <div class="st-user"><span class="st-av" v-html="USER_SVG"></span><div><b>{{ machine.user }}</b><small>{{ machine.acct }}</small></div></div>
      <a v-for="p in PAGES" :key="p[0]" :class="{ on: page === p[0] }" @click="page = p[0]"><span>{{ p[2] }}</span>{{ p[1] }}</a>
    </nav>
    <main class="st-main">
      <h2>{{ PAGES.find(p => p[0] === page)[1] }}</h2>

      <template v-if="page === 'system'">
        <div class="st-card"><b>{{ machine.name }}</b><small>{{ machine.sub }}</small></div>
        <div class="st-card st-kv"><div><span>Processor</span>Intel Core i7-1265U @ 1.80GHz</div><div><span>Installed RAM</span>16,0 GB</div>
          <div><span>Edition</span>Windows 11 Pro 23H2</div><div><span>OS build</span>22631.4460</div><div><span>Domain</span>SLN.LOCAL</div></div>
      </template>

      <template v-else-if="page === 'devices'">
        <div class="st-card"><b>Perangkat USB terhubung</b>
          <div v-for="d in pnp" :key="d.InstanceId" class="st-dev"><span>{{ d.Class === "Keyboard" ? "⌨️" : "💽" }}</span><div><b>{{ d.FriendlyName }}</b><small>{{ d.InstanceId }} · {{ d.Status }}</small></div></div>
          <small v-if="!pnp.length">Tidak ada perangkat USB eksternal.</small></div>
        <div class="st-card st-row"><div><b>AutoPlay</b><small>Jangan jalankan otomatis isi flashdisk</small></div><label class="st-sw"><input v-model="s.autoplay" type="checkbox"><i></i></label></div>
        <div class="st-card st-row"><div><b>Kebijakan perangkat USB</b><small>Diatur lewat Tensi, tab Kontrol USB</small></div><button class="st-btn" @click="openApp('tensi', 'usb')">Buka Tensi</button></div>
      </template>

      <template v-else-if="page === 'security'">
        <div class="st-card st-row" :class="{ bad: activeThreats }"><div><b>Tensi Endpoint Protection</b><small>{{ activeThreats ? activeThreats + " ancaman aktif — tindakan diperlukan" : "Tidak ada tindakan yang diperlukan" }}</small></div>
          <button class="st-btn" @click="openApp('tensi')">Buka Tensi</button></div>
        <div class="st-card st-row"><div><b>Firewall &amp; network protection</b><small>Domain network · firewall aktif</small></div><span class="st-ok">Aktif</span></div>
        <div class="st-card st-row"><div><b>Attack Surface Reduction (ASR)</b><small>Blokir PowerShell tersembunyi / -EncodedCommand</small></div><span :class="usb.pol.asr && usb.pol.applied ? 'st-ok' : 'st-bad'">{{ usb.pol.asr && usb.pol.applied ? "Aktif" : "Belum diatur" }}</span></div>
        <div class="st-card st-row"><div><b>Kunci layar otomatis</b><small>Kunci layar setelah tidak aktif</small></div><select v-model="s.lock"><option>5 menit</option><option>15 menit</option><option>30 menit</option></select></div>
      </template>

      <template v-else-if="page === 'accounts'">
        <div class="st-card st-row"><div><b>{{ machine.user }}</b><small>Akun domain {{ machine.acct }} · Administrator lokal: tidak</small></div></div>
        <div class="st-card st-row"><div><b>Kunci layar sekarang</b><small>Win + L</small></div><button class="st-btn" @click="lockScreen">Kunci</button></div>
        <div class="st-card st-row"><div><b>Ganti password</b><small>Wajib setelah insiden bila kredensial mungkin bocor</small></div><button class="st-btn" @click="toast('Ctrl+Alt+Del → Change a password (dikelola admin domain)')">Ganti</button></div>
      </template>

      <template v-else>
        <div class="st-card st-row"><div><b>Waktu saat ini</b><small>{{ lab.clock }} · 23/11/2026</small></div></div>
        <div class="st-card st-row"><div><b>Zona waktu</b><small>(UTC+07:00) Bangkok, Hanoi, Jakarta</small></div></div>
        <div class="st-card st-row"><div><b>Bahasa tampilan</b><small>Bahasa Indonesia / English (United States)</small></div></div>
      </template>
    </main>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from "vue";
import { lab, machine, openApp, lockScreen, toast } from "@/lab/labStore.js";
import { usb, localPnp } from "@/lab/usbSim.js";
import { tensi } from "@/lab/tensi.js";
import { USER_SVG } from "@/lab/uiConst.js";

const PAGES = [["system", "System", "🖥️"], ["devices", "Bluetooth & devices", "🔌"], ["security", "Privacy & security", "🛡️"], ["accounts", "Accounts", "👤"], ["time", "Time & language", "🕒"]];
const page = ref("system");
const s = reactive({ autoplay: true, lock: "5 menit" });
const pnp = computed(() => localPnp());
const activeThreats = computed(() => tensi.detections.filter(d => d.status === "aktif").length);
</script>
