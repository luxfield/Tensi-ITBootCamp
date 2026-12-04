<template>
  <div class="two">
    <div>
      <h3>Koreksi petugas</h3>
      <label>Verdict final
        <select :value="store.st.case.verdict" @change="store.patch({ verdict: $event.target.value })">
          <option value="auto">Ikuti skor otomatis</option>
          <option v-for="v in ['Kritis', 'Tinggi', 'Sedang', 'Rendah', 'False positive']" :key="v">{{ v }}</option>
        </select>
      </label>
      <label>Catatan audit<textarea v-model="note" rows="3" placeholder="Alasan keputusan Anda&#x2026;" @input="saveNote"></textarea></label>
    </div>
    <div>
      <h3>Laporan investigasi AI</h3>
      <pre class="code tall">{{ store.st.report || "Laporan akan muncul setelah Hermes selesai." }}</pre>
      <p class="row"><button class="nx-btn" @click="dl('pdf')">Unduh PDF</button>
        <button class="nx-btn ghost" @click="dl('json')">Unduh JSON</button></p>
    </div>
  </div>
  <h4>Audit trail <small class="muted">(tersimpan di SQLite)</small></h4>
  <div class="card flush audit">
    <div v-for="(a, i) in auditDesc" :key="i"><code>{{ a.at }}</code> <b>{{ a.actor }}</b> {{ a.message }}</div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import { notify } from "@/lib/notify.js";

const store = useCaseStore();
const note = ref(store.st.case.note);
watch(() => store.caseId, () => { note.value = store.st.case.note; });

let t;
function saveNote() { clearTimeout(t); t = setTimeout(() => store.patch({ note: note.value }), 500); }

const auditDesc = computed(() => store.st.audit.slice().reverse());

function dl(kind) {
  if (!store.st.risk) { notify("fail", "Laporan belum siap", "Jalankan Hermes Agent dulu agar laporan terisi."); return; }
  store.download(`/report.${kind}`, `laporan.${kind}`);
}
</script>
