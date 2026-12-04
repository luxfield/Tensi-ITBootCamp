<template>
  <section>
    <h3>Hermes Agent &amp; MCP tools</h3>
    <p class="muted">Tools: {{ tools }}</p>
    <button class="nx-btn" :disabled="!store.st.evidence.length || running" @click="run">&#x25B6; Mulai investigasi</button>
    <small class="muted"> {{ store.st.evidence.length ? "" : "Kirim minimal satu bukti dulu." }}</small>
    <div ref="logEl" class="log">
      <div v-for="(l, i) in lines" :key="i" class="ln" :class="l.kind">
        <template v-if="l.kind === 'tool'">&#x1F527; <code>{{ l.tool }}</code>({{ l.args }})</template>
        <template v-else-if="l.kind === 'obs'">&#x21B3; {{ l.text }}</template>
        <template v-else-if="l.kind === 'user'">&#x1F64B; {{ l.text }}</template>
        <template v-else>&#x1F9E0; {{ l.text }}</template>
      </div>
    </div>
    <form class="chat" @submit.prevent="send">
      <input v-model="q" placeholder="Tanya Hermes: kenapa unknown? apa skor risikonya? IOC terkorelasi? apa itu CDR?">
      <button class="nx-btn" :disabled="asking">Kirim</button>
    </form>
  </section>
</template>

<script setup>
import { computed, nextTick, ref, watch } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import { sleep } from "@/lib/api.js";

const store = useCaseStore();
const lines = ref([...store.st.agentLog]);
const running = ref(false), asking = ref(false), q = ref(""), logEl = ref(null);
const history = []; // percakapan untuk LLM

const tools = computed(() => [...store.meta.sources.map(s => s.tool), "cdr_sanitize", "active_response", "report_generate"].join(" · "));

// Ganti kasus -> tampilkan log Hermes milik kasus itu.
watch(() => store.caseId, () => { lines.value = [...store.st.agentLog]; history.length = 0; });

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
