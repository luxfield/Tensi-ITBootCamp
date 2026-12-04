<template>
  <header class="topbar">
    <RouterLink to="/threatlens" class="brand" title="Beranda ThreatLens">
      <BrandMark /><span><b>Adhyaksa</b> <em>ThreatLens</em></span>
    </RouterLink>
    <nav class="tsteps">
      <RouterLink to="/threatlens" class="tstep" exact-active-class="on"><i>1</i><span>Kumpulkan bukti</span></RouterLink>
      <RouterLink to="/threatlens/kasus" class="tstep" active-class="on"><i>2</i><span>Analisis &amp; keputusan</span></RouterLink>
      <a v-if="!compact" class="tstep lab" href="/lab" title="Kembali ke desktop investigasi">
        <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></svg><span>IR Lab</span></a>
    </nav>
    <form v-if="!compact" class="tsearch" @submit.prevent="search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
      <input v-model="q" placeholder="Cari hash, URL, domain, IP…" spellcheck="false">
    </form>
    <div class="tnav">
      <label class="tcase" title="Kasus yang sedang dikerjakan">
        <small>Kasus</small>
        <select :value="store.caseId" @focus="store.refreshList()" @change="open($event.target.value)">
          <option v-for="c in store.cases" :key="c.id" :value="c.id">{{ c.code }}{{ c.title ? " · " + c.title.slice(0, 28) : "" }}{{ c.risk ? " · " + c.risk : "" }}</option>
        </select>
      </label>
      <button class="nx-btn sm" title="Buat kasus baru" @click="newCase">+ Kasus</button>
      <button class="iconbtn" :title="'Koneksi AI Hermes: ' + aiLabel" @click="$emit('open-ai')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>
        <small>AI: {{ aiLabel }}</small>
      </button>
    </div>
  </header>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useCaseStore } from "@/stores/caseStore.js";
import { notify } from "@/lib/notify.js";
import { aiState } from "./aiState.js";
import BrandMark from "./BrandMark.vue";

defineProps({ compact: Boolean });
defineEmits(["open-ai"]);
const store = useCaseStore(), router = useRouter();
const q = ref(""), aiLabel = ref("lokal");
onMounted(async () => { aiLabel.value = await aiState.label(); });
aiState.onChange(l => { aiLabel.value = l; });

async function open(id) { await store.openCase(id); router.push("/threatlens"); }
async function newCase() {
  await store.newCase(); router.push("/threatlens");
  notify("ok", "Kasus baru dibuat", "Kasus " + store.st.case.code + " siap. Mulai dengan mengirim bukti pertama.");
}

/** Hash yang sudah ada di kasus -> buka laporannya; selain itu kirim sebagai IOC untuk diperiksa. */
async function search() {
  const v = q.value.trim(); if (!v) return;
  const h = v.toLowerCase().replace(/^sha256:/, "");
  const hit = store.st.artifacts.find(a => [a.sha256, a.sha1, a.md5].includes(h));
  if (hit) { router.push(`/threatlens/analisis/${hit.id}`); q.value = ""; return; }
  const id = await store.submitText("osint", v);
  if (id) { q.value = ""; router.push(`/threatlens/analisis/${id}`); }
}
</script>
