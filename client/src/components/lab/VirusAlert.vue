<template>
  <!-- Peringatan besar saat flashdisk berbahaya aktif: maskot memenuhi layar, lalu pesan peringatan. -->
  <Teleport to="body">
    <div v-if="phase" class="va" :class="phase" @click.self="phase === 'msg' && close()">
      <div class="va-siren"></div>
      <div class="va-scan"></div>
      <div class="va-swarm" aria-hidden="true">
        <img v-for="m in swarm" :key="m.i" src="/brand/mascot.png" alt="" :style="m.st">
      </div>
      <img class="va-boss" src="/brand/mascot.png" alt="">
      <div class="va-glitch" data-t="TENSI MENEMUKAN ANCAMAN">TENSI MENEMUKAN ANCAMAN</div>

      <div v-if="phase === 'msg' && av" class="va-card" role="alertdialog" aria-modal="true">
        <div class="va-card-h">
          <span class="va-ic">!</span>
          <div><small>Tensi Endpoint Protection · {{ machine.name }}</small><h2>{{ av.title }}</h2></div>
        </div>
        <p>{{ av.text }}</p>
        <table><tbody><tr v-for="r in av.rows" :key="r[0]"><td>{{ r[0] }}</td><td>{{ r[1] }}</td></tr></tbody></table>
        <div class="va-act">
          <button v-if="usb.plugged" class="nx-btn red" @click="pull">Cabut flashdisk sekarang</button>
          <button class="nx-btn" @click="openTensi('home')">Buka Tensi</button>
          <button class="nx-btn" @click="openTensi('learn')">Lihat solusi</button>
          <button class="nx-btn ghost" @click="details">Detail proses</button>
          <button class="nx-btn ghost" @click="close">Tutup</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { lab, machine, openApp } from "@/lab/labStore.js";
import { usb, unplug } from "@/lab/usbSim.js";
import { sb } from "@/lab/sandbox.js";

const phase = ref(null), av = ref(null);
let timer;

// Maskot-maskot kecil yang menyerbu layar (posisi & animasi acak tapi tetap).
const swarm = computed(() => Array.from({ length: 26 }, (_, i) => {
  const r = n => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  return { i, st: { left: (r(1) * 100) + "%", top: (r(2) * 100) + "%", width: 60 + r(3) * 110 + "px", animationDelay: (r(4) * 0.6).toFixed(2) + "s", "--rot": (r(5) * 60 - 30).toFixed(0) + "deg" } };
}));

function siren() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain();
    o.type = "sawtooth"; o.connect(g); g.connect(ac.destination); g.gain.value = 0.04;
    const t = ac.currentTime;
    for (let k = 0; k < 4; k++) { o.frequency.setValueAtTime(880, t + k * 0.35); o.frequency.linearRampToValueAtTime(440, t + k * 0.35 + 0.3); }
    g.gain.setValueAtTime(0.04, t + 1.3); g.gain.linearRampToValueAtTime(0, t + 1.45);
    o.start(t); o.stop(t + 1.5); o.onended = () => ac.close();
  } catch { /* audio tidak tersedia */ }
}

watch(() => lab.av, v => {
  if (!v || v.kind !== "bad") return;
  av.value = v;
  if (phase.value) return; // overlay sudah tampil: cukup perbarui isi pesannya
  clearTimeout(timer);
  phase.value = "monster"; siren();
  timer = setTimeout(() => { phase.value = "msg"; }, 1900);
});

function close() { phase.value = null; clearTimeout(timer); }
function pull() { unplug(); close(); }
const emit = defineEmits(["details"]);
function openTensi(p) { close(); lab.av = null; if (lab.screen === "desktop") openApp("tensi", p); }
function details() { sb.tab = "threat"; emit("details"); close(); }
</script>
