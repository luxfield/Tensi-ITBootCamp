<template>
  <h3>Usulan tindakan</h3>
  <p class="muted">Tidak ada tindakan yang dijalankan sebelum Anda menyetujuinya.</p>
  <div>
    <label>Nama / NIP Anda
      <input v-model="approver" placeholder="wajib diisi sebelum menyetujui tindakan" @input="saveApprover">
    </label>
    <small class="muted">{{ store.meta.wazuh ? "Wazuh terhubung: tindakan yang disetujui langsung dikirim ke komputer tujuan." : "Wazuh belum terhubung, jadi tindakan yang disetujui baru dicatat dan daftar ancaman diperbarui. Belum dikirim ke komputer tujuan." }}</small>
  </div>
  <div class="grid" style="margin-top:12px">
    <p v-if="!store.st.case.agentDone" class="muted">Jalankan analisis AI dulu.</p>
    <p v-else-if="!store.st.responses.length" class="muted">Tidak ada usulan tindakan karena tidak ada bukti yang berbahaya atau mencurigakan. Bukti yang belum dikenali tidak diblokir otomatis.</p>
    <div v-for="x in cards" v-else :key="x.id" class="card resp" :class="x.d?.decision">
      <b>{{ x.action }}</b><small>Sasaran: {{ x.target }}</small>
      <p>
        <span v-if="!x.evidence.length" class="chip unknown">Tidak ada bukti pendukung tersisa</span>
        <span v-for="e in x.evidence" :key="e.id" class="chip" :class="e.result" :title="e.detail">{{ RES[e.result] || e.result }} &#xB7; {{ store.sourceTitle(e.source) }}</span>
      </p>
      <p class="muted">Alasan: {{ x.why }}</p>
      <div class="row">
        <button class="nx-btn ok" :disabled="!!x.d || !store.st.case.approver || busy" :title="store.st.case.approver ? '' : 'Isi nama/NIP Anda dulu'" @click="decide(x.id, 'approve')">Setujui &amp; jalankan</button>
        <button class="nx-btn red" :disabled="!!x.d || busy" @click="decide(x.id, 'reject')">Tolak</button>
      </div>
      <template v-if="x.d">
        <small>{{ x.d.decision === "approve" ? "Disetujui" : "Ditolak" }} oleh <b>{{ x.d.authorizedBy }}</b> &#xB7; {{ x.d.at }}</small>
        <pre v-if="x.d.decision === 'approve'" class="preview">$ {{ x.cmd }}
{{ x.d.dispatch }}</pre>
      </template>
    </div>
  </div>
</template>

<script setup>
const RES = { malicious: "berbahaya", suspicious: "mencurigakan", unknown: "belum dikenali", benign: "aman" };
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
