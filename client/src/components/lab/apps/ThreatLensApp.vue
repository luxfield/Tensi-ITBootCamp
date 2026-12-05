<template>
  <!-- Langkah 10: kirim hasil investigasi lab ke kasus ThreatLens, lalu buka Analisis & keputusan. -->
  <div class="tla">
    <div class="tla-h"><img src="/brand/mascot.png" alt=""><div><b>Adhyaksa ThreatLens</b><small>Rangkum bukti dari lab ini, lalu putuskan tindakannya.</small></div></div>
    <div class="tla-body">
      <h3>Yang akan dikirim ke kasus</h3>
      <table><tbody><tr v-for="r in rows" :key="r[0]"><td>{{ r[0] }}</td><td>{{ r[1] }}</td></tr></tbody></table>
      <p class="tla-note">Setelah dikirim, Hermes langsung menganalisis semua bukti dan menghitung skor risiko. Anda dibawa ke halaman <b>Analisis &amp; keputusan</b> untuk memeriksa bukti, menetralkan dokumen, memutuskan tindakan, dan mengunduh laporan.</p>
      <div class="tla-act">
        <button class="tla-btn" :disabled="busy" @click="send">{{ busy ? "Mengirim…" : "Kirim & buka Analisis" }}</button>
        <a class="tla-link" href="/threatlens">Buka ThreatLens tanpa mengirim</a>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import { sendLabToCase, payloadSummary } from "@/lab/toThreatLens.js";
import { tensi } from "@/lab/tensi.js";

const store = useCaseStore();
const busy = ref(false);
const rows = computed(() => { void tensi.detections.length; return payloadSummary(); });
async function send() { busy.value = true; if (!(await sendLabToCase(store))) busy.value = false; }
</script>

<style>
.tla{height:100%;display:flex;flex-direction:column;background:linear-gradient(160deg,#160b2e,#0b1020);color:#e8e6f5;font:13px/1.5 "Segoe UI",system-ui,sans-serif}
.tla-h{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #ffffff14}
.tla-h img{width:46px}.tla-h b{display:block;font-size:17px}.tla-h small{color:#a9a3c9}
.tla-body{padding:16px 20px;overflow:auto}
.tla-body h3{margin:0 0 8px;font-size:14px;color:#fff}
.tla-body table{width:100%;border-collapse:collapse;background:#ffffff08;border-radius:10px;overflow:hidden}
.tla-body td{padding:8px 12px;border-bottom:1px solid #ffffff10}.tla-body td:first-child{width:150px;color:#a9a3c9}
.tla-note{color:#c9c4e6;margin:14px 0}
.tla-act{display:flex;align-items:center;gap:16px}
.tla-btn{border:0;border-radius:10px;padding:10px 18px;font:600 14px inherit;color:#fff;background:linear-gradient(135deg,#8b5cf6,#ec4899);cursor:pointer;box-shadow:0 8px 20px #8b5cf655;transition:transform .15s,box-shadow .15s}
.tla-btn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 12px 26px #8b5cf677}.tla-btn:disabled{opacity:.6;cursor:wait}
.tla-link{color:#c4b5fd}.tla-link:hover{color:#fff}
</style>
