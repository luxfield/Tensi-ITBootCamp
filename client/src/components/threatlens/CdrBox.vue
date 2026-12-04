<template>
  <!-- CDR untuk satu artefak: jalankan, lihat elemen yang dinetralkan, pratinjau & unduh dokumen bersih. -->
  <div class="cdrbox">
    <div class="row between">
      <div>
        <b>{{ a.name }}</b>
        <small class="muted"> · {{ a.cdr.possible ? a.cdr.kind : "tidak dapat direkonstruksi" }}</small>
      </div>
      <button class="nx-btn" :disabled="working" @click="run">{{ working ? "Merekonstruksi…" : job ? "Jalankan ulang CDR" : "▶ Jalankan CDR" }}</button>
    </div>
    <p v-if="!job" class="muted">{{ a.cdr.possible ? "Belum disanitasi. Elemen aktif akan dibuang dan isi dibangun ulang menjadi PDF datar ber-watermark." : a.cdr.blocked }}</p>
    <div v-else-if="job.status === 'quarantine'" class="banner malicious"><b>Dikarantina</b> — {{ job.reason }}</div>
    <div v-else class="two">
      <div>
        <h4>Elemen yang diproses</h4>
        <table class="list compact">
          <tbody>
            <tr v-for="(x, i) in job.removed" :key="i">
              <td><span class="vpill" :class="x[1] === 'dipertahankan' || x[1] === 'diperiksa' ? 'benign' : 'suspicious'">{{ x[1] }}</span></td>
              <td>{{ x[0] }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div>
        <h4>Pratinjau dokumen bersih (ber-watermark)</h4>
        <div class="wm" :data-wm="job.watermark"><pre class="code">{{ job.preview }}</pre></div>
        <p class="row">
          <button class="nx-btn" @click="store.download(`/cdr/${a.id}/document.pdf`, 'dokumen_CLEAN.pdf')">Unduh dokumen bersih (.pdf)</button>
          <small v-if="job.downloadedAt" class="muted">&#x2714; diunduh {{ job.downloadedAt }}</small>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import { sleep } from "@/lib/api.js";

const props = defineProps({ artifact: { type: Object, required: true } });
const store = useCaseStore();
const a = computed(() => props.artifact);
const job = computed(() => a.value.cdr.job);
const working = ref(false);
async function run() {
  working.value = true;
  await Promise.all([store.runCdr(a.value.id), sleep(500)]);
  working.value = false;
}
</script>
