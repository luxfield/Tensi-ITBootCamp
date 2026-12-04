<template>
  <h3>Active Response &#x2014; hanya setelah otorisasi petugas</h3>
  <div>
    <label>Petugas pemberi otorisasi (nama / NIP)
      <input v-model="approver" placeholder="wajib diisi sebelum menyetujui Active Response" @input="saveApprover">
    </label>
    <small class="muted">{{ store.meta.wazuh ? "Wazuh API terhubung: perintah yang disetujui dikirim ke agent." : "Wazuh API belum dikonfigurasi (.env WAZUH_API_URL): perintah yang disetujui dicatat dan basis threat intel diperbarui, belum dikirim ke agent." }}</small>
  </div>
  <div class="grid" style="margin-top:12px">
    <p v-if="!store.st.case.agentDone" class="muted">Menunggu hasil Hermes.</p>
    <p v-else-if="!store.st.responses.length" class="muted">Tidak ada usulan: belum ada indikator malicious/suspicious. Bukti &#x201C;unknown&#x201D; tidak diblokir otomatis.</p>
    <div v-for="x in cards" v-else :key="x.id" class="card resp" :class="x.d?.decision">
      <b>{{ x.action }}</b><small>Target: {{ x.target }}</small>
      <p>
        <span v-if="!x.evidence.length" class="chip unknown">Tidak ada bukti pendukung tersisa</span>
        <span v-for="e in x.evidence" :key="e.id" class="chip" :class="e.result" :title="e.detail">{{ e.result }} &#xB7; {{ store.sourceTitle(e.source) }}</span>
      </p>
      <p class="muted">Alasan agen: {{ x.why }}</p>
      <div class="row">
        <button class="nx-btn ok" :disabled="!!x.d || !store.st.case.approver || busy" :title="store.st.case.approver ? '' : 'Isi nama/NIP petugas otorisasi dulu'" @click="decide(x.id, 'approve')">Otorisasi &amp; jalankan</button>
        <button class="nx-btn red" :disabled="!!x.d || busy" @click="decide(x.id, 'reject')">Tolak</button>
      </div>
      <template v-if="x.d">
        <small>{{ x.d.decision === "approve" ? "Diotorisasi" : "Ditolak" }} oleh <b>{{ x.d.authorizedBy }}</b> &#xB7; {{ x.d.at }}</small>
        <pre v-if="x.d.decision === 'approve'" class="preview">$ {{ x.cmd }}
{{ x.d.dispatch }}</pre>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";

const store = useCaseStore();
const approver = ref(store.st.case.approver), busy = ref(false);
watch(() => store.caseId, () => { approver.value = store.st.case.approver; });

let t;
function saveApprover() { clearTimeout(t); t = setTimeout(() => store.patch({ approver: approver.value }), 350); }
async function decide(id, d) { busy.value = true; await store.decide(id, d); busy.value = false; }

const cards = computed(() => store.st.responses.map(x => ({
  ...x, d: store.st.decisions[x.id], evidence: store.st.evidence.filter(e => x.evidence.includes(e.id))
})));
</script>
