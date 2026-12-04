<template>
  <div ref="term" class="term ps" @click="focusInput">
    <div style="white-space:pre-wrap" v-html="out"></div>
    <div class="line"><span>{{ promptText }}</span><input ref="inp" v-model="line" spellcheck="false" autocomplete="off" @keydown="onKey"></div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref } from "vue";
import { session } from "@/lab/psEngine.js";
import { machine, closeApp } from "@/lab/labStore.js";
import { markPs } from "@/lab/tasks.js";

// Mesin PowerShell mengembalikan HTML yang sudah di-escape (warna error memakai <span class="r">).
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sh = session(machine), tabSt = {};
const term = ref(null), inp = ref(null), line = ref("");
const out = ref(esc(sh.banner)), promptText = ref(sh.prompt());
const hist = []; let hi = 0;

const ctx = {
  clear: () => { out.value = ""; },
  get cols() { return Math.floor((term.value?.clientWidth || 800) / 8.6) - 2; },
  exit: () => setTimeout(() => closeApp("ps"), 0)
};

async function scrollEnd() { await nextTick(); term.value.scrollTop = term.value.scrollHeight; }

function onKey(e) {
  if (e.key === "Enter") {
    const c = line.value;
    out.value += esc(promptText.value) + esc(c) + "\n"; line.value = "";
    if (c.trim()) {
      hist.push(c); hi = hist.length;
      const r = sh.run(c.trim(), ctx);
      markPs(c);
      if (r && r.html !== "") out.value += r.html + "\n";
    }
    promptText.value = sh.prompt(); scrollEnd();
  } else if (e.key === "ArrowUp") { if (hi > 0) line.value = hist[--hi]; e.preventDefault(); }
  else if (e.key === "ArrowDown") { line.value = hi < hist.length - 1 ? hist[++hi] : ""; hi = Math.min(hi, hist.length); e.preventDefault(); }
  else if (e.key === "Tab") { line.value = sh.complete(line.value, tabSt); e.preventDefault(); }
  else if (e.key === "l" && e.ctrlKey) { ctx.clear(); e.preventDefault(); }
}
function focusInput() { if (!getSelection().toString()) inp.value.focus(); }

onMounted(() => setTimeout(() => inp.value?.focus(), 30));
</script>
