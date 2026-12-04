<template>
  <div class="ug">
    <div class="ug-h"><b>USB Guard</b><span>Device Control &middot; {{ machine.name }}</span>
      <em :class="{ on: usb.pol.applied && (usb.pol.wl || usb.pol.ksi || usb.pol.asr) }">{{ usb.pol.applied ? "Kebijakan aktif" : "Belum ada kebijakan" }}</em></div>
    <div class="ug-grid">
      <section><h4>Kebijakan</h4>
        <label class="ug-chk"><input v-model="draft.wl" type="checkbox"> <span><b>Cegah instalasi perangkat di luar whitelist</b><small>GPO: Device Installation Restrictions - hanya ID di bawah yang boleh dipasang</small></span></label>
        <label class="ug-lbl">Whitelist (satu VID/PID per baris, komentar setelah #)<textarea v-model="draft.list" rows="4" spellcheck="false"></textarea></label>
        <label class="ug-chk"><input v-model="draft.ksi" type="checkbox"> <span><b>Deteksi keystroke injection</b><small>Nonaktifkan keyboard baru yang mengetik &gt; 30 karakter/detik</small></span></label>
        <label class="ug-chk"><input v-model="draft.asr" type="checkbox"> <span><b>ASR: blokir PowerShell tersembunyi / -EncodedCommand</b><small>Lapis terakhir bila keyboard palsu lolos</small></span></label>
        <button class="btn2" @click="applyPolicy(draft)">Terapkan kebijakan (gpupdate /force)</button>
        <p class="ug-tip">Petunjuk: lihat VID/PID perangkat di log kejadian atau <code>Get-PnpDevice</code>. Ingat, Ducky asli bisa memalsukan VID/PID, jadi gunakan beberapa lapis pertahanan.</p>
      </section>
      <section><h4>Perangkat USB terhubung</h4>
        <table class="ug-t"><tbody>
          <tr><th>Status</th><th>Kelas</th><th>Nama</th><th>VID/PID</th></tr>
          <tr v-for="d in devices" :key="d.InstanceId"><td :class="d.Status === 'OK' ? 'good' : 'bad'">{{ d.Status }}</td><td>{{ d.Class }}</td><td>{{ d.FriendlyName }}</td><td><code>{{ usb.plugged.dev.vid }}</code></td></tr>
          <tr v-if="!devices.length"><td colspan="4">Tidak ada perangkat eksternal.</td></tr>
        </tbody></table>
        <h4>Log kejadian</h4>
        <div class="ug-log"><table class="ug-t"><tbody>
          <tr><th>Waktu</th><th>ID</th><th>Sumber</th><th>Pesan</th></tr>
          <tr v-for="(l, i) in usb.log" :key="i" :class="l.lvl"><td>{{ l.t }}</td><td>{{ l.id }}</td><td>{{ l.src }}</td><td>{{ l.msg }}</td></tr>
          <tr v-if="!usb.log.length"><td colspan="4">Belum ada kejadian.</td></tr>
        </tbody></table></div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive } from "vue";
import { machine } from "@/lab/labStore.js";
import { usb, localPnp, applyPolicy } from "@/lab/usbSim.js";

// Draf di UI; baru berlaku setelah "Terapkan kebijakan".
const draft = reactive({ wl: usb.pol.wl, ksi: usb.pol.ksi, asr: usb.pol.asr, list: usb.pol.list.join("\n") });
const devices = computed(() => localPnp());
</script>
