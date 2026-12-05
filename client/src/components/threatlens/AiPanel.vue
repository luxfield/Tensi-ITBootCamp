<template>
  <section>
    <h3>Analisis AI</h3>
    <p class="muted">AI memeriksa semua bukti satu per satu, mencari kesamaan di antaranya, lalu memberi skor risiko.</p>
    <button class="nx-btn" :disabled="!store.st.evidence.length || running" @click="run">&#x25B6; Mulai analisis</button>
    <small class="muted"> {{ store.st.evidence.length ? "" : "Kirim minimal satu bukti dulu." }}</small>
    <div ref="logEl" class="log">
      <div v-for="(l, i) in lines" :key="i" class="ln" :class="l.kind">
        <template v-if="l.kind === 'tool'">&#x1F527; <b>{{ l.tool }}</b><span v-if="l.args" class="muted"> · {{ l.args }}</span></template>
        <template v-else-if="l.kind === 'obs'">&#x21B3; {{ l.text }}</template>
        <template v-else-if="l.kind === 'user'">&#x1F64B; {{ l.text }}</template>
        <template v-else>&#x1F9E0; {{ l.text }}</template>
      </div>
    </div>
    <form class="chat" @submit.prevent="send">
      <input v-model="q" placeholder="Tanya AI, mis. kenapa skornya tinggi? apa yang harus saya lakukan?">
      <button class="nx-btn" :disabled="asking">Kirim</button>
    </form>
  </section>
</template>

<script setup>
import { nextTick, ref, watch } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import { sleep } from "@/lib/api.js";

const store = useCaseStore();
const lines = ref([...store.st.agentLog]);
const running = ref(false), asking = ref(false), q = ref(""), logEl = ref(null);
const history = []; // percakapan untuk LLM


// Ganti kasus -> tampilkan log Hermes milik kasus itu.
watch(() => store.caseId, () => { lines.value = [...store.st.agentLog]; history.length = 0; });
// Analisis yang dijalankan dari luar panel (mis. tombol "Lanjut ke analisis") -> tampilkan lognya juga.
watch(() => store.st.agentLog, log => { if (!running.value) lines.value = [...log]; });

async function push(entry) {
  lines.value.push(entry);
  await nextTick();
  if (logEl.value) logEl.value.scrollTop = logEl.value.scrollHeight;
}

async function run() {
  running.value = true; lines.value = [];
  const ok = await store.investigate();
  if (ok) {
    for (const l of store.st.agentLog) {
      await push(l);
      await sleep(l.kind === "tool" ? 500 : l.kind === "obs" ? 120 : 350);
    }
  }
  running.value = false;
}

async function send() {
  const question = q.value.trim(); if (!question) return;
  q.value = ""; asking.value = true;
  await push({ kind: "user", text: question });
  const r = await store.chat(question, history);
  if (r) {
    if (r.warning) await push({ kind: "obs", text: "⚠ " + r.warning });
    await push({ kind: "think", text: r.answer });
    history.push({ role: "user", content: question }, { role: "assistant", content: r.answer });
  }
  asking.value = false;
}
</script>
