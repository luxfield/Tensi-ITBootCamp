<template>
  <section>
    <p class="muted">
      Content Disarm &amp; Reconstruction: elemen aktif (makro, JavaScript, OLE, tautan eksternal, lampiran) dibuang, teks asli dibangun ulang
      menjadi PDF datar, lalu diberi watermark. Prinsip zero trust: file &#x201C;tidak terdeteksi&#x201D; tetap disanitasi sebelum diteruskan ke pengguna.
    </p>
    <p v-if="!files.length" class="empty">Belum ada file/email yang dapat diproses. Unggah bukti di beranda.</p>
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
