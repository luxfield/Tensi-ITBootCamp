<template>
  <section>
    <p class="muted">
      Fitur ini membuang bagian berbahaya dari dokumen (makro, JavaScript, objek tersembunyi, tautan luar, lampiran), lalu menyusun ulang isinya
      menjadi PDF biasa dengan watermark. Dokumen yang tidak terdeteksi berbahaya pun sebaiknya tetap dibersihkan sebelum dibagikan.
    </p>
    <p v-if="!files.length" class="empty">Belum ada dokumen atau email yang bisa dibersihkan. Kirim bukti dulu di langkah 1.</p>
    <template v-else>
      <select v-model="aid">
        <option v-for="f in files" :key="f.id" :value="f.id">{{ f.cdr.job ? "✔ " : "" }}{{ f.name }} — {{ f.kindLabel }}</option>
      </select>
      <CdrBox v-if="file" :artifact="file" style="margin-top:12px" />
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import CdrBox from "./CdrBox.vue";

const store = useCaseStore();
const files = computed(() => store.st.artifacts.filter(a => a.cdr));
const aid = ref(null);
watch(files, f => { if (!f.some(x => x.id === aid.value)) aid.value = f[0]?.id ?? null; }, { immediate: true });
const file = computed(() => files.value.find(f => f.id === aid.value));
</script>
